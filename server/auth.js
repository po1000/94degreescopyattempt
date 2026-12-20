'use strict';
// Optional site-wide password. Set SITE_PASSWORD to turn it on; leave it unset for open local play.
// After a correct password the browser keeps a signed cookie for 30 days, which also unlocks the
// live game connection (Socket.IO), so phones don't have to retype it.
const crypto = require('crypto');
const express = require('express');

const PASSWORD = process.env.SITE_PASSWORD || '';
const COOKIE = 'hs_auth';
const MAX_AGE = 30 * 24 * 60 * 60; // seconds
const enabled = PASSWORD.length > 0;
// Changing the password logs everyone out, because the cookie value depends on it.
const goodToken = enabled ? crypto.createHmac('sha256', PASSWORD).update('hot-spot-site-auth').digest('hex') : '';

function readCookie(header, name) {
  for (const part of String(header || '').split(';')) {
    const i = part.indexOf('=');
    if (i > -1 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return '';
}
function same(a, b) {
  const x = crypto.createHash('sha256').update(String(a)).digest();
  const y = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
}
const isAuthed = (cookieHeader) => !enabled || same(readCookie(cookieHeader, COOKIE), goodToken);
// Only allow redirects back into this site.
const safeNext = (n) => (typeof n === 'string' && /^\/(?!\/)/.test(n) ? n : '/');

// Slow down password guessing: 10 wrong tries per IP per 15 minutes.
const attempts = new Map();
function tooMany(ip) {
  const now = Date.now();
  const a = attempts.get(ip);
  if (!a || now - a.start > 15 * 60 * 1000) return false;
  return a.count >= 10;
}
function recordFail(ip) {
  const now = Date.now();
  const a = attempts.get(ip);
  if (!a || now - a.start > 15 * 60 * 1000) attempts.set(ip, { start: now, count: 1 });
  else a.count++;
}
setInterval(() => {
  const now = Date.now();
  for (const [ip, a] of attempts) if (now - a.start > 15 * 60 * 1000) attempts.delete(ip);
}, 5 * 60 * 1000).unref();

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function loginPage(next, error) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>Hot Spot · Password</title><link rel="stylesheet" href="/style.css"></head>
<body><div id="app"><div class="center"><div class="logo">Hot Spot</div><div class="tagline">This game is private.</div>
<form class="card" method="post" action="/login">
<input type="hidden" name="next" value="${esc(next)}">
<input class="input" type="password" name="password" placeholder="Password" autocomplete="current-password" autofocus required>
<button class="btn full" type="submit">Let me in</button><div class="error">${esc(error || '')}</div>
</form></div></div></body></html>`;
}

function install(app) {
  if (!enabled) return;
  app.get('/login', (req, res) => {
    if (isAuthed(req.headers.cookie)) return res.redirect(safeNext(req.query.next));
    res.type('html').send(loginPage(safeNext(req.query.next)));
  });
  app.post('/login', express.urlencoded({ extended: false, limit: '2kb' }), (req, res) => {
    const next = safeNext(req.body && req.body.next);
    if (tooMany(req.ip)) return res.status(429).type('html').send(loginPage(next, 'Too many tries. Wait 15 minutes and try again.'));
    if (!req.body || !same(req.body.password || '', PASSWORD)) {
      recordFail(req.ip);
      return res.status(401).type('html').send(loginPage(next, 'Wrong password.'));
    }
    res.cookie(COOKIE, goodToken, { httpOnly: true, sameSite: 'lax', secure: req.secure, maxAge: MAX_AGE * 1000, path: '/' });
    res.redirect(next);
  });
  app.use((req, res, next) => {
    // The login page needs its stylesheet; Railway's health check needs /healthz.
    if (req.path === '/style.css' || req.path === '/healthz') return next();
    if (isAuthed(req.headers.cookie)) return next();
    if (req.path.startsWith('/api/')) return res.status(401).json({ error: 'password required' });
    res.redirect('/login?next=' + encodeURIComponent(req.originalUrl));
  });
}

function socketGuard(socket, next) {
  if (isAuthed(socket.handshake.headers.cookie)) return next();
  next(new Error('password required'));
}

module.exports = { install, socketGuard, enabled };
