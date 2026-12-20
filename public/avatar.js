// Wacky little 2D avatars built from parts: colour, body, eyes, mouth, hat.
// The server only stores the part numbers ({ c, s, e, m, h }); the counts below must match
// AVATAR_PARTS in server/game.js.
(() => {
  const INK = '#2b2233';
  const COLORS = ['#ff8a5c', '#ffd23f', '#5ad17a', '#4cc9f0', '#a78bfa', '#ff6fb5', '#ff5252', '#2ec4b6', '#c3f584', '#b0b7c3'];
  const st = `stroke="${INK}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"`;

  const BODIES = [
    (f) => `<circle cx="50" cy="60" r="33" fill="${f}" ${st}/>`,
    (f) => `<rect x="18" y="28" width="64" height="62" rx="16" fill="${f}" ${st}/>`,
    (f) => `<path d="M18 92V58a32 32 0 0 1 64 0v34l-10.7-8-10.6 8-10.7-8-10.7 8-10.6-8z" fill="${f}" ${st}/>`,
    (f) => `<ellipse cx="50" cy="60" rx="27" ry="35" fill="${f}" ${st}/>`,
    (f) => {
      const p = [];
      for (let i = 0; i < 14; i++) {
        const a = (i * Math.PI) / 7, r = i % 2 ? 27 : 37;
        p.push((50 + Math.sin(a) * r).toFixed(1) + ',' + (60 - Math.cos(a) * r).toFixed(1));
      }
      return `<polygon points="${p.join(' ')}" fill="${f}" ${st}/>`;
    },
  ];

  const eye = (x, y, r, px = 0, py = 0) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" ${st}/><circle cx="${x + px}" cy="${y + py}" r="${r * 0.45}" fill="${INK}"/>`;
  const EYES = [
    () => eye(39, 54, 7) + eye(61, 54, 7),
    () => eye(38, 53, 10, 3, 3) + eye(63, 55, 7, -2, -2),
    () => `<path d="M31 55q8 6 16 0M53 55q8 6 16 0" fill="none" ${st}/>`,
    () => eye(50, 52, 13, 0, 2),
    () => `<rect x="27" y="47" width="20" height="13" rx="5" fill="${INK}"/><rect x="53" y="47" width="20" height="13" rx="5" fill="${INK}"/><path d="M47 51h6" ${st}/><path d="M31 50l6 0" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`,
    () => `<path d="M33 48l12 12M45 48L33 60M55 48l12 12M67 48L55 60" ${st}/>`,
    () => eye(39, 56, 6) + eye(61, 56, 6) + `<path d="M30 45l14 5M70 45l-14 5" ${st}/>`,
  ];

  const MOUTHS = [
    () => `<path d="M38 72q12 10 24 0" fill="none" ${st}/>`,
    () => `<path d="M36 70h28q0 16-14 16t-14-16z" fill="${INK}" ${st}/><path d="M43 81q7-5 14 0" fill="#ff6fb5"/>`,
    () => `<path d="M38 72q12 8 24 0" fill="none" ${st}/><path d="M48 75v7a5 5 0 0 0 10 0v-7" fill="#ff6fb5" ${st}/>`,
    () => `<rect x="36" y="69" width="28" height="12" rx="4" fill="#fff" ${st}/><path d="M36 75h28M45 69v12M55 69v12" stroke="${INK}" stroke-width="2"/>`,
    () => `<path d="M36 74q4-5 7 0t7 0 7 0 7 0" fill="none" ${st}/>`,
    () => `<ellipse cx="50" cy="75" rx="5" ry="6" fill="${INK}"/>`,
  ];

  const HATS = [
    () => '',
    () => `<path d="M36 30L50 2l14 28z" fill="#4cc9f0" ${st}/><path d="M41 20l18 0M45 12h10" stroke="#ffd23f" stroke-width="3"/><circle cx="50" cy="3" r="4" fill="#ffd23f" ${st}/>`,
    () => `<path d="M30 30V12l10 9 10-13 10 13 10-9v18z" fill="#ffd23f" ${st}/><circle cx="50" cy="22" r="3" fill="#ff5252"/>`,
    () => `<path d="M30 30a20 15 0 0 1 40 0z" fill="#ff5252" ${st}/><path d="M50 15V6M38 5h24" ${st}/><circle cx="50" cy="6" r="2.5" fill="${INK}"/>`,
    () => `<path d="M50 28V8" ${st}/><circle cx="50" cy="7" r="6" fill="#ff6fb5" ${st}/>`,
    () => `<rect x="34" y="4" width="32" height="24" rx="2" fill="${INK}"/><rect x="26" y="26" width="48" height="6" rx="3" fill="${INK}"/><rect x="34" y="20" width="32" height="5" fill="#ff5252"/>`,
    () => `<path d="M28 32q-6-14 2-24q2 12 10 18zM72 32q6-14-2-24q-2 12-10 18z" fill="#ff5252" ${st}/>`,
    () => `<g transform="translate(70 26)">${[0, 72, 144, 216, 288].map((a) => `<circle cx="${(Math.sin((a * Math.PI) / 180) * 8).toFixed(1)}" cy="${(-Math.cos((a * Math.PI) / 180) * 8).toFixed(1)}" r="6" fill="#fff" ${st}/>`).join('')}<circle r="5" fill="#ffd23f" ${st}/></g>`,
  ];

  const PARTS = { c: COLORS.length, s: BODIES.length, e: EYES.length, m: MOUTHS.length, h: HATS.length };
  const LABELS = { c: 'Colour', s: 'Body', e: 'Eyes', m: 'Mouth', h: 'Hat' };
  const safe = (a) => {
    const o = {};
    for (const k in PARTS) o[k] = Number.isInteger(a && a[k]) && a[k] >= 0 && a[k] < PARTS[k] ? a[k] : 0;
    return o;
  };
  function svg(a, cls = 'av') {
    const v = safe(a);
    return `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true">${BODIES[v.s](COLORS[v.c])}${EYES[v.e]()}${MOUTHS[v.m]()}${HATS[v.h]()}</svg>`;
  }
  function random() {
    const o = {};
    for (const k in PARTS) o[k] = Math.floor(Math.random() * PARTS[k]);
    return o;
  }
  // Editor: returns HTML; call bind(root, get, set) after inserting it.
  function editorHtml(a) {
    const rows = Object.keys(PARTS).map((k) => `<div class="av-row"><button type="button" data-k="${k}" data-d="-1" aria-label="Previous ${LABELS[k]}">◀</button><span>${LABELS[k]}</span><button type="button" data-k="${k}" data-d="1" aria-label="Next ${LABELS[k]}">▶</button></div>`).join('');
    return `<div class="av-edit"><div class="av-big">${svg(a)}</div><div class="av-rows">${rows}<button type="button" class="av-dice" data-random="1">🎲 Surprise me</button></div></div>`;
  }
  function bind(root, get, set) {
    root.querySelector('.av-edit').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      let a = { ...safe(get()) };
      if (b.dataset.random) a = random();
      else { const k = b.dataset.k; a[k] = (a[k] + Number(b.dataset.d) + PARTS[k]) % PARTS[k]; }
      root.querySelector('.av-big').innerHTML = svg(a);
      set(a);
    });
  }
  window.Avatar = { svg, random, editorHtml, bind, safe };
})();
