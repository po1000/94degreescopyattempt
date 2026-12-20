(() => {
  'use strict';
  const $app = document.getElementById('app');
  const isHost = location.pathname.replace(/\/+$/, '') === '/host';
  const socket = io({ transports: ['websocket', 'polling'] });

  let view = null;        // latest state from the server
  let clockOffset = 0;    // server clock minus local clock
  let renderedKey = '';
  let ui = {};            // element handles for the current screen
  let joinState = { step: 'pin', code: new URLSearchParams(location.search).get('pin') || '', error: '' };
  let pending = null;     // pin waiting for the server's temperature
  let modalOpen = false;
  let myAvatar = (() => { // remembered between games on this device
    try { const a = JSON.parse(localStorage.getItem('hs-avatar')); return a ? Avatar.safe(a) : Avatar.random(); } catch { return Avatar.random(); }
  })();
  const saveAvatar = (a) => { myAvatar = a; try { localStorage.setItem('hs-avatar', JSON.stringify(a)); } catch { /* private mode */ } };
  const av = (a, cls = 'av sm') => (a ? Avatar.svg(a, cls) : '');
  const now = () => Date.now() + clockOffset;

  const store = {
    get(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } },
    set(k, v) { sessionStorage.setItem(k, JSON.stringify(v)); },
    del(k) { sessionStorage.removeItem(k); },
  };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ordinal = (n) => { const t = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (t[(v - 20) % 10] || t[v] || t[0]); };

  function toast(msg, ms = 2200) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast.t);
    if (ms) toast.t = setTimeout(() => { t.hidden = true; }, ms);
  }

  /* ------------------------------------------------------ heat colours -- */
  // Fixed heat bands: blue when cold, then yellow -> orange -> red as you get closer.
  const HEAT = [[24, '#23A1F0'], [35, '#FFCC41'], [54, '#F79931'], [69, '#EF6621'], [85, '#E73310'], [100, '#DF0000']];
  function tempColor(t) {
    if (t == null || t < 0) return '#2b2233'; // pin still waiting for its temperature
    return HEAT.find(([max]) => t <= max)[1];
  }
  const PIN_PATH = 'M22 54C22 54 3 34 3 21a19 19 0 0 1 38 0c0 13-19 33-19 33z';
  const pinMarkup = (temp, text) => `<div class="head"><svg viewBox="0 0 44 56"><path d="${PIN_PATH}" fill="${tempColor(temp)}" stroke="#fff" stroke-width="3"/></svg><span>${esc(text)}</span></div>`;
  const LOGO = `<svg viewBox="0 0 44 56"><path d="${PIN_PATH}" fill="#e5442c" stroke="#fff" stroke-width="3"/><circle cx="22" cy="21" r="7" fill="#fff"/></svg>`;

  /* ------------------------------------------------------------ scenes -- */
  const sceneCache = new Map();
  function loadScene(id) {
    if (!sceneCache.has(id)) {
      const p = fetch('/api/scene/' + encodeURIComponent(id)).then((r) => { if (!r.ok) throw new Error('scene'); return r.json(); });
      p.catch(() => sceneCache.delete(id));
      sceneCache.set(id, p);
    }
    return sceneCache.get(id);
  }

  // The picture everyone looks at. Handles zoom/pan and keeps pins a fixed size on screen.
  class Stage {
    constructor(el, q, { interactive = false, onTap = null } = {}) {
      this.el = el;
      this.q = q;
      this.onTap = onTap;
      this.vb = { x: 0, y: 0, w: q.w, h: q.h };
      this.pins = [];
      el.classList.add('stage');
      if (interactive) el.classList.add('interactive');
      el.innerHTML = '<div class="loading">Loading…</div>';
      this.pinsEl = document.createElement('div');
      this.pinsEl.className = 'pins';
      loadScene(q.sceneId).then((s) => {
        if (!el.isConnected) return;
        el.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet"><g class="scene">${s.svg}</g><g class="answer-layer"></g></svg>` +
          '<div class="zoom"><button data-z="in" aria-label="Zoom in">+</button><button data-z="out" aria-label="Zoom out">−</button><button data-z="reset" aria-label="Reset zoom" style="font-size:16px">⟲</button></div>';
        el.appendChild(this.pinsEl);
        this.svg = el.querySelector('svg');
        this.answerLayer = el.querySelector('.answer-layer');
        if (this.pendingAnswer) this.showAnswer(...this.pendingAnswer);
        el.querySelector('.zoom').addEventListener('pointerdown', (e) => e.stopPropagation());
        el.querySelector('.zoom').addEventListener('click', (e) => {
          const z = e.target.closest('button')?.dataset.z;
          const r = el.getBoundingClientRect();
          if (z === 'in') this.zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1.6);
          if (z === 'out') this.zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1 / 1.6);
          if (z === 'reset') { this.vb = { x: 0, y: 0, w: q.w, h: q.h }; this.apply(); }
        });
        this.apply();
      }).catch(() => { el.innerHTML = '<div class="loading">Could not load picture — check your connection.</div>'; });
      this.bindGestures();
      this.ro = new ResizeObserver(() => this.layoutPins());
      this.ro.observe(el);
    }

    metrics() {
      const r = this.el.getBoundingClientRect();
      const s = Math.min(r.width / this.vb.w, r.height / this.vb.h);
      return { r, s, ox: (r.width - this.vb.w * s) / 2, oy: (r.height - this.vb.h * s) / 2 };
    }
    toScene(cx, cy) {
      const { r, s, ox, oy } = this.metrics();
      return [this.vb.x + (cx - r.left - ox) / s, this.vb.y + (cy - r.top - oy) / s];
    }
    apply() {
      const q = this.q, vb = this.vb;
      const k = Math.max(1, Math.min(8, q.w / vb.w));
      vb.w = q.w / k; vb.h = q.h / k;
      vb.x = Math.max(0, Math.min(q.w - vb.w, vb.x));
      vb.y = Math.max(0, Math.min(q.h - vb.h, vb.y));
      if (this.svg) this.svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
      this.layoutPins();
    }
    zoomAt(cx, cy, f) {
      const { r, s, ox, oy } = this.metrics();
      const [wx, wy] = this.toScene(cx, cy);
      const k0 = this.q.w / this.vb.w;
      const k = Math.max(1, Math.min(8, k0 * f));
      const s2 = (s * k) / k0; // the letterbox offsets stay the same while zooming
      this.vb.w = this.q.w / k; this.vb.h = this.q.h / k;
      this.vb.x = wx - (cx - r.left - ox) / s2;
      this.vb.y = wy - (cy - r.top - oy) / s2;
      this.apply();
    }
    pan(dx, dy) {
      const { s } = this.metrics();
      this.vb.x -= dx / s; this.vb.y -= dy / s;
      this.apply();
    }
    bindGestures() {
      const el = this.el, pts = new Map();
      let g = null;
      el.addEventListener('pointerdown', (e) => {
        if (e.button > 0) return;
        el.setPointerCapture(e.pointerId);
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pts.size === 1) g = { sx: e.clientX, sy: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, multi: false };
        else if (g) { g.multi = true; g.pinch = this.pinchInfo(pts); }
      });
      el.addEventListener('pointermove', (e) => {
        if (!pts.has(e.pointerId) || !g) return;
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pts.size >= 2) {
          const p = this.pinchInfo(pts);
          if (g.pinch && g.pinch.d > 0) {
            this.zoomAt(p.mx, p.my, p.d / g.pinch.d);
            this.pan(p.mx - g.pinch.mx, p.my - g.pinch.my);
          }
          g.pinch = p;
          return;
        }
        if (Math.hypot(e.clientX - g.sx, e.clientY - g.sy) > 10) g.moved = true;
        if (g.moved && !g.multi && this.vb.w < this.q.w - 0.5) this.pan(e.clientX - g.lx, e.clientY - g.ly);
        g.lx = e.clientX; g.ly = e.clientY;
      });
      const end = (e) => {
        if (!pts.has(e.pointerId)) return;
        const wasSingle = pts.size === 1;
        pts.delete(e.pointerId);
        if (pts.size < 2 && g) g.pinch = null;
        if (wasSingle && g && !g.moved && !g.multi && e.type === 'pointerup' && this.onTap && this.svg) {
          const [x, y] = this.toScene(e.clientX, e.clientY);
          if (x >= 0 && y >= 0 && x <= this.q.w && y <= this.q.h) this.onTap(x, y);
        }
        if (!pts.size) g = null;
      };
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
      el.addEventListener('wheel', (e) => {
        e.preventDefault();
        this.zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015));
      }, { passive: false });
    }
    pinchInfo(pts) {
      const [a, b] = [...pts.values()];
      return { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
    }
    setPins(list) {
      const sig = JSON.stringify(list);
      if (sig === this.pinSig) return;
      this.pinSig = sig;
      this.pinsEl.innerHTML = '';
      this.pins = list.map((p) => {
        const d = document.createElement('div');
        d.className = 'pin' + (p.small ? ' small' : '') + (p.me ? ' me' : '') + (p.answer ? ' answer' : '');
        d.innerHTML = pinMarkup(p.temp, p.text != null ? p.text : p.temp == null ? '?' : p.temp + '°') + (p.label ? `<div class="name">${esc(p.label)}</div>` : '');
        this.pinsEl.appendChild(d);
        return { ...p, el: d };
      });
      this.layoutPins();
    }
    layoutPins() {
      if (!this.pins.length) return;
      const { s, ox, oy } = this.metrics();
      for (const p of this.pins) {
        p.el.style.left = ox + (p.x - this.vb.x) * s + 'px';
        p.el.style.top = oy + (p.y - this.vb.y) * s + 'px';
      }
    }
    showAnswer(svgShapes, hot) {
      if (!this.answerLayer) { this.pendingAnswer = [svgShapes, hot]; return; }
      this.answerLayer.innerHTML = `<g class="answer-shape">${svgShapes}</g>`;
    }
    destroy() { this.ro.disconnect(); }
  }

  /* ---------------------------------------------------------- rendering -- */
  function setScreen(html) {
    if (ui.stage) ui.stage.destroy();
    ui = {};
    $app.innerHTML = html;
  }

  function render() {
    if (!view) {
      renderedKey = '';
      return isHost ? setScreen('<div class="center"><div class="big-white">Setting up a game…</div></div>') : renderJoin();
    }
    const key = view.phase + ':' + (view.qIndex ?? '');
    if (key !== renderedKey) {
      renderedKey = key;
      pending = null;
      (isHost ? HOST : PLAYER)[view.phase].build(view);
    }
    (isHost ? HOST : PLAYER)[view.phase].update?.(view);
    if (isHost && modalOpen) renderPlayersModal();
  }

  // Back to the join-with-PIN screen, with a short note saying why.
  function goHome(notice) {
    store.del('hs-player');
    view = null;
    renderedKey = '';
    joinState = { step: 'pin', code: '', error: '', notice };
    render();
  }

  function renderJoin() {
    renderedKey = '';
    const s = joinState;
    const body = s.step === 'pin'
      ? `<input class="input" id="pin" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="Game PIN" value="${esc(s.code)}"><button class="btn full" id="go">Enter</button>`
      : `<div style="font-weight:800;margin-bottom:10px">Game PIN <b style="color:var(--pink-deep)">${esc(s.code)}</b></div>${Avatar.editorHtml(myAvatar)}<input class="input" id="nick" maxlength="16" autocomplete="off" placeholder="Your name"><button class="btn full" id="go">OK, go!</button>`;
    setScreen(`<div class="center"><div class="logo">${LOGO}Hot Spot</div><div class="tagline">Drop the pin. Feel the heat.</div>
      ${s.notice ? `<div class="notice">${esc(s.notice)}</div>` : ''}<div class="card">${body}<div class="error" id="err">${esc(s.error)}</div></div>
      ${s.step === 'pin' ? '<a class="link" href="/host">Host a game →</a>' : '<a class="link" href="#" id="back">← Different PIN</a>'}${howToBtn}</div>`);
    bindHowTo();
    const input = document.getElementById(s.step === 'pin' ? 'pin' : 'nick');
    const go = document.getElementById('go');
    if (s.step !== 'pin') Avatar.bind($app, () => myAvatar, saveAvatar);
    const submit = () => {
      const val = input.value.trim();
      go.disabled = true;
      if (s.step === 'pin') {
        socket.emit('game:check', { code: val }, (r) => {
          go.disabled = false;
          if (r && r.ok) { joinState = { step: 'name', code: val, error: '', notice: '' }; }
          else joinState.error = (r && r.error) || 'Could not reach the server.';
          joinState.code = val;
          renderJoin();
        });
      } else {
        socket.emit('player:join', { code: s.code, name: val, avatar: myAvatar }, (r) => {
          go.disabled = false;
          if (r && r.token) { store.set('hs-player', { code: r.code, token: r.token }); joinState.error = ''; }
          else { joinState.error = (r && r.error) || 'Could not join.'; document.getElementById('err').textContent = joinState.error; }
        });
      }
    };
    go.onclick = submit;
    input.onkeydown = (e) => { if (e.key === 'Enter') submit(); };
    if (s.step === 'pin') input.oninput = () => { input.value = input.value.replace(/\D/g, ''); };
    const back = document.getElementById('back');
    if (back) back.onclick = (e) => { e.preventDefault(); joinState = { step: 'pin', code: '', error: '' }; renderJoin(); };
    setTimeout(() => input.focus(), 50);
  }

  /* ------------------------------------------------------ shared pieces -- */
  // Topic name first, so it's always clear which ticked topic a question came from.
  const subLine = (q) => [q.topic, q.sub].filter(Boolean).join(' \u00b7 ');
  const qpill = (v) => `<div class="qpill"><div class="num">${v.qIndex + 1}/${v.total}</div><div class="label">${esc(v.question.label)}<small>${esc(subLine(v.question))}</small></div></div>`;
  const answerHtml = (v) => (v.reveal && v.reveal.answer ? `<div class="answer">Answer: <b>${esc(v.reveal.answer)}</b></div>` : '');
  // Short "did you know" fact about the answer, shown once the round is over.
  const infoHtml = (v) => (v.reveal && v.reveal.info ? `<div class="info"><span>💡</span><p>${esc(v.reveal.info)}</p></div>` : '');
  const timerHtml = '<div class="timerbar"><div></div></div>';

  function rowHtml(r, { me, showGain = true, delay = 0, temp } = {}) {
    let mv = '';
    if (r.lastRank && r.lastRank !== r.rank) mv = r.lastRank > r.rank ? `<span class="mv up">▲${r.lastRank - r.rank}</span>` : `<span class="mv down">▼${r.rank - r.lastRank}</span>`;
    const t = temp !== undefined ? `<span class="tmp" style="background:${tempColor(temp)}">${temp == null ? '—' : temp + '°'}</span>` : '';
    return `<div class="row${me ? ' me' : ''}" style="animation-delay:${delay}ms"><span class="rk r${r.rank}">${ordinal(r.rank)}</span>${av(r.avatar)}<span class="nm">${esc(r.name)}</span>${t}${mv}${showGain && r.gained ? `<span class="gain">+${r.gained}</span>` : ''}<span>${r.score}</span></div>`;
  }

  function introBuild(v) {
    loadScene(v.question.sceneId).catch(() => {});
    setScreen(`<div class="center"><div class="intro-num">Question ${v.qIndex + 1} of ${v.total}</div><div class="intro-label">${esc(v.question.label)}</div>${subLine(v.question) ? `<div class="intro-sub">${esc(subLine(v.question))}</div>` : ''}<div class="countdown" id="cd">3</div></div>`);
    ui.countdown = document.getElementById('cd');
  }

  function revealPins(v, myId) {
    const pins = [];
    for (const r of v.reveal.results) {
      if (r.x == null) continue;
      pins.push({ x: r.x, y: r.y, temp: r.temp, label: r.name, small: r.id !== myId, me: r.id === myId });
    }
    pins.sort((a, b) => (a.me ? 1 : 0) - (b.me ? 1 : 0));
    for (const [x, y] of v.reveal.hot) pins.push({ x, y, temp: 100, text: '100°', answer: true });
    return pins;
  }

  // Gold starts rising at 2.8 s and takes 0.6 s (see .step.p1 in style.css).
  const PODIUM_DONE_MS = 3500;
  function podiumHtml(v, myId) {
    const top = v.ranking.slice(0, 3);
    // Reveal order: 3rd (bronze), then 2nd (silver), then 1st (gold) — timings match style.css.
    const step = (r, i) => r ? `<div class="step p${i}">${av(r.avatar, 'av podium-av')}<div class="who">${esc(r.name)}</div><div class="sc">${r.score}</div><div class="block">${ordinal(r.rank)}</div></div>` : '<div class="step" style="visibility:hidden"></div>';
    const rest = v.ranking.slice(3).map((r, i) => rowHtml(r, { me: r.id === myId, showGain: false, delay: PODIUM_DONE_MS + 600 + i * 80 })).join('');
    return `<div class="podium">${step(top[1], 2)}${step(top[0], 1)}${step(top[2], 3)}</div><div class="board">${rest}</div>`;
  }

  function confetti() {
    const c = document.createElement('div');
    c.className = 'confetti';
    const colors = ['#f7c531', '#e5442c', '#fff', '#5fc35a', '#36b6e8', '#b8336f'];
    for (let i = 0; i < 90; i++) {
      const p = document.createElement('i');
      p.style.left = Math.random() * 100 + 'vw';
      p.style.background = colors[i % colors.length];
      p.style.animationDuration = 2.2 + Math.random() * 2.5 + 's';
      p.style.animationDelay = PODIUM_DONE_MS / 1000 + Math.random() * 1.2 + 's'; // only after gold lands
      c.appendChild(p);
    }
    $app.appendChild(c);
  }

  /* ------------------------------------------------------------- player -- */
  const PLAYER = {
    lobby: {
      build(v) {
        if (v.me && v.me.avatar) saveAvatar(v.me.avatar);
        setScreen(`<div class="center"><div class="logo" style="font-size:44px">${LOGO}Hot Spot</div>
          <div class="card"><div class="muted" style="font-weight:800">You're in as</div><div style="font-size:30px;font-weight:900;color:var(--pink-deep)" id="me"></div>
          ${Avatar.editorHtml(myAvatar)}<div class="muted" style="font-size:13px;font-weight:700">You can change your look until the game starts.</div>
          <div style="font-weight:800;margin-top:8px">Waiting for the host to start…</div></div>
          <div class="players" id="pl"></div><a class="link" href="#" id="leave">Leave game</a></div>`);
        Avatar.bind($app, () => myAvatar, (a) => { saveAvatar(a); socket.emit('player:avatar', a); });
        document.getElementById('leave').onclick = (e) => { e.preventDefault(); socket.emit('player:leave'); store.del('hs-player'); view = null; joinState = { step: 'pin', code: '', error: '' }; render(); };
      },
      update(v) {
        document.getElementById('me').textContent = v.me ? v.me.name : '';
        document.getElementById('pl').innerHTML = v.players.map((p) => `<span class="pchip${p.connected ? '' : ' off'}">${av(p.avatar)}${esc(p.name)}</span>`).join('');
      },
    },
    intro: { build: introBuild },
    question: {
      build(v) {
        setScreen(`<div class="topbar"><span class="chip"><span class="coin"></span><span id="score">${v.me ? v.me.score : 0}</span></span><span class="spacer"></span><span class="timeleft" id="tl"></span></div>
          ${qpill(v)}${timerHtml}<div id="stage"></div>
          <div class="footer"><div class="thermo"><div class="tube"><div class="fill" id="tf"></div></div><div class="deg" id="td">–</div></div>
          <div class="status" id="status"></div></div>`);
        ui.timer = $app.querySelector('.timerbar');
        ui.timeLeft = document.getElementById('tl');
        ui.stage = new Stage(document.getElementById('stage'), v.question, { interactive: true, onTap: dropPin });
      },
      update(v) {
        const me = v.me;
        if (!me) return;
        // Older pins shrink so the latest one stands out.
        const pins = me.pins.map((p) => ({ ...p, small: true }));
        if (pending && pins.length === pending.base) pins.push({ x: pending.x, y: pending.y, temp: null });
        if (pins.length) pins[pins.length - 1].small = false;
        ui.stage.setPins(pins);
        const best = me.pins.reduce((b, p) => Math.max(b, p.temp), -1);
        const tf = document.getElementById('tf');
        tf.style.height = best < 0 ? '0' : Math.max(6, best) + '%';
        tf.style.background = tempColor(best);
        document.getElementById('td').textContent = best < 0 ? '–' : best + '°';
        document.getElementById('status').textContent = me.found
          ? '🎯 You found it! Waiting for the clock…'
          : me.pins.length ? `${me.pins.length} pin${me.pins.length === 1 ? '' : 's'} · keep tapping to get hotter!` : 'Tap the picture to drop a pin';
      },
    },
    reveal: {
      build(v) {
        const me = v.me || {};
        const mine = v.reveal.results.find((r) => r.id === me.id);
        const banner = mine && mine.temp != null
          ? `<span class="pts">+${mine.points}</span> &nbsp;Your best pin: <b style="color:${tempColor(mine.temp)}">${mine.temp}°</b>`
          : 'No pin dropped this time · <span class="pts">+0</span>';
        setScreen(`<div class="topbar"><span class="chip"><span class="coin"></span>${me.score ?? 0}</span><span class="spacer"></span><span class="chip">${me.rank ? ordinal(me.rank) + ' place' : ''}</span></div>
          ${qpill(v)}<div class="banner">${answerHtml(v)}${banner}</div>${infoHtml(v)}<div id="stage"></div><div class="footer"><div class="status">Here's the hot spot! Leaderboard next…</div></div>`);
        ui.stage = new Stage(document.getElementById('stage'), v.question);
        ui.stage.showAnswer(v.reveal.targetsSvg, v.reveal.hot);
        ui.stage.setPins(revealPins(v, me.id));
      },
    },
    leaderboard: {
      build(v) {
        const me = v.me || {};
        setScreen(`<div class="center"><div class="big-white">Leaderboard</div>
          <div class="white-text">${me.rank ? `You're ${ordinal(me.rank)} with ${me.score} points` : ''}</div>
          <div class="board">${v.ranking.map((r, i) => rowHtml(r, { me: r.id === me.id, delay: i * 70 })).join('')}</div>
          <div class="white-text muted">${v.isLast ? 'Final results coming up…' : 'Get ready for the next one…'}</div></div>`);
      },
    },
    podium: {
      build(v) {
        const me = v.me || {};
        setScreen(`<div class="center"><div class="big-white">Final results</div>${podiumHtml(v, me.id)}
          <div class="white-text" style="font-size:20px">${me.rank ? `You finished ${ordinal(me.rank)} with ${me.score} points!` : ''}</div>
          <div class="white-text muted">The host can start another round.</div></div>`);
        confetti();
      },
    },
  };

  function dropPin(x, y) {
    const v = view;
    if (!v || v.phase !== 'question' || !v.me || v.me.found || pending) return;
    if (now() > v.endsAt) return;
    pending = { x, y, base: v.me.pins.length };
    PLAYER.question.update(v);
    socket.emit('player:pin', { x, y }, (r) => {
      pending = null;
      if (r && r.temp != null && navigator.vibrate) navigator.vibrate(r.temp >= 90 ? [30, 40, 30] : 20);
      if (view && view.phase === 'question') PLAYER.question.update(view);
    });
  }

  /* --------------------------------------------------------------- host -- */
  function hostSettingsHtml(v) {
    const s = v.settings;
    const presets = (name, vals, cur) => vals.map((n) => `<button data-p="${name}" data-v="${n}" class="${n === cur ? 'on' : ''}">${n}</button>`).join('');
    return `<div class="card settings"><h3>Game settings</h3>
      <div class="setting"><label>Questions <b id="cv">${s.count}</b></label><input type="range" min="5" max="30" value="${s.count}" id="count"><div class="presets">${presets('count', [5, 10, 15, 20, 30], s.count)}</div></div>
      <div class="setting"><label>Seconds per question <b id="sv">${s.seconds}s</b></label><input type="range" min="5" max="120" value="${s.seconds}" id="seconds"><div class="presets">${presets('seconds', [5, 10, 15, 20, 30, 45, 60], s.seconds)}</div></div>
      <div class="muted" style="font-size:13px;font-weight:700;margin:-6px 0 14px">Players can drop as many pins as they like until time runs out. Each pin shows how hot or cold it is, and their best pin counts. The round ends early only if everyone hits 100°.</div>
      <div class="setting"><label>Topics</label><div class="cats">${v.categories.map((c) => `<label class="cat"><input type="checkbox" value="${c.id}" ${s.cats.includes(c.id) ? 'checked' : ''}><span>${esc(c.name)}<small>${esc(c.desc)}</small></span><span class="n">${v.catCounts[c.id] || 0}</span></label>`).join('')}</div></div>
    </div>`;
  }

  function bindSettings() {
    const send = () => {
      const cats = [...$app.querySelectorAll('.cats input:checked')].map((i) => i.value);
      socket.emit('host:settings', { count: +document.getElementById('count').value, seconds: +document.getElementById('seconds').value, cats });
    };
    const sync = () => {
      document.getElementById('cv').textContent = document.getElementById('count').value;
      document.getElementById('sv').textContent = document.getElementById('seconds').value + 's';
      for (const b of $app.querySelectorAll('.presets button')) b.classList.toggle('on', document.getElementById(b.dataset.p).value === b.dataset.v);
    };
    for (const id of ['count', 'seconds']) {
      const el = document.getElementById(id);
      el.oninput = sync;
      el.onchange = send;
    }
    for (const b of $app.querySelectorAll('.presets button')) b.onclick = () => { document.getElementById(b.dataset.p).value = b.dataset.v; sync(); send(); };
    for (const c of $app.querySelectorAll('.cats input')) {
      c.onchange = () => {
        if (!$app.querySelector('.cats input:checked')) { c.checked = true; toast('Pick at least one topic'); return; }
        send();
      };
    }
  }

  function playersButton(v) {
    return `<button class="chip" id="plbtn">👥 ${v.players.length}</button>`;
  }
  function bindPlayersButton() {
    const b = document.getElementById('plbtn');
    if (b) b.onclick = () => { modalOpen = true; renderPlayersModal(); };
  }
  // "How to play" popup, opened from the start screen and the host lobby.
  function showHowTo() {
    if (document.getElementById('howto')) return;
    const pin = (t) => `<span class="hp"><svg viewBox="0 0 44 56"><path d="${PIN_PATH}" fill="${tempColor(t)}" stroke="#fff" stroke-width="3"/></svg><b>${t}°</b></span>`;
    const m = document.createElement('div');
    m.id = 'howto';
    m.className = 'modal-bg';
    m.innerHTML = `<div class="card howto" role="dialog" aria-modal="true" aria-labelledby="howto-title">
      <h2 id="howto-title">How to play Hot Spot</h2>
      <p>Everyone sees the same picture (a map, a body, a piano, a dartboard\u2026) and races to tap where the answer is. Every pin tells you how <b>hot</b> or <b>cold</b> you are.</p>

      <h3>\ud83d\udcf1 Joining a game</h3>
      <ol><li>Open this site on your phone or laptop.</li><li>Type the <b>Game PIN</b> shown on the host\u2019s screen and tap <b>Enter</b>.</li>
      <li>Pick a name, build your wacky avatar, and tap <b>OK, go!</b> You can change your avatar until the game starts.</li></ol>

      <h3>\ud83c\udfae Hosting a game</h3>
      <ol><li>Tap <b>Host a game</b> and put your screen where everyone can see it.</li>
      <li>Choose how many questions (5\u201330), how many seconds each, and which topics.</li>
      <li>Wait for 1\u201310 players to join with your PIN, then tap <b>Start game</b>. You can remove players, and <b>\u2715 End game</b> stops it for everyone.</li></ol>

      <h3>\ud83c\udf21\ufe0f An example round</h3>
      <div class="howto-q">Where is the city of Paris?</div>
      <div class="howto-pins">${pin(18)}${pin(31)}${pin(66)}${pin(88)}${pin(100)}</div>
      <p class="muted-s">Sam taps Russia (18°, cold), then Spain (31°), Germany (66°), northern France (88°)\u2026 and then Paris: <b>100°, found it!</b> Drop as many pins as you like until time runs out. The closer you get, the hotter the colour.</p>
      <div class="howto-scale">${[[0, '0\u201324°'], [30, '25\u201335°'], [45, '36\u201354°'], [60, '55\u201369°'], [80, '70\u201385°'], [95, '86\u2013100°']].map(([t, l]) => `<span style="background:${tempColor(t)}">${l}</span>`).join('')}</div>

      <h3>\ud83c\udfc6 Points and winning</h3>
      <ul><li><b>Hit 100°</b> and you score <b>600\u20131000 points</b>: the faster you found it, the more you get. Sam found Paris 6 seconds into a 20-second round: <b>880 points</b>.</li>
      <li><b>Didn\u2019t find it?</b> Your hottest pin still scores, up to about 540. If Sam had stopped at 88° after 8 seconds, that\u2019s about <b>375 points</b>.</li>
      <li>After each question you\u2019ll see the answer, a fun fact, and the leaderboard.</li>
      <li>Most points after the last question wins. The top three take the podium! \ud83e\udd47\ud83e\udd48\ud83e\udd49</li></ul>
      <button class="btn green full" id="howto-ok">Got it!</button></div>`;
    document.body.appendChild(m);
    const close = () => { m.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    m.addEventListener('click', (e) => { if (e.target === m) close(); });
    document.getElementById('howto-ok').onclick = close;
    document.getElementById('howto-ok').focus({ preventScroll: true }); // keyboard-ready, but start reading at the top
    m.querySelector('.howto').scrollTop = 0;
  }
  const howToBtn = '<button class="btn white small howto-btn" id="howtobtn">\u2753 How to play</button>';
  const bindHowTo = () => { const b = document.getElementById('howtobtn'); if (b) b.onclick = showHowTo; };

  function renderPlayersModal() {
    let m = document.getElementById('modal');
    if (!modalOpen) { if (m) m.remove(); return; }
    if (!m) {
      m = document.createElement('div');
      m.id = 'modal';
      m.className = 'modal-bg';
      document.body.appendChild(m);
      m.addEventListener('click', (e) => {
        if (e.target === m || e.target.id === 'mclose') { modalOpen = false; m.remove(); }
        const k = e.target.dataset.kick;
        if (k && confirm('Remove this player from the game?')) socket.emit('host:kick', k);
      });
    }
    m.innerHTML = `<div class="card"><h3 style="margin-top:0">Players (${view.players.length}/${view.maxPlayers})</h3>${view.players.map((p) => `<div class="mrow"><span>${esc(p.name)}${p.connected ? '' : ' <span class="muted">(offline)</span>'}</span><button class="btn small pink" data-kick="${p.id}">Remove</button></div>`).join('') || '<p>No players.</p>'}<button class="btn full" id="mclose">Close</button></div>`;
  }

  // Ends the current game for everyone and opens a fresh lobby with a new PIN. The old game is
  // gone for good, so refreshing or reopening /host can never bring it back.
  function endGame(question) {
    if (question && !confirm(question)) return;
    socket.emit('host:endGame', null, (r) => {
      if (!r || !r.code) return toast('Could not end the game — try again.');
      store.set('hs-host', r);
      modalOpen = false;
      renderPlayersModal();
      renderedKey = '';
      render(); // redraw even if we were already on a lobby screen (new PIN)
      toast('Game ended. New PIN: ' + r.code);
    });
  }
  const END_Q = 'End the game for everyone? Players go back to the join screen and you get a fresh lobby.';
  const endBtn = '<button class="btn danger small" id="endgame">✕ End game</button>';
  const bindEnd = () => { const b = document.getElementById('endgame'); if (b) b.onclick = () => endGame(END_Q); };

  const HOST = {
    lobby: {
      build(v) {
        const url = location.origin;
        setScreen(`<div class="host-lobby"><div class="center" style="padding:8px">
            <div class="logo">${LOGO}Hot Spot</div>
            <div class="pinbox"><div class="url">Join at <b>${esc(url.replace(/^https?:\/\//, ''))}</b> with Game PIN:</div><div class="code">${v.code}</div></div>
            <div class="white-text" id="pc"></div><div class="players" id="pl"></div>
            <button class="btn green" id="start" style="font-size:22px;padding:16px 34px">Start game</button>
            <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center"><button class="btn white small" id="newgame">🔄 New PIN</button>${howToBtn}</div>
          </div>${hostSettingsHtml(v)}</div>`);
        bindSettings();
        bindHowTo();
        document.getElementById('start').onclick = () => socket.emit('host:start', null, (r) => { if (r && r.error) toast(r.error); });
        document.getElementById('newgame').onclick = () => endGame(view && view.players.length ? 'Make a new PIN? Everyone in this lobby goes back to the join screen.' : null);
      },
      update(v) {
        document.getElementById('pc').textContent = `${v.players.length} / ${v.maxPlayers} players${v.players.length ? ' · tap × to remove someone' : ' · waiting for players…'}`;
        document.getElementById('pl').innerHTML = v.players.map((p) => `<span class="pchip${p.connected ? '' : ' off'}">${av(p.avatar)}${esc(p.name)}<button data-kick="${p.id}" aria-label="Remove ${esc(p.name)}">×</button></span>`).join('');
        for (const b of document.querySelectorAll('[data-kick]')) b.onclick = () => socket.emit('host:kick', b.dataset.kick);
        document.getElementById('start').disabled = !v.players.length;
      },
    },
    intro: {
      build(v) {
        introBuild(v);
        $app.insertAdjacentHTML('beforeend', `<div class="hostbar">${endBtn}<span class="grow"></span></div>`);
        bindEnd();
      },
    },
    question: {
      build(v) {
        setScreen(`<div class="topbar">${playersButton(v)}<span class="chip" id="done"></span><span class="spacer"></span><span class="chip">PIN ${v.code}</span><span class="timeleft" id="tl"></span></div>
          ${qpill(v)}${timerHtml}<div id="stage"></div>
          <div class="hostbar">${endBtn}<span class="grow">Players are dropping pins…</span><button class="btn white small" id="skip">End round now</button></div>`);
        bindEnd();
        ui.timer = $app.querySelector('.timerbar');
        ui.timeLeft = document.getElementById('tl');
        ui.stage = new Stage(document.getElementById('stage'), v.question);
        document.getElementById('skip').onclick = () => socket.emit('host:next');
        bindPlayersButton();
      },
      update(v) {
        document.getElementById('done').textContent = `🎯 ${v.done ?? 0}/${v.players.length} found it`;
        document.getElementById('plbtn').textContent = '👥 ' + v.players.length;
      },
    },
    reveal: {
      build(v) {
        const res = v.reveal.results.map((r, i) => rowHtml({ ...r, rank: i + 1, score: r.points, gained: 0 }, { temp: r.temp, showGain: false, delay: i * 60 })).join('');
        setScreen(`<div class="topbar">${playersButton(v)}<span class="spacer"></span><span class="chip">PIN ${v.code}</span></div>${qpill(v)}<div class="banner answer-only">${answerHtml(v)}</div>${infoHtml(v)}
          <div class="reveal-wrap"><div id="stage"></div><div class="reveal-side"><div class="white-text">Points this round</div>${res}</div></div>
          <div class="hostbar">${endBtn}<span class="grow"></span><button class="btn green" id="next">Leaderboard →</button></div>`);
        bindEnd();
        ui.stage = new Stage(document.getElementById('stage'), v.question);
        ui.stage.showAnswer(v.reveal.targetsSvg, v.reveal.hot);
        ui.stage.setPins(revealPins(v, null).map((p) => (p.answer ? p : { ...p, small: false })));
        document.getElementById('next').onclick = () => socket.emit('host:next');
        bindPlayersButton();
      },
    },
    leaderboard: {
      build(v) {
        setScreen(`<div class="topbar">${playersButton(v)}<span class="spacer"></span><span class="chip">Question ${v.qIndex + 1} of ${v.total}</span></div>
          <div class="center"><div class="big-white">Leaderboard</div><div class="board">${v.ranking.map((r, i) => rowHtml(r, { delay: i * 70 })).join('')}</div></div>
          <div class="hostbar">${endBtn}${v.isLast ? '' : '<button class="btn white small" id="podium">Skip to final results</button>'}<span class="grow"></span><button class="btn green" id="next">${v.isLast ? 'Final results 🏆' : 'Next question →'}</button></div>`);
        document.getElementById('next').onclick = () => socket.emit('host:next');
        const pod = document.getElementById('podium');
        if (pod) pod.onclick = () => { if (confirm('Stop here and show the podium?')) socket.emit('host:end'); };
        bindEnd();
        bindPlayersButton();
      },
    },
    podium: {
      build(v) {
        setScreen(`<div class="center"><div class="big-white">🏆 Final results 🏆</div>${podiumHtml(v, null)}</div>
          <div class="hostbar">${endBtn}<span class="grow"></span><button class="btn green" id="again">Play again (same players)</button></div>`);
        document.getElementById('again').onclick = () => socket.emit('host:lobby');
        bindEnd();
        confetti();
      },
    },
  };

  /* -------------------------------------------------------------- ticker -- */
  function tick() {
    const v = view;
    if (v) {
      if (v.phase === 'question' && ui.timer) {
        const left = Math.max(0, v.endsAt - now());
        ui.timer.firstElementChild.style.width = (100 * left) / v.limit + '%';
        ui.timer.classList.toggle('low', left < 5000);
        ui.timeLeft.textContent = Math.ceil(left / 1000);
      }
      if (v.phase === 'intro' && ui.countdown) ui.countdown.textContent = Math.max(1, Math.ceil((v.introEnds - now()) / 1000));
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  /* ------------------------------------------------------------- socket -- */
  function createGame() {
    socket.emit('host:create', null, (r) => store.set('hs-host', r));
  }
  socket.on('connect', () => {
    document.getElementById('toast').hidden = true;
    if (isHost) {
      const s = store.get('hs-host');
      if (s) socket.emit('host:resume', s, (r) => { if (r.error) { store.del('hs-host'); createGame(); } });
      else createGame();
    } else {
      const s = store.get('hs-player');
      if (s) {
        socket.emit('player:resume', s, (r) => {
          if (r.error) goHome(r.error === 'kicked' ? 'The host removed you from the game.' : 'That game has ended.');
        });
      } else render();
    }
  });
  socket.on('disconnect', () => toast('Connection lost — reconnecting…', 0));
  socket.on('connect_error', (e) => {
    if (e && e.message === 'password required') location.href = '/login?next=' + encodeURIComponent(location.pathname + location.search);
  });
  socket.on('state', (v) => {
    clockOffset = v.serverNow - Date.now();
    view = v;
    render();
  });
  socket.on('kicked', () => goHome('The host removed you from the game.'));
  socket.on('ended', () => { if (!isHost) goHome('The host ended the game. Enter a new PIN to play again.'); });

  render();
})();
