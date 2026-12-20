'use strict';
const path = require('path');
const http = require('http');
const express = require('express');
const compression = require('compression');
const { Server } = require('socket.io');
const Q = require('./questions');
const { Game, games } = require('./game');
const auth = require('./auth');

const app = express();
app.set('trust proxy', 1); // Railway and similar hosts sit behind an HTTPS proxy
app.use(compression());
app.get('/healthz', (req, res) => res.send('ok'));
auth.install(app);
const pub = path.join(__dirname, '..', 'public');
app.use(express.static(pub, { index: false }));
// Stamp script/style URLs with this server's start time, so after every deploy browsers
// fetch the new files instead of reusing an old cached copy.
const BUILD = Date.now().toString(36);
const indexHtml = require('fs').readFileSync(path.join(pub, 'index.html'), 'utf8')
  .replace(/(href|src)="\/(style\.css|avatar\.js|app\.js)"/g, `$1="/$2?v=${BUILD}"`);
app.get(['/', '/host'], (req, res) => res.set('Cache-Control', 'no-cache').type('html').send(indexHtml));
app.get('/api/scene/:id', (req, res) => {
  const json = Q.getSceneJson(req.params.id);
  if (!json) return res.status(404).json({ error: 'not found' });
  res.set('Cache-Control', req.params.id.startsWith('gen-') ? 'no-store' : 'public, max-age=86400');
  res.type('json').send(json);
});

const server = http.createServer(app);
const io = new Server(server, { pingInterval: 10000, pingTimeout: 20000 });
io.use(auth.socketGuard);

const ack = (fn) => (typeof fn === 'function' ? fn : () => {});

io.on('connection', (socket) => {
  socket.data.game = null; // { code, role, token }
  const ctx = () => {
    const d = socket.data.game;
    if (!d) return null;
    const g = games.get(d.code);
    return g ? { g, ...d } : null;
  };
  const asHost = (fn) => (...args) => { const c = ctx(); if (c && c.role === 'host') { c.g.touch(); c.g.hostSeen = Date.now(); fn(c.g, ...args); } };
  const asPlayer = (fn) => (...args) => { const c = ctx(); if (c && c.role === 'player') fn(c.g, c.token, ...args); };

  function attachHost(g) {
    socket.data.game = { code: g.code, role: 'host', token: g.hostToken };
    g.hostSockets.add(socket.id);
    g.hostSeen = Date.now();
    socket.join(g.code);
    g.broadcast();
  }

  socket.on('host:create', (_, cb) => {
    const g = new Game(io);
    attachHost(g);
    ack(cb)({ code: g.code, hostToken: g.hostToken });
  });

  socket.on('host:resume', ({ code, hostToken } = {}, cb) => {
    const g = games.get(String(code));
    if (!g || g.hostToken !== hostToken) return ack(cb)({ error: 'gone' });
    attachHost(g);
    ack(cb)({ ok: true });
  });

  socket.on('host:settings', asHost((g, s) => g.updateSettings(s || {})));
  socket.on('host:kick', asHost((g, id) => g.kick(String(id))));
  socket.on('host:start', asHost((g, _, cb) => ack(cb)(g.start())));
  socket.on('host:next', asHost((g) => g.next()));
  socket.on('host:end', asHost((g) => g.endEarly()));
  socket.on('host:lobby', asHost((g) => g.backToLobby()));
  socket.on('host:close', asHost((g) => g.destroy()));
  // "End game" (and "New PIN"): close this game for everyone and give the host a fresh,
  // empty lobby with a new PIN, keeping their settings.
  socket.on('host:endGame', asHost((g, _, cb) => {
    const settings = { ...g.settings };
    g.destroy();
    const fresh = new Game(io);
    fresh.settings = settings;
    attachHost(fresh);
    ack(cb)({ code: fresh.code, hostToken: fresh.hostToken });
  }));

  socket.on('game:check', ({ code } = {}, cb) => {
    const g = games.get(String(code || '').trim());
    if (!g) return ack(cb)({ error: 'No game with that PIN. Check the code and try again.' });
    if (g.phase !== 'lobby') return ack(cb)({ error: 'That game has already started.' });
    if (g.players.size >= 10) return ack(cb)({ error: 'That game is full (10 players max).' });
    ack(cb)({ ok: true });
  });

  socket.on('player:join', ({ code, name, avatar } = {}, cb) => {
    const g = games.get(String(code || '').trim());
    if (!g) return ack(cb)({ error: 'No game with that PIN. Check the code and try again.' });
    const r = g.join(name, socket, avatar);
    if (r.error) return ack(cb)(r);
    socket.data.game = { code: g.code, role: 'player', token: r.token };
    socket.join(g.code);
    g.broadcast();
    ack(cb)({ token: r.token, code: g.code });
  });

  socket.on('player:resume', ({ code, token } = {}, cb) => {
    const g = games.get(String(code));
    if (!g) return ack(cb)({ error: 'gone' });
    if (g.banned.has(token)) return ack(cb)({ error: 'kicked' });
    const p = g.players.get(token);
    if (!p) return ack(cb)({ error: 'gone' });
    p.sockets.add(socket.id);
    socket.data.game = { code: g.code, role: 'player', token };
    socket.join(g.code);
    g.broadcast();
    ack(cb)({ ok: true });
  });

  socket.on('player:avatar', asPlayer((g, tok, avatar) => g.setAvatar(tok, avatar)));
  socket.on('player:pin', asPlayer((g, tok, { x, y } = {}, cb) => ack(cb)(g.pin(tok, Number(x), Number(y)))));
  socket.on('player:leave', asPlayer((g, tok) => { g.leave(tok); socket.leave(g.code); socket.data.game = null; }));

  socket.on('disconnect', () => {
    const c = ctx();
    if (!c) return;
    if (c.role === 'host') { c.g.hostSockets.delete(socket.id); c.g.hostSeen = Date.now(); return; }
    const p = c.g.players.get(c.token);
    if (!p) return;
    p.sockets.delete(socket.id);
    // Drop people who leave the lobby; keep in-game players so they can reconnect.
    if (c.g.phase === 'lobby' && !p.sockets.size) {
      setTimeout(() => {
        if (!p.sockets.size && c.g.phase === 'lobby' && c.g.players.get(c.token) === p) {
          c.g.players.delete(c.token);
          c.g.broadcast();
        }
      }, 15000);
    }
    c.g.maybeEndRound();
    c.g.broadcast();
  });
});

const PORT = Number(process.env.PORT) || 3000;
server.listen(PORT, () => {
  console.log(`Hot Spot is running on http://localhost:${PORT}`);
  console.log(auth.enabled ? 'Password protection is ON (SITE_PASSWORD is set).' : 'Password protection is OFF (set SITE_PASSWORD to turn it on).');
  console.log(`Players join at http://<this-computer's-IP>:${PORT}  ·  Host at /host`);
});
