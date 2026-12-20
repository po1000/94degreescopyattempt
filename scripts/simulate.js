// End-to-end check: starts the server, plays a whole game with bots, and checks the rules.
'use strict';
const { spawn } = require('child_process');
const path = require('path');
const { io } = require('socket.io-client');

const PORT = 3999;
const URL = `http://localhost:${PORT}`;
const assert = (c, m) => { if (!c) { console.error('FAIL:', m); process.exitCode = 1; throw new Error(m); } console.log('ok  -', m); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const emit = (s, ev, data) => new Promise((r) => s.emit(ev, data, r));

function client() {
  const s = io(URL, { transports: ['websocket'], forceNew: true });
  s.state = null;
  s.on('state', (v) => { s.state = v; });
  return new Promise((r) => s.on('connect', () => r(s)));
}
async function until(fn, ms = 15000) {
  const t = Date.now();
  while (Date.now() - t < ms) { if (fn()) return; await wait(30); }
  throw new Error('timeout waiting');
}

(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'index.js')], { env: { ...process.env, PORT }, stdio: 'pipe' });
  await new Promise((r) => srv.stdout.on('data', (d) => d.toString().includes('running') && r()));
  try {
    const host = await client();
    const { code, hostToken: firstHostToken } = await emit(host, 'host:create');
    assert(/^\d{6}$/.test(code), '6-digit game PIN ' + code);
    host.emit('host:settings', { count: 5, seconds: 5, cats: ['world', 'body', 'puzzles', 'science', 'history', 'usa'] });

    assert((await emit(host, 'game:check', { code: '000000' })).error, 'wrong PIN rejected');
    const players = [];
    for (let i = 0; i < 10; i++) {
      const p = await client();
      const r = await emit(p, 'player:join', { code, name: 'Bot' + i });
      assert(r.token, 'player ' + i + ' joined');
      p.token = r.token;
      players.push(p);
    }
    const extra = await client();
    assert((await emit(extra, 'player:join', { code, name: 'Eleven' })).error, '11th player refused (max 10)');
    const dupe = await client();
    await until(() => host.state && host.state.players.length === 10);
    // free a slot, then check duplicate names are refused
    const kickedId = host.state.players.find((p) => p.name === 'Bot9').id;
    let kicked = false;
    players[9].on('kicked', () => { kicked = true; });
    host.emit('host:kick', kickedId);
    await until(() => kicked && host.state.players.length === 9);
    assert(true, 'host kicked Bot9 and they were told');
    assert((await emit(players[9], 'player:resume', { code, token: players[9].token })).error === 'kicked', 'kicked player cannot sneak back in');
    assert((await emit(dupe, 'player:join', { code, name: 'bot1' })).error, 'duplicate name refused');
    assert(host.state.settings.count === 5 && host.state.settings.seconds === 5 && host.state.settings.pins === undefined, 'settings applied (no pin limit setting)');
    host.emit('host:settings', { count: 99, seconds: 1 });
    await wait(100);
    assert(host.state.settings.count === 30 && host.state.settings.seconds === 5, 'settings clamped to 5–30 questions, ≥5 s');
    host.emit('host:settings', { count: 5 });

    const active = players.slice(0, 9);
    const r = await emit(host, 'host:start');
    assert(!r.error, 'game started');
    for (let q = 0; q < 5; q++) {
      await until(() => host.state.phase === 'question' && host.state.qIndex === q);
      const v = host.state;
      assert(active.every((p) => p.state.question && p.state.question.sceneId === v.question.sceneId), `Q${q + 1} everyone sees the same picture: "${v.question.label}"`);
      // Bot8 never pins; the others drop one pin each, Bot0 keeps going (no pin limit)
      for (const [i, p] of active.entries()) {
        if (i === 8) continue;
        const a = await emit(p, 'player:pin', { x: Math.random() * v.question.w, y: Math.random() * v.question.h });
        assert(a.temp >= 0 && a.temp <= 100, `Bot${i} pin → ${a.temp}°`);
      }
      let extra = 0;
      for (let k = 0; k < 6; k++) {
        await wait(110);
        const a = await emit(active[0], 'player:pin', { x: Math.random() * v.question.w, y: Math.random() * v.question.h });
        if (a.temp != null || a.error === 'already found') extra++;
      }
      assert(extra === 6, 'unlimited pins: Bot0 dropped 6 more');
      const spamA = emit(active[2], 'player:pin', { x: 2, y: 2 }), spamB = emit(active[2], 'player:pin', { x: 3, y: 3 });
      assert((await spamB).error === 'slow down' || (await spamA).error === 'slow down', 'machine-gun tapping is throttled');
      assert(host.state.phase === 'question', 'round keeps going while time is left and not everyone has 100°');
      if (q === 1) {
        // simulate a phone dropping its connection mid-question and coming back
        active[3].disconnect();
        await wait(200);
        active[3].connect();
        await new Promise((res) => active[3].once('connect', res));
        assert((await emit(active[3], 'player:resume', { code, token: active[3].token })).ok, 'player reconnects mid-game');
      }
      await until(() => host.state.phase === 'reveal', 8000);
      const res = host.state.reveal.results;
      assert(res.find((x) => x.name === 'Bot8').points === 0, 'no pin → 0 points');
      assert(res.every((x) => x.points >= 0 && x.points <= 1000), 'round points within 0–1000');
      assert(host.state.reveal.targetsSvg.length > 0 && host.state.reveal.hot.length > 0, 'answer revealed');
      host.emit('host:next');
      await until(() => host.state.phase === 'leaderboard');
      const rk = host.state.ranking;
      assert(rk.every((x, i) => i === 0 || rk[i - 1].score >= x.score), 'leaderboard sorted');
      host.emit('host:next');
    }
    await until(() => host.state.phase === 'podium');
    assert(active[0].state.phase === 'podium' && active[0].state.ranking.length === 9, 'podium shown to players');
    host.emit('host:lobby');
    await until(() => host.state.phase === 'lobby');
    assert(host.state.players.length === 9, 'play again keeps players');

    // Removing every player mid-game sends the host back to the lobby.
    host.emit('host:settings', { count: 5, seconds: 30 });
    assert(!(await emit(host, 'host:start')).error, 'second game started');
    await until(() => host.state.phase === 'question' || host.state.phase === 'intro');
    for (const p of host.state.players.map((x) => x.id)) host.emit('host:kick', p);
    await until(() => host.state.phase === 'lobby' && host.state.players.length === 0);
    assert(true, 'removing every player mid-game returns the host to the lobby');

    // "End game": players go back to the join screen, the old PIN and host link stop working,
    // and the host gets a fresh lobby with a new PIN.
    const fresh = [];
    for (const name of ['Eve', 'Fay']) {
      const p = await client();
      const r = await emit(p, 'player:join', { code, name });
      p.token = r.token; p.ended = false; p.on('ended', () => { p.ended = true; });
      fresh.push(p);
    }
    assert(!(await emit(host, 'host:start')).error, 'third game started');
    await until(() => host.state.phase === 'question' || host.state.phase === 'intro');
    const oldCode = code;
    const ended = await emit(host, 'host:endGame');
    assert(ended.code && ended.code !== oldCode, `End game gives the host a new PIN (${oldCode} → ${ended.code})`);
    await until(() => fresh.every((p) => p.ended));
    assert(true, 'every player was told the game ended');
    await until(() => host.state.code === ended.code && host.state.phase === 'lobby' && host.state.players.length === 0);
    assert(true, 'host is waiting in a fresh, empty lobby');
    assert((await emit(fresh[0], 'player:resume', { code: oldCode, token: fresh[0].token })).error, 'players cannot rejoin the ended game');
    assert((await emit(await client(), 'game:check', { code: oldCode })).error, 'the old PIN no longer works');
    assert((await emit(await client(), 'host:resume', { code: oldCode, hostToken: firstHostToken })).error, 'refreshing the host page cannot resume the ended game');
    const resumed = await client();
    assert((await emit(resumed, 'host:resume', ended)).ok, 'refreshing the host page brings back the new lobby');

    console.log('\nAll simulation checks passed.');
  } catch (e) {
    console.error(e);
    process.exitCode = 1;
  } finally {
    srv.kill();
    process.exit();
  }
})();
