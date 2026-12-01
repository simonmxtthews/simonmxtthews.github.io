/* simonmatthews.ca — everything that moves. No dependencies. */
(() => {
  'use strict';

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ------------------------------------------------------------------ */
  /* reveal                                                              */
  /* ------------------------------------------------------------------ */

  const revealables = $$('[data-r]');
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('in');
      io.unobserve(e.target);
      const s = $('[data-scramble]', e.target);
      if (s) setTimeout(() => scramble(s), (+e.target.style.getPropertyValue('--d') || 0) + 150);
    }
  }, { rootMargin: '0px 0px -6% 0px' });

  let stagger = 0;
  for (const el of revealables) {
    const r = el.getBoundingClientRect();
    if (r.top < innerHeight) { el.style.setProperty('--d', 80 + stagger * 75); stagger++; }
    io.observe(el);
  }

  /* ------------------------------------------------------------------ */
  /* scramble (a tiny cryptogram, decoding)                              */
  /* ------------------------------------------------------------------ */

  const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ·:+*/<>';
  function scramble(el) {
    if (reduced || el._busy) return;
    const final = el.dataset.text || (el.dataset.text = el.textContent);
    el._busy = true;
    const len = final.length;
    const start = performance.now();
    const dur = 520 + len * 30;
    const tick = (now) => {
      const p = clamp((now - start) / dur, 0, 1);
      let out = '';
      for (let i = 0; i < len; i++) {
        const lock = (i / len) * 0.75 + 0.2;
        out += p >= lock || final[i] === ' ' ? final[i] : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      }
      el.textContent = out;
      if (p < 1) requestAnimationFrame(tick);
      else { el.textContent = final; el._busy = false; }
    };
    requestAnimationFrame(tick);
  }
  $$('.label').forEach((l) => {
    const s = $('[data-scramble]', l);
    if (s) l.addEventListener('pointerenter', () => scramble(s));
  });

  /* ------------------------------------------------------------------ */
  /* clock                                                               */
  /* ------------------------------------------------------------------ */

  const clock = $('#clock');
  if (clock) {
    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Toronto', hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true, timeZoneName: 'short',
    });
    const draw = () => {
      const parts = fmt.formatToParts(new Date());
      const get = (t) => (parts.find((p) => p.type === t) || {}).value || '';
      const ampm = get('dayPeriod').replace(/\./g, '').toLowerCase();
      clock.textContent = `${get('hour')}:${get('minute')}:${get('second')} ${ampm} ${get('timeZoneName')}`;
    };
    draw();
    setInterval(draw, 1000);
  }

  /* ------------------------------------------------------------------ */
  /* copy email                                                          */
  /* ------------------------------------------------------------------ */

  $$('[data-copy]').forEach((b) => {
    b.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(b.dataset.copy);
        b.textContent = 'copied ✓';
      } catch { b.textContent = b.dataset.copy; }
      clearTimeout(b._t);
      b._t = setTimeout(() => (b.textContent = 'copy'), 1800);
    });
  });

  /* ------------------------------------------------------------------ */
  /* the sky                                                             */
  /* ------------------------------------------------------------------ */

  const sky = $('#sky');
  const status = $('#sky-status');
  if (sky) {
    const ctx = sky.getContext('2d');
    let W = 0, H = 0, DPR = 1;
    let stars = [];
    const sats = [];
    let meteor = null;
    const ptr = { x: -9999, y: -9999, sx: -9999, sy: -9999, active: false, t: 0 };
    let scrollY = window.scrollY;
    let nextSat = performance.now() + 2500 + Math.random() * 3000;
    let nextMeteor = performance.now() + 20000 + Math.random() * 25000;

    const TINTS = [
      [255, 255, 255], [255, 255, 255], [255, 255, 255], [255, 255, 255],
      [255, 238, 214], [255, 226, 190], [208, 222, 255], [255, 210, 170],
    ];

    let colL = 0, colR = 0;
    function measureCol() {
      const m = $('main');
      if (!m) { colL = colR = -1; return; }
      const r = m.getBoundingClientRect();
      colL = r.left - 24; colR = r.right + 24;
      if (innerWidth < 700) { colL = -9999; colR = -9999; }  // phones: the whole screen is the column
    }
    function seed() {
      DPR = Math.min(2, window.devicePixelRatio || 1);
      W = innerWidth; H = innerHeight;
      measureCol();
      sky.width = Math.round(W * DPR);
      sky.height = Math.round(H * DPR);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      const n = Math.min(650, Math.round((W * H) / 4200));
      // the same sky on every page: a seeded generator, so moving between pages feels like one place
      let h = 0x5eed1e;
      const rand = () => {
        h |= 0; h = (h + 0x6d2b79f5) | 0;
        let t = Math.imul(h ^ (h >>> 15), 1 | h);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      stars = Array.from({ length: n }, () => {
        const z = rand();
        return {
          x: rand() * W,
          y: rand() * H,
          z,                                      // depth: 0 far, 1 near
          r: 0.25 + Math.pow(rand(), 3.2) * 1.25 + z * 0.2,
          a: 0.12 + Math.pow(rand(), 1.6) * 0.55,
          tw: rand() * Math.PI * 2,
          ts: 0.3 + rand() * 1.4,
          c: TINTS[(rand() * TINTS.length) | 0],
          glow: 0,
        };
      });
    }

    function spawnSat(now) {
      // enter from a random edge, cross on a gentle diagonal
      const fromLeft = Math.random() < 0.5;
      const y0 = H * (0.08 + Math.random() * 0.75);
      const y1 = clamp(y0 + (Math.random() - 0.5) * H * 0.7, 0, H);
      const x0 = fromLeft ? -20 : W + 20;
      const x1 = fromLeft ? W + 20 : -20;
      const len = Math.hypot(x1 - x0, y1 - y0);
      const speed = 34 + Math.random() * 40;              // px / s
      const id = identify();
      sats.push({ x0, y0, x1, y1, t0: now, dur: (len / speed) * 1000, ...id, flare: id.flares || Math.random() < 0.15 ? 0.3 + Math.random() * 0.4 : -1 });
    }

    // every satellite gets a believable identity, the way Satellite Map labels them
    const rnd = (n) => Math.floor(Math.random() * n);
    function identify() {
      const roll = Math.random();
      if (roll < 0.58) return { name: `STARLINK-${31000 + rnd(4200)}`, alt: 540 + rnd(30), col: '#5b9dff' };
      if (roll < 0.72) return { name: `ONEWEB-0${100 + rnd(650)}`, alt: 1195 + rnd(15), col: '#a78bfa' };
      if (roll < 0.82) return { name: `IRIDIUM ${102 + rnd(80)}`, alt: 776 + rnd(8), col: '#fbbf24', flares: true };
      if (roll < 0.9) return { name: `NOAA ${15 + rnd(6)}`, alt: 830 + rnd(40), col: '#34d399' };
      if (roll < 0.95) return { name: 'HST', alt: 515 + rnd(10), col: '#f472b6' };
      return { name: 'ISS (ZARYA)', alt: 415 + rnd(8), col: '#f87171' };
    }

    function tag(x, y, s) {
      const label = s.name;
      const meta = `${s.alt} km`;
      ctx.font = '500 10px "IBM Plex Mono", ui-monospace, monospace';
      const w1 = ctx.measureText(label).width;
      ctx.font = '400 10px "IBM Plex Mono", ui-monospace, monospace';
      const w2 = ctx.measureText(meta).width;
      const w = 22 + w1 + 8 + w2 + 10;
      let bx = x + 12, by = y - 11;
      if (bx + w > W - 8) bx = x - 12 - w;
      ctx.fillStyle = 'rgba(12,13,17,0.88)';
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(bx, by, w, 22, 6) : ctx.rect(bx, by, w, 22);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = s.col;
      ctx.beginPath(); ctx.arc(bx + 11, by + 11, 3, 0, 6.283); ctx.fill();
      ctx.textAlign = 'left';
      ctx.font = '500 10px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillStyle = 'rgba(236,235,231,0.95)';
      ctx.fillText(label, bx + 20, by + 14.5);
      ctx.font = '400 10px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillStyle = 'rgba(236,235,231,0.45)';
      ctx.fillText(meta, bx + 20 + w1 + 8, by + 14.5);
      // a selection ring, as if you'd clicked it
      ctx.strokeStyle = s.col;
      ctx.globalAlpha = 0.8;
      ctx.beginPath(); ctx.arc(x, y, 5.5, 0, 6.283); ctx.stroke();
      ctx.globalAlpha = 1;
    }

    function spawnMeteor(now) {
      const x = W * (0.2 + Math.random() * 0.8);
      const y = H * Math.random() * 0.4;
      const ang = Math.PI * (0.7 + Math.random() * 0.15);
      meteor = { x, y, dx: Math.cos(ang), dy: Math.sin(ang), t0: now, dur: 650 + Math.random() * 300, len: 120 + Math.random() * 80 };
    }

    function frame(now) {
      ctx.clearRect(0, 0, W, H);
      const t = now / 1000;

      // smooth pointer
      ptr.sx += (ptr.x - ptr.sx) * 0.12;
      ptr.sy += (ptr.y - ptr.sy) * 0.12;
      const near = [];
      const R = 170;

      for (const s of stars) {
        // parallax: nearer stars drift more with scroll and pointer
        let y = (s.y - scrollY * (0.03 + s.z * 0.11)) % H;
        if (y < 0) y += H;
        const px = ptr.active && finePointer ? (ptr.sx / W - 0.5) * s.z * -10 : 0;
        const py = ptr.active && finePointer ? (ptr.sy / H - 0.5) * s.z * -6 : 0;
        const x = s.x + px;
        y += py;
        s.px = x; s.py = y;

        const d = Math.hypot(x - ptr.sx, y - ptr.sy);
        const target = ptr.active && d < R ? 1 - d / R : 0;
        s.glow += (target - s.glow) * 0.08;
        if (target > 0.05) near.push(s);

        const twinkle = reduced ? 1 : 0.72 + 0.28 * Math.sin(t * s.ts + s.tw);
        // quieter behind the text column so reading always wins
        const edge = Math.min(x - colL, colR - x);
        const hush = edge > 0 ? 1 - 0.62 * clamp(edge / 60, 0, 1) : 1;
        const a = clamp(s.a * twinkle * hush + s.glow * 0.7, 0, 1);
        const r = s.r + s.glow * 0.9;
        const [cr, cg, cb] = s.c;
        if (r > 0.9) {
          ctx.fillStyle = `rgba(${cr},${cg},${cb},${a * 0.13})`;
          ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, 6.283); ctx.fill();
        }
        ctx.fillStyle = `rgba(${cr},${cg},${cb},${a})`;
        ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
      }

      // constellation: link the stars around the pointer, label a few distances
      if (near.length > 1) {
        near.sort((a, b) => b.glow - a.glow);
        const set = near.slice(0, 9);
        const linked = new Set([set[0]]);
        const edges = [];
        // grow a tiny spanning tree outward from the brightest star
        while (linked.size < set.length) {
          let best = null;
          for (const a of linked) for (const b of set) {
            if (linked.has(b)) continue;
            const d = Math.hypot(a.px - b.px, a.py - b.py);
            if (!best || d < best.d) best = { a, b, d };
          }
          if (!best || best.d > 150) break;
          linked.add(best.b);
          edges.push(best);
        }
        ctx.lineWidth = 0.6;
        ctx.font = '9px "IBM Plex Mono", ui-monospace, monospace';
        ctx.textAlign = 'center';
        edges.forEach((e, i) => {
          const g = Math.min(e.a.glow, e.b.glow);
          ctx.strokeStyle = `rgba(190,205,255,${g * 0.45})`;
          ctx.beginPath(); ctx.moveTo(e.a.px, e.a.py); ctx.lineTo(e.b.px, e.b.py); ctx.stroke();
          if (i < 3 && g > 0.25 && e.d > 46) {
            const ly = (e.d / 11.5).toFixed(1);
            ctx.fillStyle = `rgba(190,205,255,${(g - 0.2) * 0.75})`;
            ctx.fillText(`${ly} ly`, (e.a.px + e.b.px) / 2, (e.a.py + e.b.py) / 2 - 4);
          }
        });
      }

      // satellites
      if (!reduced && now > nextSat && sats.length < 2) {
        spawnSat(now);
        nextSat = now + 7000 + Math.random() * 9000;
      }
      for (let i = sats.length - 1; i >= 0; i--) {
        const s = sats[i];
        const p = (now - s.t0) / s.dur;
        if (p >= 1) { sats.splice(i, 1); continue; }
        const x = s.x0 + (s.x1 - s.x0) * p;
        const y = s.y0 + (s.y1 - s.y0) * p;
        const dx = (s.x1 - s.x0) / Math.hypot(s.x1 - s.x0, s.y1 - s.y0);
        const dy = (s.y1 - s.y0) / Math.hypot(s.x1 - s.x0, s.y1 - s.y0);
        let a = 0.55;
        if (s.flare > 0) a += Math.max(0, 1 - Math.abs(p - s.flare) * 14) * 0.45;
        const trail = ctx.createLinearGradient(x, y, x - dx * 70, y - dy * 70);
        trail.addColorStop(0, `rgba(255,255,255,${a * 0.35})`);
        trail.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = trail;
        ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - dx * 70, y - dy * 70); ctx.stroke();
        ctx.fillStyle = `rgba(255,255,255,${a})`;
        ctx.beginPath(); ctx.arc(x, y, a > 0.7 ? 1.6 : 1.1, 0, 6.283); ctx.fill();
        if (a > 0.75) {
          ctx.fillStyle = `rgba(255,255,255,${(a - 0.75) * 0.5})`;
          ctx.beginPath(); ctx.arc(x, y, 7, 0, 6.283); ctx.fill();
        }
        s.hover = ptr.active && Math.hypot(ptr.x - x, ptr.y - y) < 26;
        if (s.hover) tag(x, y, s);
      }

      // a rare meteor
      if (!reduced && !meteor && now > nextMeteor) { spawnMeteor(now); nextMeteor = now + 30000 + Math.random() * 40000; }
      if (meteor) {
        const p = (now - meteor.t0) / meteor.dur;
        if (p >= 1) meteor = null;
        else {
          const e = 1 - Math.pow(1 - p, 2);
          const hx = meteor.x + meteor.dx * meteor.len * 2.2 * e;
          const hy = meteor.y + meteor.dy * meteor.len * 2.2 * e;
          const fade = Math.sin(p * Math.PI);
          const g = ctx.createLinearGradient(hx, hy, hx - meteor.dx * meteor.len, hy - meteor.dy * meteor.len);
          g.addColorStop(0, `rgba(255,248,220,${0.8 * fade})`);
          g.addColorStop(1, 'rgba(255,248,220,0)');
          ctx.strokeStyle = g; ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - meteor.dx * meteor.len, hy - meteor.dy * meteor.len); ctx.stroke();
        }
      }

      if (status) {
        const n = sats.length;
        const txt = n === 1 ? `${sats[0].name} overhead · ${sats[0].alt} km`
          : n ? `${n} satellites overhead` : `${stars.length} stars · clear skies`;
        if (status.textContent !== txt) { status.textContent = txt; status.classList.toggle('seen', n > 0); }
      }

      if (!reduced) requestAnimationFrame(frame);
    }

    seed();
    let rt;
    addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => { if (Math.abs(innerWidth - W) > 40 || Math.abs(innerHeight - H) > 120) seed(); if (reduced) frame(performance.now()); }, 150);
    });
    addEventListener('scroll', () => { scrollY = window.scrollY; if (reduced) frame(performance.now()); }, { passive: true });
    if (finePointer) {
      addEventListener('pointermove', (e) => {
        if (!ptr.active) { ptr.sx = e.clientX; ptr.sy = e.clientY; }
        ptr.x = e.clientX; ptr.y = e.clientY; ptr.active = true;
      }, { passive: true });
      document.addEventListener('pointerleave', () => { ptr.active = false; ptr.x = ptr.y = -9999; });
    } else if (!reduced) {
      // on touch screens, a tap lights up the stars under your finger for a moment
      let off;
      addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'touch') return;
        ptr.x = ptr.sx = e.clientX;
        ptr.y = ptr.sy = e.clientY;
        ptr.active = true;
        clearTimeout(off);
        off = setTimeout(() => { ptr.active = false; }, 1600);
      }, { passive: true });
    }
    requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------------ */
  /* mini crossword                                                      */
  /* ------------------------------------------------------------------ */

  const XW = {
    rows: 7, cols: 6,
    words: [
      { n: 1, dir: 'down',   r: 0, c: 2, ans: 'GLOBE', clue: 'It spins; name a country on it' },
      { n: 2, dir: 'down',   r: 2, c: 4, ans: 'ATLAS', clue: 'Book of maps, or a Titan' },
      { n: 3, dir: 'across', r: 3, c: 0, ans: 'ORBIT', clue: 'A satellite keeps to one' },
      { n: 4, dir: 'across', r: 5, c: 3, ans: 'MAP',   clue: 'Not the territory' },
    ],
  };
  XW.words.forEach((w) => {
    w.cells = [...w.ans].map((_, i) => (w.dir === 'down' ? [w.r + i, w.c] : [w.r, w.c + i]));
  });
  const key = (r, c) => r * XW.cols + c;

  function mountCrossword(host, interactive) {
    host.classList.add('xw-host');
    const root = document.createElement('div');
    root.className = 'xw';
    const grid = document.createElement('div');
    grid.className = 'xw-grid';
    grid.setAttribute('role', 'grid');
    grid.setAttribute('aria-label', 'Crossword grid');
    const solution = new Map();
    const numbers = new Map();
    XW.words.forEach((w) => {
      numbers.set(key(w.r, w.c), w.n);
      w.cells.forEach(([r, c], i) => solution.set(key(r, c), w.ans[i]));
    });
    const cells = new Map();
    let idx = 0;
    for (let r = 0; r < XW.rows; r++) for (let c = 0; c < XW.cols; c++) {
      const el = document.createElement('div');
      el.className = 'xw-cell';
      const k = key(r, c);
      if (!solution.has(k)) el.classList.add('blank');
      else {
        el.style.setProperty('--i', idx++);
        el.dataset.k = k;
        if (numbers.has(k)) { const s = document.createElement('sup'); s.textContent = numbers.get(k); el.append(s); }
        const ch = document.createElement('span'); el.append(ch);
        cells.set(k, { el, ch, r, c, v: '' });
      }
      grid.append(el);
    }

    const side = document.createElement('div');
    side.className = 'xw-side';
    side.innerHTML = `
      <div class="xw-logo"><img src="/assets/projects/ps-puzzles-logo.webp" alt="" width="40" height="40">PS Puzzles</div>
      <div class="xw-clues">
        ${['across', 'down'].map((d) => `<div class="xw-group"><b>${d}</b>${XW.words.filter((w) => w.dir === d)
          .map((w) => `<div data-n="${w.n}${d[0]}"><span>${w.n}</span>${w.clue} (${w.ans.length})</div>`).join('')}</div>`).join('')}
      </div>
      <div class="xw-status" aria-live="polite"></div>`;
    root.append(grid, side);
    host.append(root);
    const statusEl = $('.xw-status', side);
    const clueEl = (w) => $(`[data-n="${w.n}${w.dir[0]}"]`, side);

    const set = (cell, v, animate) => {
      cell.v = v;
      cell.ch.textContent = v;
      cell.el.classList.toggle('ok', false);
      if (animate && v) { cell.el.classList.remove('pop'); void cell.el.offsetWidth; cell.el.classList.add('pop'); }
    };
    const clearMarks = () => cells.forEach((x) => x.el.classList.remove('word', 'cur'));
    const highlight = (w, cur) => {
      clearMarks();
      $$('.xw-clues [data-n]', side).forEach((d) => d.classList.remove('act'));
      if (!w) return;
      w.cells.forEach(([r, c]) => cells.get(key(r, c)).el.classList.add('word'));
      if (cur) cells.get(key(cur[0], cur[1])).el.classList.add('cur');
      clueEl(w).classList.add('act');
    };
    const refreshDone = () => {
      XW.words.forEach((w) => {
        const ok = w.cells.every(([r, c]) => cells.get(key(r, c)).v === w.ans[w.cells.findIndex(([rr, cc]) => rr === r && cc === c)]);
        clueEl(w).classList.toggle('done', ok);
      });
    };
    const reset = () => {
      cells.forEach((x) => set(x, ''));
      root.classList.remove('solved');
      $$('.xw-clues [data-n]', side).forEach((d) => d.classList.remove('done', 'act'));
      clearMarks();
    };

    /* --- autoplay: the grid fills itself in --- */
    let run = 0;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    async function auto() {
      const my = ++run;
      const alive = () => my === run;
      while (alive()) {
        reset();
        statusEl.textContent = '';
        await sleep(500);
        for (const w of [XW.words[0], XW.words[2], XW.words[1], XW.words[3]]) {
          if (!alive()) return;
          for (let i = 0; i < w.cells.length; i++) {
            if (!alive()) return;
            const [r, c] = w.cells[i];
            highlight(w, [r, c]);
            const cell = cells.get(key(r, c));
            if (cell.v !== w.ans[i]) { await sleep(150 + Math.random() * 110); if (!alive()) return; set(cell, w.ans[i], true); }
            await sleep(70);
          }
          refreshDone();
          await sleep(380);
        }
        if (!alive()) return;
        highlight(null);
        root.classList.add('solved');
        statusEl.textContent = 'Solved · 0:41';
        await sleep(2600);
      }
    }
    const stop = () => { run++; };

    /* --- interactive mode --- */
    let cur = null, dir = 'across', playing = false, t0 = 0, timer = 0;
    const wordAt = (r, c, d) => XW.words.find((w) => w.dir === d && w.cells.some(([rr, cc]) => rr === r && cc === c));
    const input = document.createElement('input');
    input.className = 'xw-input';
    input.setAttribute('aria-label', 'Type a letter');
    input.autocapitalize = 'characters';
    input.autocomplete = 'off';
    input.spellcheck = false;
    root.append(input);

    function focusCell(r, c, d) {
      if (!wordAt(r, c, d)) d = d === 'across' ? 'down' : 'across';
      cur = [r, c]; dir = d;
      highlight(wordAt(r, c, d), cur);
    }
    function begin() {
      if (playing) return;
      stop();
      reset();
      playing = true;
      t0 = performance.now();
      clearInterval(timer);
      timer = setInterval(() => {
        const s = Math.floor((performance.now() - t0) / 1000);
        statusEl.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      }, 250);
    }
    function step(delta) {
      const w = wordAt(cur[0], cur[1], dir);
      const i = w.cells.findIndex(([r, c]) => r === cur[0] && c === cur[1]);
      const j = i + delta;
      if (j >= 0 && j < w.cells.length) focusCell(...w.cells[j], dir);
      else if (delta > 0) {
        // jump to the next unfinished word
        const order = [XW.words[2], XW.words[3], XW.words[0], XW.words[1]];
        const k = order.indexOf(w);
        for (let m = 1; m <= order.length; m++) {
          const nw = order[(k + m) % order.length];
          const empty = nw.cells.find(([r, c]) => !cells.get(key(r, c)).v);
          if (empty) { focusCell(...empty, nw.dir); return; }
        }
      }
    }
    function type(ch) {
      if (!cur) return;
      begin();
      set(cells.get(key(...cur)), ch, true);
      refreshDone();
      if ([...cells.entries()].every(([k, x]) => x.v === solution.get(k))) return win();
      step(1);
    }
    function win() {
      clearInterval(timer);
      const s = Math.floor((performance.now() - t0) / 1000);
      highlight(null);
      root.classList.add('solved');
      statusEl.textContent = `Solved in ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}. Nice.`;
      playing = false;
      cur = null;
      input.blur();
    }
    function onKey(e) {
      if (!cur) return;
      const k = e.key;
      if (/^[a-z]$/i.test(k) && !e.metaKey && !e.ctrlKey) { e.preventDefault(); type(k.toUpperCase()); return; }
      if (k === 'Backspace') {
        e.preventDefault(); begin();
        const cell = cells.get(key(...cur));
        if (cell.v) set(cell, ''); else { step(-1); set(cells.get(key(...cur)), ''); }
        refreshDone();
        return;
      }
      const moves = { ArrowLeft: [0, -1, 'across'], ArrowRight: [0, 1, 'across'], ArrowUp: [-1, 0, 'down'], ArrowDown: [1, 0, 'down'] };
      if (moves[k]) {
        e.preventDefault();
        const [dr, dc, d] = moves[k];
        if (dir !== d && wordAt(cur[0], cur[1], d)) { focusCell(cur[0], cur[1], d); return; }
        let r = cur[0] + dr, c = cur[1] + dc;
        while (r >= 0 && r < XW.rows && c >= 0 && c < XW.cols) {
          if (cells.has(key(r, c))) { focusCell(r, c, d); return; }
          r += dr; c += dc;
        }
        return;
      }
      if (k === 'Tab' || k === 'Enter') { e.preventDefault(); step(99); }
      if (k === 'Escape') { input.blur(); highlight(null); cur = null; }
    }

    if (interactive) {
      grid.addEventListener('pointerdown', (e) => {
        const el = e.target.closest('.xw-cell:not(.blank)');
        if (!el) return;
        e.preventDefault();
        if (root.classList.contains('solved') && !playing) { playing = false; }
        begin();
        const { r, c } = cells.get(+el.dataset.k);
        const same = cur && cur[0] === r && cur[1] === c;
        focusCell(r, c, same ? (dir === 'across' ? 'down' : 'across') : dir);
        input.focus({ preventScroll: true });
      });
      input.addEventListener('keydown', onKey);
      input.addEventListener('input', () => {
        const v = input.value.replace(/[^a-z]/gi, '');
        input.value = '';
        if (v) type(v.slice(-1).toUpperCase());
      });
      input.addEventListener('blur', () => { if (playing) highlight(null); });
    }

    return {
      start() { if (!playing) auto(); },
      stop() { if (!playing) { stop(); } },
    };
  }

  /* ------------------------------------------------------------------ */
  /* rows that open                                                      */
  /* ------------------------------------------------------------------ */

  const crosswords = new WeakMap();
  function getCrossword(frame) {
    if (!crosswords.has(frame)) crosswords.set(frame, mountCrossword(frame, frame.hasAttribute('data-interactive')));
    return crosswords.get(frame);
  }

  function setOpen(row, open) {
    const btn = $('.row-head', row);
    row.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', String(open));
    const v = $('video', row);
    if (v) {
      if (open) { v.preload = 'auto'; if (reduced) v.controls = true; else v.play().catch(() => {}); }
      else v.pause();
    }
    const xw = $('[data-xw]', row);
    if (xw) { const x = getCrossword(xw); open && !reduced ? x.start() : x.stop(); }
  }

  $$('button.row-head').forEach((btn) => {
    const row = btn.closest('.row');
    btn.addEventListener('click', () => {
      const open = !row.classList.contains('open');
      setOpen(row, open);
      hidePeek();
      if (open && row.id) history.replaceState(null, '', `#${row.id}`);
      else if (!open && location.hash === `#${row.id}`) history.replaceState(null, '', location.pathname);
    });
  });

  $$('.row-head').forEach((h) => {
    h.addEventListener('pointermove', (e) => {
      const r = h.getBoundingClientRect();
      h.closest('.row').style.setProperty('--mx', `${e.clientX - r.left}px`);
    });
  });

  // deep links: /#globetracer opens that row
  if (location.hash) {
    const row = document.getElementById(location.hash.slice(1));
    if (row && row.classList.contains('row') && $('button.row-head', row)) {
      setOpen(row, true);
      setTimeout(() => row.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' }), 300);
    }
  }

  // pause any open video that scrolls out of view
  const vio = new IntersectionObserver((es) => es.forEach((e) => {
    const v = e.target;
    if (!e.isIntersecting) v.pause();
    else if (v.closest('.row.open') && !reduced) v.play().catch(() => {});
  }), { threshold: 0.15 });
  $$('.detail video').forEach((v) => vio.observe(v));

  // long-form pages: videos play while on screen, crosswords run while visible
  const aio = new IntersectionObserver((es) => es.forEach((e) => {
    const el = e.target;
    if (el.tagName === 'VIDEO') {
      if (e.isIntersecting) { el.preload = 'auto'; if (reduced) el.controls = true; else el.play().catch(() => {}); }
      else el.pause();
    } else {
      const x = getCrossword(el);
      e.isIntersecting && !reduced ? x.start() : x.stop();
    }
  }), { threshold: 0.25 });
  $$('video[data-autoplay]').forEach((v) => aio.observe(v));
  $$('[data-xw]').forEach((f) => { if (!f.closest('.row')) aio.observe(f); });

  /* ------------------------------------------------------------------ */
  /* the floating preview                                                */
  /* ------------------------------------------------------------------ */

  const peek = $('.peek');
  const peekCache = new Map();
  let peekOn = null, peekEl = null;
  const pos = { x: 0, y: 0, tx: 0, ty: 0, vx: 0, rot: 0, s: 0.9, ts: 0.9 };
  let peekRaf = 0;

  function peekContent(spec) {
    if (peekCache.has(spec)) return peekCache.get(spec);
    let el;
    const [kind, rest = ''] = spec.split(/:(.*)/s);
    if (kind === 'video') {
      const [src, poster] = rest.split('|');
      el = document.createElement('video');
      el.muted = true; el.loop = true; el.playsInline = true; el.preload = 'auto';
      el.setAttribute('muted', ''); el.setAttribute('playsinline', '');
      if (poster) el.poster = poster;
      el.src = src;
    } else if (kind === 'img') {
      el = new Image();
      el.decoding = 'async';
      el.src = rest;
      el.alt = '';
    } else if (kind === 'xw') {
      el = document.createElement('div');
      el._xw = mountCrossword(el, false);
    }
    peek.append(el);
    peekCache.set(spec, el);
    return el;
  }

  function showPeek(trigger, e) {
    const spec = trigger.dataset.peek;
    const row = trigger.closest('.row');
    if (row && row.classList.contains('open')) return;
    const tint = getComputedStyle(trigger).getPropertyValue('--tint') || '#fff';
    peek.style.setProperty('--tint', tint.trim());
    const aspect = trigger.dataset.aspect;
    peek.style.width = aspect ? '13rem' : '';
    peek.style.aspectRatio = aspect ? aspect : '';

    const el = peekContent(spec);
    if (peekEl && peekEl !== el) {
      peekEl.classList.remove('on');
      if (peekEl.tagName === 'VIDEO') peekEl.pause();
      if (peekEl._xw) peekEl._xw.stop();
    }
    peekEl = el;
    requestAnimationFrame(() => el.classList.add('on'));
    if (el.tagName === 'VIDEO' && !reduced) el.play().catch(() => {});
    if (el._xw && !reduced) el._xw.start();

    if (!peekOn) {
      pos.x = pos.tx = e.clientX;
      pos.y = pos.ty = e.clientY;
      pos.s = 0.9;
    }
    peekOn = trigger;
    peekRect = trigger.getBoundingClientRect();
    pos.ts = 1;
    peek.classList.add('on');
    if (!peekRaf) peekRaf = requestAnimationFrame(tickPeek);
  }

  function hidePeek() {
    if (!peekOn) return;
    peekOn = null;
    pos.ts = 0.92;
    peek.classList.remove('on');
    setTimeout(() => {
      if (peekOn || !peekEl) return;
      if (peekEl.tagName === 'VIDEO') peekEl.pause();
      if (peekEl._xw) peekEl._xw.stop();
    }, 300);
  }

  let colCache = null, peekRect = null;
  addEventListener('resize', () => { colCache = null; });
  function colRect() {
    if (!colCache) {
      const m = $('main') || document.body;
      const r = m.getBoundingClientRect();
      colCache = { left: r.left, right: r.right };
    }
    return colCache;
  }

  function tickPeek() {
    const w = peek.offsetWidth, h = peek.offsetHeight;
    const gap = 26;
    const col = colRect();
    const room = innerWidth - col.right;
    let tx, ty;
    if (room >= w + 64) {
      // wide screens: float in the right-hand margin, drifting a little with the cursor
      tx = col.right + 40 + clamp((pos.tx - col.left) * 0.07, 0, room - w - 64);
      ty = clamp(pos.ty - h / 2, 12, innerHeight - h - 12);
    } else {
      // narrower: hover just above the row (or below, near the top) so it never covers what you're reading
      const r = peekRect || { top: pos.ty - 20, bottom: pos.ty + 20 };
      tx = clamp(pos.tx - w * 0.35, 12, innerWidth - w - 12);
      ty = r.top - h - gap * 0.5 >= 12 ? r.top - h - gap * 0.5 : r.bottom + gap * 0.5;
    }
    const k = reduced ? 1 : 0.16;
    const nx = pos.x + (tx - pos.x) * k;
    pos.vx = nx - pos.x;
    pos.x = nx;
    pos.y += (ty - pos.y) * k;
    pos.rot += (clamp(pos.vx * 0.55, -7, 7) - pos.rot) * 0.12;
    pos.s += (pos.ts - pos.s) * 0.14;
    peek.style.transform = `translate3d(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px, 0) rotate(${pos.rot.toFixed(2)}deg) scale(${pos.s.toFixed(3)})`;
    if (peekOn || Math.abs(pos.s - pos.ts) > 0.002 || Math.abs(pos.vx) > 0.05) peekRaf = requestAnimationFrame(tickPeek);
    else peekRaf = 0;
  }

  if (peek && finePointer) {
    $$('[data-peek]').forEach((t) => {
      t.addEventListener('pointerenter', (e) => { pos.tx = e.clientX; pos.ty = e.clientY; showPeek(t, e); });
      t.addEventListener('pointermove', (e) => { pos.tx = e.clientX; pos.ty = e.clientY; });
      t.addEventListener('pointerleave', hidePeek);
    });
    addEventListener('scroll', hidePeek, { passive: true });
    // warm the cache once things are calm, so the first hover is instant
    const warm = () => $$('[data-peek^="img:"]').forEach((t) => peekContent(t.dataset.peek));
    'requestIdleCallback' in window ? requestIdleCallback(warm, { timeout: 3000 }) : setTimeout(warm, 2000);
  }

  /* ------------------------------------------------------------------ */
  /* lightbox (media page)                                               */
  /* ------------------------------------------------------------------ */

  const lb = $('.lightbox');
  if (lb) {
    const items = $$('[data-full]');
    const img = $('img', lb);
    const count = $('.lb-count', lb);
    const cap = $('.lb-cap', lb);
    let i = 0;
    const show = (n) => {
      i = (n + items.length) % items.length;
      const it = items[i];
      img.src = it.dataset.full;
      img.alt = $('img', it).alt;
      img.style.animation = 'none'; void img.offsetWidth; img.style.animation = '';
      count.textContent = `${String(i + 1).padStart(2, '0')} / ${String(items.length).padStart(2, '0')}`;
      cap.textContent = it.closest('[data-set]')?.dataset.set || '';
      // preload neighbours
      [i + 1, i - 1].forEach((m) => { const p = items[(m + items.length) % items.length]; new Image().src = p.dataset.full; });
    };
    items.forEach((it, n) => it.addEventListener('click', () => { show(n); lb.showModal(); }));
    $('[data-prev]', lb).addEventListener('click', (e) => { e.stopPropagation(); show(i - 1); });
    $('[data-next]', lb).addEventListener('click', (e) => { e.stopPropagation(); show(i + 1); });
    $('[data-close]', lb).addEventListener('click', (e) => { e.stopPropagation(); lb.close(); });
    lb.addEventListener('click', (e) => { if (e.target === lb) lb.close(); });
    lb.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') show(i + 1);
      if (e.key === 'ArrowLeft') show(i - 1);
    });
    let sx = null;
    lb.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', (e) => {
      if (sx == null) return;
      const dx = e.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 40) show(i + (dx < 0 ? 1 : -1));
      sx = null;
    });
  }
})();
