'use strict';
const crypto = require('crypto');
const { targetDistance, temperature, pinPoints, shapeCenter, shapeSvg } = require('./geometry');
const Q = require('./questions');

const MAX_PLAYERS = 10;
const INTRO_MS = 3500;
const LIMITS = { count: [5, 30], seconds: [5, 120], pins: [1, 5] };
const clamp = (v, [a, b], d) => (Number.isFinite(+v) ? Math.max(a, Math.min(b, Math.round(+v))) : d);

const games = new Map();
const token = () => crypto.randomBytes(16).toString('hex');
const publicId = () => crypto.randomBytes(4).toString('hex');

function newCode() {
  for (;;) {
    const code = String(crypto.randomInt(100000, 1000000));
    if (!games.has(code)) return code;
  }
}

function cleanName(raw) {
  return String(raw || '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
}

class Game {
  constructor(io) {
    this.io = io;
    this.code = newCode();
    this.hostToken = token();
    this.hostSockets = new Set();
    this.hostSeen = Date.now();
    this.settings = { count: 10, seconds: 20, pins: 3, cats: Q.CATEGORIES.map((c) => c.id) };
    this.players = new Map(); // token -> player
    this.banned = new Set();
    this.phase = 'lobby';
    this.questions = [];
    this.qIndex = -1;
    this.timer = null;
    this.reveal = null;
    this.lastActivity = Date.now();
    games.set(this.code, this);
  }

  /* ------------------------------------------------------------ players -- */
  join(name, socket) {
    if (this.phase !== 'lobby') return { error: 'This game has already started.' };
    const n = cleanName(name);
    if (!n) return { error: 'Please enter a name.' };
    if (this.players.size >= MAX_PLAYERS) return { error: `This game is full (${MAX_PLAYERS} players max).` };
    for (const p of this.players.values()) if (p.name.toLowerCase() === n.toLowerCase()) return { error: 'That name is taken. Pick another one.' };
    const p = { token: token(), id: publicId(), name: n, score: 0, sockets: new Set([socket.id]), round: null, gained: 0, lastRank: null };
    this.players.set(p.token, p);
    this.touch();
    this.broadcast();
    return { token: p.token };
  }

  kick(id) {
    for (const [t, p] of this.players) {
      if (p.id !== id) continue;
      this.players.delete(t);
      this.banned.add(t);
      for (const sid of p.sockets) {
        const s = this.io.sockets.sockets.get(sid);
        if (s) { s.emit('kicked'); s.leave(this.code); s.data.game = null; }
      }
      this.maybeEndRound();
      this.broadcast();
      return;
    }
  }

  leave(tok) {
    const p = this.players.get(tok);
    if (!p) return;
    if (this.phase === 'lobby') this.players.delete(tok);
    else p.sockets.clear();
    this.maybeEndRound();
    this.broadcast();
  }

  /* ----------------------------------------------------------- settings -- */
  updateSettings(s) {
    if (this.phase !== 'lobby' && this.phase !== 'podium') return;
    const cats = Array.isArray(s.cats) ? s.cats.filter((c) => Q.CATEGORIES.some((k) => k.id === c)) : this.settings.cats;
    this.settings = {
      count: clamp(s.count, LIMITS.count, this.settings.count),
      seconds: clamp(s.seconds, LIMITS.seconds, this.settings.seconds),
      pins: clamp(s.pins, LIMITS.pins, this.settings.pins),
      cats: cats.length ? cats : this.settings.cats,
    };
    this.broadcast();
  }

  /* --------------------------------------------------------------- flow -- */
  start() {
    if (this.phase !== 'lobby' && this.phase !== 'podium') return { error: 'Already running.' };
    if (!this.players.size) return { error: 'Wait for at least one player to join.' };
    this.dropGenerated();
    this.questions = Q.pickQuestions(this.settings.cats, this.settings.count);
    for (const p of this.players.values()) { p.score = 0; p.gained = 0; p.lastRank = null; p.round = null; }
    this.qIndex = -1;
    this.nextQuestion();
    return {};
  }

  nextQuestion() {
    this.qIndex++;
    this.reveal = null;
    this.phase = 'intro';
    this.introEnds = Date.now() + INTRO_MS;
    for (const p of this.players.values()) p.round = { pins: [], locked: false, points: 0 };
    this.setTimer(INTRO_MS, () => this.beginQuestion());
    this.broadcast();
  }

  beginQuestion() {
    this.phase = 'question';
    this.qStart = Date.now();
    this.qLimit = this.settings.seconds * 1000;
    this.qEnd = this.qStart + this.qLimit;
    this.setTimer(this.qLimit + 150, () => this.endRound());
    this.broadcast();
  }

  pin(tok, x, y) {
    const p = this.players.get(tok);
    const now = Date.now();
    if (!p || this.phase !== 'question' || now > this.qEnd + 300) return { error: 'closed' };
    const r = p.round;
    if (r.locked || r.pins.length >= this.settings.pins) return { error: 'no pins left' };
    const q = this.questions[this.qIndex];
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < -20 || y < -20 || x > q.w + 20 || y > q.h + 20) return { error: 'bad pin' };
    const elapsed = Math.min(this.qLimit, now - this.qStart);
    const temp = temperature(targetDistance(q.targets, x, y), q.scale);
    const pts = pinPoints(temp, elapsed, this.qLimit);
    r.pins.push({ x, y, temp, points: pts, t: elapsed });
    r.points = Math.max(r.points, pts);
    if (r.pins.length >= this.settings.pins) r.locked = true;
    this.touch();
    this.maybeEndRound();
    this.broadcast();
    return { temp, pinsLeft: this.settings.pins - r.pins.length };
  }

  lock(tok) {
    const p = this.players.get(tok);
    if (!p || this.phase !== 'question' || !p.round.pins.length) return;
    p.round.locked = true;
    this.maybeEndRound();
    this.broadcast();
  }

  maybeEndRound() {
    if (this.phase !== 'question') return;
    const active = [...this.players.values()].filter((p) => p.sockets.size);
    if (active.length && active.every((p) => p.round.locked)) this.setTimer(700, () => this.endRound());
  }

  endRound() {
    if (this.phase !== 'question') return;
    this.clearTimer();
    const q = this.questions[this.qIndex];
    const before = this.ranking();
    // No rank movement arrows after the first question (everyone starts tied).
    before.forEach((r) => { this.players.get(r.token).lastRank = this.qIndex === 0 ? null : r.rank; });
    const results = [];
    for (const p of this.players.values()) {
      const r = p.round;
      p.gained = r.points;
      p.score += r.points;
      const best = r.pins.reduce((b, pin) => (!b || pin.temp > b.temp || (pin.temp === b.temp && pin.t < b.t) ? pin : b), null);
      results.push({ id: p.id, name: p.name, temp: best ? best.temp : null, points: r.points, x: best ? best.x : null, y: best ? best.y : null, t: best ? best.t : null });
    }
    results.sort((a, b) => b.points - a.points || (b.temp ?? -1) - (a.temp ?? -1));
    this.reveal = {
      targetsSvg: q.targets.map(shapeSvg).join(''),
      hot: q.targets.map(shapeCenter),
      results,
    };
    this.phase = 'reveal';
    this.broadcast();
  }

  next() {
    if (this.phase === 'reveal') { this.phase = 'leaderboard'; this.broadcast(); return; }
    if (this.phase === 'leaderboard') {
      if (this.qIndex + 1 < this.questions.length) this.nextQuestion();
      else { this.phase = 'podium'; this.broadcast(); }
      return;
    }
    if (this.phase === 'question') this.endRound();
  }

  endEarly() {
    if (this.phase === 'lobby' || this.phase === 'podium') return;
    if (this.phase === 'question') this.endRound();
    this.clearTimer();
    this.phase = 'podium';
    this.broadcast();
  }

  backToLobby() {
    this.clearTimer();
    this.phase = 'lobby';
    this.qIndex = -1;
    this.questions = [];
    for (const [t, p] of this.players) {
      if (!p.sockets.size) this.players.delete(t);
      else { p.score = 0; p.gained = 0; p.round = null; p.lastRank = null; }
    }
    this.broadcast();
  }

  /* ------------------------------------------------------------- views -- */
  ranking() {
    const list = [...this.players.values()].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
    // Tied scores share a rank.
    return list.map((p) => ({
      token: p.token, id: p.id, name: p.name, score: p.score, gained: p.gained, lastRank: p.lastRank,
      rank: 1 + list.filter((o) => o.score > p.score).length,
    }));
  }

  view(role, tok) {
    const q = this.questions[this.qIndex];
    const v = {
      code: this.code, phase: this.phase, role, serverNow: Date.now(),
      settings: this.settings, maxPlayers: MAX_PLAYERS,
      players: [...this.players.values()].map((p) => ({ id: p.id, name: p.name, connected: p.sockets.size > 0 })),
    };
    if (role === 'host') {
      v.categories = Q.CATEGORIES;
      v.catCounts = Q.countByCategory();
    }
    if (q && this.phase !== 'lobby' && this.phase !== 'podium') {
      v.qIndex = this.qIndex;
      v.total = this.questions.length;
      v.question = { label: q.label, sub: q.sub, sceneId: q.sceneId, w: q.w, h: q.h };
      if (this.phase === 'intro') v.introEnds = this.introEnds;
      if (this.phase === 'question') {
        v.endsAt = this.qEnd;
        v.limit = this.qLimit;
        v.done = [...this.players.values()].filter((p) => p.round && p.round.locked).length;
      }
    }
    if (this.phase === 'reveal') v.reveal = this.reveal;
    if (this.phase === 'leaderboard' || this.phase === 'podium' || this.phase === 'reveal') {
      v.ranking = this.ranking().map(({ token: _t, ...r }) => r);
      v.isLast = this.qIndex + 1 >= this.questions.length;
    }
    if (role === 'player') {
      const p = this.players.get(tok);
      if (p) {
        const rank = this.ranking().find((r) => r.token === tok);
        v.me = {
          id: p.id, name: p.name, score: p.score, gained: p.gained, rank: rank ? rank.rank : null,
          pins: p.round ? p.round.pins.map(({ x, y, temp }) => ({ x, y, temp })) : [],
          locked: p.round ? p.round.locked : false,
          pinsLeft: p.round ? this.settings.pins - p.round.pins.length : this.settings.pins,
        };
      }
    }
    return v;
  }

  broadcast() {
    for (const sid of this.hostSockets) {
      const s = this.io.sockets.sockets.get(sid);
      if (s) s.emit('state', this.view('host'));
    }
    for (const p of this.players.values()) {
      for (const sid of p.sockets) {
        const s = this.io.sockets.sockets.get(sid);
        if (s) s.emit('state', this.view('player', p.token));
      }
    }
  }

  /* ------------------------------------------------------------ helpers -- */
  setTimer(ms, fn) { this.clearTimer(); this.timer = setTimeout(fn, ms); }
  clearTimer() { if (this.timer) clearTimeout(this.timer); this.timer = null; }
  touch() { this.lastActivity = Date.now(); }
  dropGenerated() { for (const q of this.questions) if (q.generated) Q.dropScene(q.sceneId); }
  destroy() {
    this.clearTimer();
    this.dropGenerated();
    this.io.to(this.code).emit('ended');
    games.delete(this.code);
  }
}

// Forget games nobody has touched for a while.
setInterval(() => {
  const now = Date.now();
  for (const g of games.values()) {
    const hostGone = g.hostSockets.size === 0 && now - g.hostSeen > 20 * 60 * 1000;
    if (hostGone || now - g.lastActivity > 3 * 60 * 60 * 1000) g.destroy();
  }
}, 60 * 1000).unref();

module.exports = { Game, games, LIMITS, MAX_PLAYERS };
