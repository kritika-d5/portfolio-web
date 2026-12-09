/* ============================================================
   Kritika Dubey — portfolio interactions
   Everything here is drawn at low resolution and scaled up with
   image-rendering: pixelated, so every effect stays on the grid.
   ============================================================ */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const rand = (a, b) => a + Math.random() * (b - a);

  const C = {
    bg: '#0a0a10', bg2: '#11111a', bg3: '#181826', fg: '#e9e4d6', dim: '#8f8aa0',
    faint: '#4a4760', line: '#262638', pink: '#ff7ab8', lilac: '#b49cff', gold: '#ffcf6b',
    cyan: '#6bd6ff', mint: '#7dffb0', orange: '#ff9f5c',
  };
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

  function rng(seed) {
    return () => {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- sprites from character maps ---------- */
  function drawSprite(canvas, rows, pal) {
    canvas.width = rows[0].length;
    canvas.height = rows.length;
    const x = canvas.getContext('2d');
    rows.forEach((r, y) => [...r].forEach((ch, i) => {
      if (pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(i, y, 1, 1); }
    }));
    return canvas;
  }
  const spriteURL = (rows, pal) => drawSprite(document.createElement('canvas'), rows, pal).toDataURL();

  /* ---------- pixel drawing kit for any 2d context ---------- */
  let checker = null;
  function kit(ctx) {
    const g = {
      ctx,
      rect(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); },
      px(x, y, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); },
      box(x, y, w, h, c) {
        x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
        ctx.fillStyle = c;
        ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1);
        ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h);
      },
      line(x0, y0, x1, y1, c, dash = 0, off = 0) {
        x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
        const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
        const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
        let err = dx + dy, i = 0;
        ctx.fillStyle = c;
        for (;;) {
          if (!dash || ((((i + off) % dash) + dash) % dash) < dash / 2) ctx.fillRect(x0, y0, 1, 1);
          if (x0 === x1 && y0 === y1) break;
          const e2 = 2 * err;
          if (e2 >= dy) { err += dy; x0 += sx; }
          if (e2 <= dx) { err += dx; y0 += sy; }
          i++;
        }
      },
      circ(cx, cy, r, c) {
        ctx.fillStyle = c;
        for (let y = -r; y <= r; y++) {
          const w = Math.floor(Math.sqrt(r * r - y * y + r * .8));
          ctx.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1);
        }
      },
      dither(x, y, w, h) {
        if (!checker) {
          const p = document.createElement('canvas'); p.width = p.height = 2;
          const pc = p.getContext('2d'); pc.fillStyle = 'rgba(6,6,10,.92)';
          pc.fillRect(0, 0, 1, 1); pc.fillRect(1, 1, 1, 1);
          checker = p;
        }
        ctx.fillStyle = ctx.createPattern(checker, 'repeat');
        ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
      },
    };
    return g;
  }

  /* ============================================================
     PLANET — value-noise texture wrapped on a sphere, lit and
     quantized with a 4x4 Bayer matrix into a small palette.
     ============================================================ */
  function hash3(x, y, z) {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function vnoise(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    let xf = x - xi, yf = y - yi, zf = z - zi;
    xf = xf * xf * (3 - 2 * xf); yf = yf * yf * (3 - 2 * yf); zf = zf * zf * (3 - 2 * zf);
    const a = lerp(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), xf);
    const b = lerp(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), xf);
    const c = lerp(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), xf);
    const d = lerp(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), xf);
    return lerp(lerp(a, b, yf), lerp(c, d, yf), zf);
  }
  function fbm(x, y, z) {
    let v = 0, a = .5;
    for (let i = 0; i < 5; i++) { v += a * vnoise(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a *= .5; }
    return v;
  }
  const TW = 192, TH = 96;
  const TEX = (() => {
    const t = new Float32Array(TW * TH);
    let mn = 1e9, mx = -1e9;
    for (let v = 0; v < TH; v++) {
      const lat = (v + .5) / TH * Math.PI - Math.PI / 2;
      for (let u = 0; u < TW; u++) {
        const lon = u / TW * Math.PI * 2;
        const px = Math.cos(lat) * Math.cos(lon), py = Math.sin(lat), pz = Math.cos(lat) * Math.sin(lon);
        const q = fbm(px * 1.6 + 3, py * 1.6, pz * 1.6);
        const n = fbm(px * 2.4 + q * 1.6, py * 2.4 + q * 1.2, pz * 2.4);
        const bands = .5 + .5 * Math.sin(lat * 7 + q * 6);
        const val = n * .72 + bands * .28;
        t[v * TW + u] = val;
        if (val < mn) mn = val; if (val > mx) mx = val;
      }
    }
    for (let i = 0; i < t.length; i++) t[i] = (t[i] - mn) / (mx - mn);
    return t;
  })();
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 - .47);
  const PLANET_PAL = ['#140c24', '#2a1442', '#4d1f63', '#7d2b78', '#b8438f', '#ff7ab8', '#ffb0d4', '#fff0e6'].map(hex);
  const MOON_PAL = ['#141320', '#25243a', '#45435c', '#6f6b88', '#a39fb8', '#e9e4d6'].map(hex);
  const LILAC = hex(C.lilac), DEEP = hex('#6b5aa8');
  const L = (() => { const v = [-.6, -.55, .58]; const m = Math.hypot(...v); return v.map(x => x / m); })();
  const TILT = .38;

  function renderSphere(ctx, S, R, yaw, pal, opts = {}) {
    const img = ctx.createImageData(S, S), d = img.data, c = S / 2;
    const ct = Math.cos(TILT), st = Math.sin(TILT);
    const texScale = opts.texScale || 1, halo = opts.halo !== false;
    const top = pal.length - 1;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const nx = (x + .5 - c) / R, ny = (y + .5 - c) / R;
        const r2 = nx * nx + ny * ny;
        const b = BAYER[(y & 3) * 4 + (x & 3)];
        let col = null;
        if (r2 <= 1) {
          const nz = Math.sqrt(1 - r2);
          const y2 = ny * ct - nz * st, z2 = ny * st + nz * ct;
          const lon = Math.atan2(nx, z2) + yaw;
          const lat = Math.asin(clamp(y2, -1, 1));
          const u = (((lon / (Math.PI * 2) * texScale) % 1 + 1) % 1) * TW | 0;
          const v = clamp(((lat / Math.PI) + .5) * TH | 0, 0, TH - 1);
          const t = TEX[v * TW + u];
          const diff = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
          let val = (.1 + .9 * diff) * (.42 + .78 * t);
          val += Math.pow(1 - nz, 3) * .25 * diff;
          const idx = clamp(Math.round(val * top + b), 0, top);
          col = pal[idx];
          if (halo && r2 > .9 && diff > .15 && b > .15) col = LILAC;
        } else if (halo && r2 < 1.27) {
          const r = Math.sqrt(r2);
          const a = 1 - (r - 1) / .127;
          const lit = Math.max(0, (nx * L[0] + ny * L[1]) / r);
          if (a * .85 + lit * .45 - .6 > b) col = a > .55 ? LILAC : DEEP;
        }
        if (col) {
          const i = (y * S + x) * 4;
          d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  /* ============================================================
     FX overlay: cursor sparkle trail + click bursts
     ============================================================ */
  const FXPX = 3;
  const fx = $('#fx'), fctx = fx.getContext('2d');
  let parts = [], fxRunning = false, fxLast = 0;
  function sizeFx() { fx.width = Math.ceil(innerWidth / FXPX); fx.height = Math.ceil(innerHeight / FXPX); }
  sizeFx();
  addEventListener('resize', sizeFx);
  const SPARK = [C.fg, C.pink, C.lilac, C.gold];
  function spawn(x, y, n, speed, life = .55) {
    if (reduced) return;
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), s = rand(.3, 1) * speed;
      parts.push({ x: x / FXPX, y: y / FXPX, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life, max: life, c: SPARK[(Math.random() * SPARK.length) | 0], big: Math.random() < .25 });
    }
    if (!fxRunning) { fxRunning = true; fxLast = performance.now(); requestAnimationFrame(fxLoop); }
  }
  function fxLoop(now) {
    const dt = Math.min((now - fxLast) / 1000, .05); fxLast = now;
    fctx.clearRect(0, 0, fx.width, fx.height);
    parts = parts.filter(p => (p.life -= dt) > 0);
    for (const p of parts) {
      p.x += p.vx * dt * 60; p.y += p.vy * dt * 60; p.vy += .02 * dt * 60; p.vx *= .96; p.vy *= .96;
      const k = p.life / p.max;
      if (k < .3 && ((now / 60) | 0) % 2) continue; // flicker out
      fctx.fillStyle = k > .6 ? p.c : (k > .3 ? C.lilac : C.faint);
      const x = Math.round(p.x), y = Math.round(p.y);
      fctx.fillRect(x, y, 1, 1);
      if (p.big && k > .5) { fctx.fillRect(x - 1, y, 3, 1); fctx.fillRect(x, y - 1, 1, 3); }
    }
    if (parts.length) requestAnimationFrame(fxLoop); else { fxRunning = false; fctx.clearRect(0, 0, fx.width, fx.height); }
  }

  /* ---------- custom cursor ---------- */
  const ARROW = [
    'K.........', 'KK........', 'KWK.......', 'KWWK......', 'KWWWK.....', 'KWWWWK....', 'KWWWWWK...',
    'KWWWWWWK..', 'KWWWWWWWK.', 'KWWWWKKKKK', 'KWWKWWK...', 'KWK.KWWK..', 'KK..KWWK..', 'K....KWWK.', '.....KKK..',
  ];
  const cursor = $('#cursor'), cursorImg = $('#cursor img'), cursorLabel = $('.cursor-label');
  const arrowPlain = spriteURL(ARROW, { K: C.bg, W: C.fg });
  const arrowHot = spriteURL(ARROW, { K: C.bg, W: C.pink });
  let cursorText = '';
  function setCursorLabel(t) {
    if (t === cursorText) return;
    cursorText = t;
    if (t) cursorLabel.textContent = t;
    cursor.classList.toggle('labeled', !!t);
  }
  if (fine) {
    document.documentElement.classList.add('has-cursor');
    cursorImg.src = arrowPlain;
    let trailAcc = 0, lx = 0, ly = 0;
    addEventListener('pointermove', e => {
      cursor.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      cursor.style.opacity = 1;
      const hot = e.target.closest && e.target.closest('a, button, summary, .slot, [data-hot]');
      cursorImg.src = hot ? arrowHot : arrowPlain;
      const lab = e.target.closest && e.target.closest('[data-cursor]');
      if (!e.target.closest('#hero')) setCursorLabel(lab ? lab.dataset.cursor : '');
      trailAcc += Math.hypot(e.clientX - lx, e.clientY - ly);
      lx = e.clientX; ly = e.clientY;
      if (trailAcc > 26) { trailAcc = 0; spawn(e.clientX, e.clientY, 1, .35, .45); }
    }, { passive: true });
    document.addEventListener('pointerleave', () => { cursor.style.opacity = 0; });
    addEventListener('pointerdown', e => { if (!e.target.closest('#hero')) spawn(e.clientX, e.clientY, 10, 1.4); });
  }

  /* ============================================================
     HERO — pixel starfield, constellations, shockwaves, planet
     ============================================================ */
  const hero = $('#hero');
  const hero_c = $('#hero-canvas');
  const hctx = hero_c.getContext('2d');
  const hg = kit(hctx);
  const HPX = 3;
  const STAR_COLS = ['#26243a', '#3d3a56', '#6e6a86', C.dim, C.fg];
  const heroState = {
    W: 0, H: 0, stars: [], waves: [], shooters: [], mobile: false,
    planet: { x: 0, y: 0, R: 40 }, yaw: 0, extra: 0, moonA: 1.2,
    mx: -999, my: -999, mouseIn: false, dragging: false, dragX: 0, warp: 0,
    nextShooter: 2, visible: true,
  };
  const planetOff = document.createElement('canvas'), pctx = planetOff.getContext('2d');
  const moonOff = document.createElement('canvas'), mctx = moonOff.getContext('2d');

  function heroLayout() {
    const r = hero.getBoundingClientRect(), s = heroState;
    s.W = Math.ceil(r.width / HPX); s.H = Math.ceil(r.height / HPX);
    hero_c.width = s.W; hero_c.height = s.H;
    s.mobile = r.width < 720;
    const p = s.planet;
    if (s.mobile) {
      // sit the planet just above the "hello, world" line, off to the right,
      // sized to the gap so it never slides under the nav on short screens
      const tr = $('.hero-text').getBoundingClientRect();
      const navB = 56 / HPX, textTop = (tr.top - r.top) / HPX;
      const avail = textTop - navB - 8;
      p.R = Math.round(clamp(Math.min(s.W * .3, avail * .42), 14, 80));
      p.y = Math.round(Math.max(textTop - 6 - p.R * 1.15, navB + 2 + p.R * 1.15));
      p.x = Math.round(Math.min(s.W * .7, s.W - p.R * 1.3));
    } else {
      // keep the planet inside the content column, beside the intro text,
      // shrinking it if the space between them is narrow
      // right edge of the actual glyphs (block boxes are wider than the words)
      const ext = el => {
        let right = 0; const g = document.createRange();
        const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        while (w.nextNode()) { if (!w.currentNode.data.trim()) continue; g.selectNodeContents(w.currentNode); right = Math.max(right, g.getBoundingClientRect().right); }
        return right;
      };
      const textR = (Math.max(...['.kicker', '.hero h1', '.lede', '.hero-links'].map(q => $(q)).filter(Boolean).map(ext)) - r.left) / HPX;
      const colR = (r.width - parseFloat(getComputedStyle(hero).paddingRight)) / HPX;
      const gap = colR - textR;
      p.R = Math.round(clamp(Math.min(s.W * .16, s.H * .3, gap / 2.2), 24, 110));
      p.x = Math.round(Math.max(textR + p.R * 1.25, colR - p.R * 1.05)); p.y = Math.round(s.H * .5);
    }
    const S = Math.ceil(p.R * 2.3) + 2;
    planetOff.width = planetOff.height = S;
    const mr = Math.max(3, Math.round(p.R * .14));
    moonOff.width = moonOff.height = mr * 2 + 2;
    s.moonR = mr;
    const n = Math.round(s.W * s.H / 240);
    const R = rng(42);
    s.stars = Array.from({ length: n }, () => {
      const x = R() * s.W, y = R() * s.H, b = Math.pow(R(), 1.8);
      return { hx: x, hy: y, x, y, vx: 0, vy: 0, b, ph: R() * 6.28, sp: .8 + R() * 2.4, tint: R() < .12 ? (R() < .5 ? C.pink : C.lilac) : null };
    });
  }

  function heroToLocal(e) {
    const r = hero.getBoundingClientRect();
    return [(e.clientX - r.left) / HPX, (e.clientY - r.top) / HPX];
  }
  const onPlanet = (x, y) => Math.hypot(x - heroState.planet.x, y - heroState.planet.y) < heroState.planet.R * 1.08;

  hero.addEventListener('pointermove', e => {
    const s = heroState;
    [s.mx, s.my] = heroToLocal(e);
    s.mouseIn = true;
    if (s.dragging) {
      const dx = (e.clientX - s.dragX) / HPX;
      s.dragX = e.clientX;
      const dyaw = -dx / s.planet.R;
      s.yaw += dyaw;
      s.extra = lerp(s.extra, dyaw * 60, .5);
    }
    if (fine) setCursorLabel(s.dragging ? 'spin!' : (onPlanet(s.mx, s.my) ? 'drag me' : ''));
  });
  hero.addEventListener('pointerleave', () => { heroState.mouseIn = false; if (fine) setCursorLabel(''); });
  hero.addEventListener('pointerdown', e => {
    if (e.target.closest('a')) return;
    const s = heroState;
    const [x, y] = heroToLocal(e);
    if (onPlanet(x, y)) {
      s.dragging = true; s.dragX = e.clientX;
      hero.setPointerCapture(e.pointerId);
      return;
    }
    shockwave(x, y);
  });
  const endDrag = () => { heroState.dragging = false; };
  hero.addEventListener('pointerup', endDrag);
  hero.addEventListener('pointercancel', endDrag);

  function shockwave(x, y) {
    const s = heroState;
    s.waves.push({ x, y, r: 0 });
    for (const st of s.stars) {
      const dx = st.x - x, dy = st.y - y, d = Math.hypot(dx, dy) || 1;
      if (d < 150) { const f = (1 - d / 150) * 7; st.vx += dx / d * f; st.vy += dy / d * f; }
    }
    if (reduced) heroDraw(0, 0);
  }

  function heroUpdate(dt, now) {
    const s = heroState, k = dt * 60;
    const G = s.mobile ? 30 : 48;
    const damp = Math.pow(.86, k);
    for (const st of s.stars) {
      let ax = (st.hx - st.x) * .03, ay = (st.hy - st.y) * .03;
      if (s.mouseIn && !s.dragging) {
        const dx = s.mx - st.x, dy = s.my - st.y, d2 = dx * dx + dy * dy;
        if (d2 < G * G && d2 > 1) { const d = Math.sqrt(d2), f = (1 - d / G) * .5; ax += dx / d * f; ay += dy / d * f; }
      }
      st.vx = (st.vx + ax * k) * damp; st.vy = (st.vy + ay * k) * damp;
      st.x += st.vx * k; st.y += st.vy * k;
    }
    s.waves = s.waves.filter(w => (w.r += 3.2 * k) < 170);
    // shooting stars
    s.nextShooter -= dt;
    if (s.nextShooter <= 0) {
      s.nextShooter = rand(2.5, 6);
      s.shooters.push({ x: rand(s.W * .25, s.W * 1.05), y: rand(-4, s.H * .35), vx: -rand(1.6, 2.6), vy: rand(.7, 1.2), life: 70 });
    }
    s.shooters = s.shooters.filter(sh => { sh.x += sh.vx * k; sh.y += sh.vy * k; return (sh.life -= k) > 0; });
    // planet spin: steady drift + whatever the drag flung into it
    if (!s.dragging) { s.yaw += (.14 + s.extra) * dt; s.extra *= Math.pow(.97, k); }
    if (s.warp > 0) { s.warp = Math.max(0, s.warp - dt); s.yaw += 3 * dt * Math.min(1, s.warp); }
    s.moonA += .32 * dt;
  }

  function heroDraw(t) {
    const s = heroState, { W, H } = s;
    hctx.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2, w = Math.min(1, s.warp);

    // stars
    for (const st of s.stars) {
      const tw = reduced ? 1 : .62 + .38 * Math.sin(t * st.sp + st.ph);
      const lvl = st.b * tw;
      const ci = clamp(Math.floor(lvl * STAR_COLS.length), 0, STAR_COLS.length - 1);
      const col = st.tint && lvl > .45 ? st.tint : STAR_COLS[ci];
      const x = Math.round(st.x), y = Math.round(st.y);
      if (w > 0) {
        const len = w * .22;
        hg.line(x, y, x + (x - cx) * len, y + (y - cy) * len, col);
        continue;
      }
      hctx.fillStyle = col;
      hctx.fillRect(x, y, 1, 1);
      if (st.b > .9 && tw > .85) { hctx.fillRect(x - 1, y, 3, 1); hctx.fillRect(x, y - 1, 1, 3); }
    }

    // constellation lines around the cursor
    if (s.mouseIn && !s.dragging && w === 0) {
      const G = s.mobile ? 30 : 48;
      const near = s.stars
        .map(st => ({ st, d: Math.hypot(st.x - s.mx, st.y - s.my) }))
        .filter(o => o.d < G && o.st.b > .25)
        .sort((a, b) => a.d - b.d).slice(0, 7).map(o => o.st);
      if (near.length > 1) {
        const chain = [near.shift()];
        while (near.length) {
          const last = chain[chain.length - 1];
          let bi = 0, bd = 1e9;
          near.forEach((n, i) => { const d = Math.hypot(n.x - last.x, n.y - last.y); if (d < bd) { bd = d; bi = i; } });
          chain.push(near.splice(bi, 1)[0]);
        }
        for (let i = 1; i < chain.length; i++) hg.line(chain[i - 1].x, chain[i - 1].y, chain[i].x, chain[i].y, '#7a66c4', 2);
        for (const st of chain) { hctx.fillStyle = C.fg; hctx.fillRect(Math.round(st.x) - 1, Math.round(st.y), 3, 1); hctx.fillRect(Math.round(st.x), Math.round(st.y) - 1, 1, 3); }
      }
    }

    // shockwave rings
    for (const wv of s.waves) {
      const steps = Math.max(12, Math.ceil(wv.r * 6.28 / 2));
      const skip = 1 + Math.floor(wv.r / 45);
      hctx.fillStyle = wv.r < 70 ? C.pink : (wv.r < 120 ? C.lilac : C.faint);
      for (let i = 0; i < steps; i += skip) {
        const a = i / steps * Math.PI * 2;
        hctx.fillRect(Math.round(wv.x + Math.cos(a) * wv.r), Math.round(wv.y + Math.sin(a) * wv.r), 1, 1);
      }
    }

    // shooting stars
    const TRAIL = [C.fg, C.fg, C.pink, C.pink, C.lilac, C.lilac, '#6b5aa8', '#6b5aa8', C.faint, C.faint, '#2c2a40', '#2c2a40'];
    for (const sh of s.shooters) {
      const m = Math.hypot(sh.vx, sh.vy);
      TRAIL.forEach((col, i) => {
        hctx.fillStyle = col;
        hctx.fillRect(Math.round(sh.x - sh.vx / m * i * 1.6), Math.round(sh.y - sh.vy / m * i * 1.6), 1, 1);
      });
    }

    // planet + moon (moon passes behind and in front)
    const p = s.planet;
    const ma = s.moonA;
    const mx = p.x + Math.cos(ma) * p.R * 1.7;
    const my = p.y + Math.sin(ma) * p.R * .34 - Math.cos(ma) * p.R * .22;
    const moonBehind = Math.sin(ma) < 0;
    const drawMoon = () => {
      renderSphere(mctx, moonOff.width, s.moonR, ma * 2, MOON_PAL, { halo: false, texScale: 2 });
      hctx.drawImage(moonOff, Math.round(mx - moonOff.width / 2), Math.round(my - moonOff.height / 2));
    };
    if (moonBehind) drawMoon();
    renderSphere(pctx, planetOff.width, p.R, s.yaw, PLANET_PAL);
    hctx.drawImage(planetOff, Math.round(p.x - planetOff.width / 2), Math.round(p.y - planetOff.height / 2));
    if (!moonBehind) drawMoon();
  }

  let heroLast = performance.now();
  function heroLoop(now) {
    requestAnimationFrame(heroLoop);
    const dt = Math.min((now - heroLast) / 1000, .05);
    heroLast = now;
    if (!heroState.visible) return;
    heroUpdate(dt, now);
    heroDraw(now / 1000);
  }
  heroLayout();
  heroDraw(0);
  // the intro's height changes once web fonts arrive; re-fit the planet
  if (document.fonts) document.fonts.ready.then(() => { heroLayout(); heroDraw(performance.now() / 1000); });
  addEventListener('resize', () => { heroLayout(); heroDraw(performance.now() / 1000); });
  new IntersectionObserver(([e]) => { heroState.visible = e.isIntersecting; }).observe(hero);
  if (!reduced) requestAnimationFrame(heroLoop);

  /* tiny spinning planet in the nav logo */
  const logo = $('.logo-planet');
  if (logo) {
    const lctx = logo.getContext('2d');
    let ly = 0;
    const drawLogo = () => { renderSphere(lctx, 12, 5.2, ly, PLANET_PAL, { halo: false }); ly += .25; };
    drawLogo();
    if (!reduced) setInterval(drawLogo, 160);
  }

  /* ============================================================
     BOOT SCREEN — progress bar, then the screen dissolves into
     random pixel cells. Plays once per browser session.
     ============================================================ */
  const boot = $('#boot');
  const root = document.documentElement;
  // the inline script in <head> decides whether to show the boot screen
  // (first visit this session, motion allowed), so it is up from first paint
  if (!root.classList.contains('boot-on')) {
    boot.classList.add('gone');
  } else {
    const bc = $('.boot-dissolve', boot), bx = bc.getContext('2d');
    const CELL = 24;
    const cols = Math.ceil(innerWidth / CELL), rows = Math.ceil(innerHeight / CELL);
    bc.width = cols; bc.height = rows;
    bx.fillStyle = C.bg; bx.fillRect(0, 0, cols, rows);
    const bar = $('#boot-bar'), pct = $('#boot-pct'), sub = $('#boot-sub');
    const msgs = ['loading stars…', 'spinning up the planet…', 'placing pixels…', 'ready.'];
    const t0 = performance.now(), DUR = 480;
    let dissolving = false;
    const tick = now => {
      if (dissolving) return;
      const k = clamp((now - t0) / DUR, 0, 1); // rAF time can precede t0
      const filled = Math.round(k * 16);
      bar.textContent = '[' + '█'.repeat(filled) + '░'.repeat(16 - filled) + ']';
      pct.textContent = Math.round(k * 100) + '%';
      sub.textContent = msgs[Math.min(msgs.length - 1, Math.floor(k * msgs.length))];
      if (k < 1) requestAnimationFrame(tick); else setTimeout(dissolve, 60);
    };
    requestAnimationFrame(tick);
    const finish = () => {
      boot.classList.add('gone');
      root.classList.remove('boot-on');
      try { sessionStorage.setItem('kd-booted', '1'); } catch (e) { /* ignore */ }
    };
    const dissolve = () => {
      if (dissolving) return;
      dissolving = true;
      boot.classList.add('done');
      const cells = [];
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) cells.push([x, y]);
      for (let i = cells.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [cells[i], cells[j]] = [cells[j], cells[i]]; }
      const d0 = performance.now(), DD = 360;
      let done = 0;
      const step = now => {
        const k = clamp((now - d0) / DD, 0, 1);
        const target = Math.floor(ease(k) * cells.length);
        for (; done < target; done++) bx.clearRect(cells[done][0], cells[done][1], 1, 1);
        if (k < 1) requestAnimationFrame(step); else finish();
      };
      requestAnimationFrame(step);
    };
    // impatient? any tap or key skips straight to the reveal
    addEventListener('pointerdown', dissolve, { once: true });
    addEventListener('keydown', dissolve, { once: true });
  }

  /* ---------- Mumbai clock ---------- */
  const clock = $('#clock');
  const fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' });
  const tickClock = () => { clock.textContent = fmt.format(new Date()); };
  tickClock(); setInterval(tickClock, 15000);

  /* ============================================================
     EXPERIENCE — rocket flies down the mission log with scroll
     ============================================================ */
  const ROCKET = [
    '....K....', '...KWK...', '..KWWWK..', '..KWBWK..', '..KWBWK..', '..KWWWK..',
    '.KPWWWPK.', 'KPPWWWPPK', 'KPKWWWKPK', 'K..KKK..K',
  ];
  const rocketPal = { K: '#1a1a28', W: C.fg, B: C.lilac, P: C.pink, O: C.orange, Y: '#fff0a0' };
  const rocketFrames = [
    spriteURL([...ROCKET, '...OYO...', '....O....'], rocketPal),
    spriteURL([...ROCKET, '...YOY...', '...O.O...'], rocketPal),
  ];
  const track = $('.flight-track'), trail = $('.flight-trail'), rocket = $('.rocket');
  rocket.src = rocketFrames[0];
  if (!reduced) { let f = 0; setInterval(() => { rocket.src = rocketFrames[(f = 1 - f)]; }, 140); }
  let lastP = -1;
  function updateFlight() {
    const r = track.getBoundingClientRect();
    const p = clamp(innerHeight * .55 - r.top, 0, r.height);
    rocket.style.top = p + 'px';
    trail.style.height = p + 'px';
    if (lastP >= 0 && Math.abs(p - lastP) > .5) rocket.classList.toggle('up', p < lastP);
    lastP = p;
    $$('.tab-panel:not([hidden]) .job').forEach(job => {
      const node = $('.job-node', job).getBoundingClientRect();
      job.classList.toggle('lit', p >= node.top + node.height / 2 - r.top - 2);
    });
  }
  addEventListener('scroll', updateFlight, { passive: true });
  addEventListener('resize', updateFlight);
  updateFlight();

  $$('#work .tab').forEach(tab => tab.addEventListener('click', () => {
    $$('#work .tab').forEach(t => { t.classList.toggle('active', t === tab); t.setAttribute('aria-selected', t === tab); });
    $$('#work .tab-panel').forEach(p => { p.hidden = p.id !== tab.dataset.panel; });
    $$('#' + tab.dataset.panel + ' .job').forEach(j => j.classList.add('visible'));
    updateFlight();
  }));

  /* ============================================================
     PROJECT SCREENS — one animated pixel scene per project.
     Legal + GradGuide show a little critter, drawn 32x32 and
     scaled up on the grid; the rest are wide scenes.
     ============================================================ */
  const T = 32;
  const P = {
    o: '#1a1426', cream: '#fff4e6', pink: '#ff9ccc', hot: '#ff6fb0', peach: '#ffc59e', lilac: '#c7b3ff',
    violet: '#9b7fe6', mint: '#a8f0c6', sky: '#9fd8ff', butter: '#ffe08a', grey: '#c9bfd9',
    white: '#ffffff', navy: '#2b2540', navy2: '#3e3560',
  };
  function face(g, x, y, t, seed = 0) {
    if (((t + seed) % 3.4) < .14) { g.px(x - 2, y + 1, P.o); g.px(x + 2, y + 1, P.o); }
    else { g.rect(x - 2, y, 1, 2, P.o); g.rect(x + 2, y, 1, 2, P.o); }
    g.rect(x - 4, y + 2, 2, 1, P.pink); g.rect(x + 3, y + 2, 2, 1, P.pink);
    g.px(x - 1, y + 2, P.o); g.px(x + 1, y + 2, P.o); g.px(x, y + 3, P.o);
  }
  const blob = (g, x, y, r, c) => { g.circ(x, y, r + 1, P.o); g.circ(x, y, r, c); g.px(x - r + 2, y - r + 2, P.white); };
  function sparkle(g, x, y, c, s) {
    if (s <= 0) return;
    g.px(x, y, c);
    if (s > .45) { g.px(x - 1, y, c); g.px(x + 1, y, c); g.px(x, y - 1, c); g.px(x, y + 1, c); }
  }
  function twinkles(g, t, spots, c) {
    const i = Math.floor(t * .8) % spots.length, k = (t * .8) % 1;
    sparkle(g, spots[i][0], spots[i][1], c, Math.sin(k * Math.PI));
  }
  const HEART = ['.X.X.', 'XXXXX', '.XXX.', '..X..'];
  const stamp = (g, rows, x, y, pal) => rows.forEach((r, j) => [...r].forEach((ch, i) => { if (pal[ch]) g.px(x + i, y + j, pal[ch]); }));

  const CRITTERS = {
    // a happy case file being inspected by a bobbing magnifying glass
    legal: { bg: '#2a2140', draw(g, t) {
      const b = Math.round(Math.sin(t * 2.4) * .6);
      const x0 = 7, y0 = 8 + b, w = 15, h = 19;
      g.rect(x0 + 1, 29, w - 1, 1, '#211a33');
      g.rect(x0 - 1, y0 - 1, w + 2, h + 2, P.o); g.rect(x0, y0, w, h, P.cream);
      for (let i = 0; i < 4; i++) g.rect(x0 + w - 3 + i, y0 - 1 + i, 4 - i, 1, this.bg);
      for (let i = 0; i < 4; i++) { g.px(x0 + w - 4 + i, y0 - 1 + i, P.o); if (i) g.rect(x0 + w - 4, y0 - 1 + i, i, 1, P.lilac); }
      g.rect(x0 + w - 4, y0 + 3, 4, 1, P.o);
      g.rect(x0 + 2, y0 + 3, 6, 1, P.grey); g.rect(x0 + 2, y0 + 5, 9, 1, P.grey);
      face(g, x0 + 7, y0 + 9, t);
      g.rect(x0 + 3, y0 + 15, 9, 1, P.grey);
      const a = t * 1.7, mx = 23 + Math.round(Math.cos(a) * 3), my = 10 + Math.round(Math.sin(a) * 2);
      for (let i = 0; i < 4; i++) g.rect(mx + 2 + i, my + 2 + i, 2, 2, P.o);
      for (let i = 1; i < 4; i++) g.px(mx + 2 + i, my + 2 + i, P.peach);
      g.circ(mx, my, 4, P.o); g.circ(mx, my, 3, P.sky); g.px(mx - 1, my - 2, P.white); g.px(mx - 2, my - 1, P.white);
      twinkles(g, t, [[4, 5], [28, 24], [3, 20]], P.butter);
    } },
    // a graduate blob, tassel swinging, recommendations floating up
    gradguide: { bg: '#2e2232', draw(g, t) {
      for (let k = 0; k < 3; k++) {
        const p = (t * .35 + k / 3) % 1;
        if (p > .85) continue;
        stamp(g, HEART, 25 + Math.round(Math.sin(p * 6 + k) * 1.5), Math.round(27 - p * 24), { X: k % 2 ? P.butter : P.pink });
      }
      const b = Math.round(Math.sin(t * 2.2) * .6);
      g.rect(7, 29, 13, 1, '#24192a');
      blob(g, 13, 21 + b, 7, P.peach); face(g, 13, 21 + b, t);
      g.rect(8, 10 + b, 11, 1, P.o); g.rect(5, 11 + b, 17, 2, P.o); g.rect(6, 11 + b, 15, 1, P.navy2); g.rect(8, 13 + b, 11, 1, P.o);
      g.rect(9, 14 + b, 9, 2, P.navy); g.px(8, 14 + b, P.o); g.px(18, 14 + b, P.o);
      g.px(13, 11 + b, P.butter);
      const sw = Math.round(Math.sin(t * 3) * 1.3);
      g.line(13, 11 + b, 20, 11 + b, P.butter);
      g.line(20, 11 + b, 20 + sw, 16 + b, P.butter);
      g.rect(19 + sw, 16 + b, 3, 2, P.butter);
    } },
  };
  // draw a critter into its own 32x32 buffer, then blit it scaled onto a screen
  function critterScene(name) {
    const def = CRITTERS[name];
    const buf = document.createElement('canvas'); buf.width = buf.height = T;
    const bg = kit(buf.getContext('2d'));
    const R = rng(name.length * 97);
    const dots = Array.from({ length: 40 }, () => [R(), R(), R() * 6.28]);
    return (g, W, H, t) => {
      g.rect(0, 0, W, H, def.bg);
      dots.forEach(([x, y, ph]) => { if (Math.sin(t * 1.4 + ph) > .2) g.px(x * W, y * H, '#4a3e66'); });
      bg.rect(0, 0, T, T, def.bg);
      def.draw.call(def, bg, t);
      const sc = Math.max(1, Math.floor(H * .7 / T));
      const ctx = g.ctx;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(buf, Math.round((W - T * sc) / 2), Math.round((H - T * sc) / 2), T * sc, T * sc);
    };
  }

  const SCENES = {
    legal: critterScene('legal'),
    gradguide: critterScene('gradguide'),

    archipelago(g, W, H, t) {
      g.rect(0, 0, W, H, '#0b0c1c');
      for (let row = 4; row < H; row += 7) {
        for (let i = 0; i < W + 20; i += 19) {
          const x = ((i + Math.floor(t * 5) + row * 3) % (W + 20)) - 10;
          g.rect(x, row, 4, 1, '#1d1f3c');
        }
      }
      const I = [[.17, .3, .15], [.45, .22, .12], [.77, .3, .16], [.28, .73, .13], [.6, .7, .17], [.88, .76, .1]];
      const E = [[0, 1], [1, 2], [0, 3], [1, 4], [3, 4], [2, 4], [4, 5], [2, 5]];
      const isl = I.map(([x, y, r]) => [Math.round(x * W), Math.round(y * H), Math.max(4, Math.round(r * H))]);
      E.forEach(([a, b]) => g.line(isl[a][0], isl[a][1], isl[b][0], isl[b][1], '#5a567a', 3, -Math.floor(t * 6)));
      isl.forEach(([x, y, r], i) => {
        g.circ(x, y, r + 2, '#16244a');
        g.circ(x, y, r, '#e8d3a0');
        g.circ(x, y, r - 2, '#58a06e');
        if (r > 6) g.circ(x, y - 1, r - 4, '#3b7a55');
        g.rect(x - 1, y - 3, 3, 3, i % 2 ? C.lilac : C.pink);
        g.px(x, y - 4, C.fg);
      });
      E.forEach(([a, b], i) => {
        const p = (t * .38 + i * .27) % 1;
        if (p < .14 || p > .86) return;
        g.rect(lerp(isl[a][0], isl[b][0], p) - 1, lerp(isl[a][1], isl[b][1], p) - 1, 2, 2, i % 2 ? C.pink : C.gold);
      });
    },

    collab(g, W, H, t) {
      g.rect(0, 0, W, H, '#0c0c14');
      g.rect(0, 0, W, 7, '#181826');
      g.rect(2, 1, 22, 6, '#0c0c14'); g.rect(5, 3, 12, 1, C.dim); g.rect(26, 3, 12, 1, C.faint);
      g.rect(0, 7, 10, H - 7, '#101019');
      const R = rng(11);
      const nLines = Math.floor((H - 12) / 6);
      const COLS = [C.lilac, C.pink, '#cfc9b8', C.gold, C.cyan, '#cfc9b8'];
      const lines = Array.from({ length: nLines }, (_, i) => {
        const indent = [0, 5, 5, 10, 10, 5, 0, 5, 10, 5][i % 10];
        const toks = []; let len = 0;
        const n = 1 + Math.floor(R() * 4);
        for (let k = 0; k < n; k++) { const w = 3 + Math.floor(R() * 10); toks.push([len, w, COLS[Math.floor(R() * COLS.length)]]); len += w + 2; }
        return { indent, toks, len: Math.min(len, W - 24 - indent) };
      });
      const cursors = [{ c: C.pink, set: lines.filter((_, i) => i % 2 === 0) }, { c: C.lilac, set: lines.filter((_, i) => i % 2 === 1) }];
      const shown = new Map();
      const marks = [];
      cursors.forEach((cu, ci) => {
        const total = cu.set.reduce((s, l) => s + l.len, 0) + 40;
        let pos = (t * 22 + ci * 37) % total;
        for (const l of cu.set) {
          if (pos >= l.len) { shown.set(l, l.len); pos -= l.len; continue; }
          shown.set(l, pos); marks.push([l, pos, cu.c]); break;
        }
      });
      lines.forEach((l, i) => {
        const y = 10 + i * 6;
        const vis = shown.get(l);
        if (vis === undefined) return;
        g.rect(3, y, i % 3 ? 3 : 4, 2, C.faint);
        const x0 = 14 + l.indent;
        l.toks.forEach(([o, w, c]) => { const ww = clamp(vis - o, 0, w); if (ww > 0) g.rect(x0 + o, y, ww, 2, c); });
      });
      marks.forEach(([l, pos, c]) => {
        const i = lines.indexOf(l), y = 10 + i * 6, x = 14 + l.indent + pos;
        g.rect(x + 1, y - 2, 1, 6, c);
        g.rect(x + 1, y - 6, 7, 4, c); g.rect(x + 3, y - 5, 3, 1, '#0c0c14');
      });
    },

    prism(g, W, H, t) {
      g.rect(0, 0, W, H, '#09090f');
      const cx = W * .5, cy = H * .56, s = H * .34;
      const top = [cx, cy - s], bl = [cx - s * .95, cy + s * .62], br = [cx + s * .95, cy + s * .62];
      const ep = [lerp(top[0], bl[0], .55), lerp(top[1], bl[1], .55)];
      const xp = [lerp(top[0], br[0], .5), lerp(top[1], br[1], .5)];
      const off = -Math.floor(t * 12);
      [.18, .5, .82].forEach((fy, i) => {
        const y = H * fy;
        g.line(8, y, ep[0], ep[1], '#cfc9b8', 4, off + i);
        g.rect(1, y - 3, 6, 6, C.fg); g.rect(2, y - 1, 4, 1, C.bg); g.rect(2, y + 1, 3, 1, C.bg);
      });
      for (let y = Math.ceil(top[1]); y <= bl[1]; y++) {
        const k = (y - top[1]) / (bl[1] - top[1]);
        const x0 = lerp(top[0], bl[0], k), x1 = lerp(top[0], br[0], k);
        g.rect(x0, y, x1 - x0, 1, (y & 1) ? '#16152a' : '#1b1a33');
      }
      g.line(ep[0], ep[1], xp[0], xp[1], '#5a567a');
      g.line(top[0], top[1], bl[0], bl[1], C.fg); g.line(top[0], top[1], br[0], br[1], C.fg); g.line(bl[0], bl[1], br[0], br[1], C.fg);
      const RAYS = [C.pink, C.gold, C.lilac, C.cyan, C.mint];
      RAYS.forEach((c, i) => {
        const yy = xp[1] + (i - 2) * H * .17 + Math.sin(t * 1.6 + i) * 2;
        g.line(xp[0], xp[1], W - 9, yy, c, 4, off);
        const bar = 3 + Math.round((Math.sin(t * .9 + i * 1.3) * .5 + .5) * 5);
        g.rect(W - 7, yy - 1, bar, 3, c);
      });
    },

    waypoint(g, W, H, t) {
      g.rect(0, 0, W, H, '#0a0a12');
      const fx0 = 6, fy0 = 5, fw = W - 12, fh = H - 10;
      g.rect(fx0, fy0, fw, fh, '#141420'); g.box(fx0, fy0, fw, fh, C.faint);
      g.rect(fx0 + 1, fy0 + 1, fw - 2, 7, '#1f1f30');
      g.px(fx0 + 3, fy0 + 4, C.pink); g.px(fx0 + 5, fy0 + 4, C.gold); g.px(fx0 + 7, fy0 + 4, C.mint);
      g.rect(fx0 + 12, fy0 + 3, fw * .5, 3, '#0c0c14');
      const ax = fx0 + 4, ay = fy0 + 11, aw = fw - 8, ah = fh - 15;
      const B = [[0, 0, 1, .13], [0, .2, .22, .8], [.28, .2, .33, .36], [.67, .2, .33, .36], [.28, .64, .5, .14], [.82, .64, .18, .14], [.28, .86, .34, .14]];
      const rects = B.map(([x, y, w, h]) => [ax + x * aw, ay + y * ah, Math.max(3, w * aw), Math.max(3, h * ah)]);
      rects.forEach(([x, y, w, h], i) => {
        g.rect(x, y, w, h, '#232336');
        if (i === 2 || i === 3) for (let r = 0; r < 3; r++) g.rect(x + 2, y + 3 + r * 3, w * (.7 - r * .15), 1, C.faint);
        if (i === 5) g.rect(x + 2, y + h / 2 - .5, w - 4, 1, C.dim);
      });
      const order = [1, 4, 5, 3];
      const STEP = 1.5;
      const si = Math.floor(t / STEP) % order.length, local = (t % STEP) / STEP;
      const cur = rects[order[si]], prev = rects[order[(si + order.length - 1) % order.length]];
      const [tx, ty, tw2, th] = cur.map(Math.round);
      g.dither(ax, ay, aw, ty - ay);
      g.dither(ax, ty + th, aw, ay + ah - ty - th);
      g.dither(ax, ty, tx - ax, th);
      g.dither(tx + tw2, ty, ax + aw - tx - tw2, th);
      if (Math.floor(t * 4) % 2 || local > .5) g.box(tx - 1, ty - 1, tw2 + 2, th + 2, C.pink);
      g.rect(tx + tw2 - 7, ty - 5, 8, 5, C.pink);
      for (let k = 0; k <= si; k++) g.px(tx + tw2 - 6 + k * 2, ty - 3, C.bg);
      const e = ease(Math.min(1, local * 2.2));
      const cx = lerp(prev[0] + prev[2] / 2, cur[0] + cur[2] / 2, e), cy = lerp(prev[1] + prev[3] / 2, cur[1] + cur[3] / 2, e);
      const A = ['K....', 'KK...', 'KWK..', 'KWWK.', 'KWWWK', 'KWKK.', 'KK...'];
      A.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') g.px(cx + x, cy + y, ch === 'K' ? C.bg : C.fg); }));
    },
  };

  const SPX = 3, CRITTER_PX = 4; // critter screens use chunkier pixels so the art stays small
  const screens = $$('.screen canvas[data-scene]').map(cv => ({ cv, g: kit(cv.getContext('2d')), fn: SCENES[cv.dataset.scene], t: rand(0, 4), speed: 1, vis: false }));
  const sizeScreen = s => {
    const r = s.cv.getBoundingClientRect();
    const px = CRITTERS[s.cv.dataset.scene] ? CRITTER_PX : SPX;
    s.cv.width = Math.max(40, Math.round(r.width / px));
    s.cv.height = Math.max(30, Math.round(r.height / px));
    s.fn(s.g, s.cv.width, s.cv.height, s.t);
  };
  screens.forEach(s => {
    const card = s.cv.closest('.project');
    s.cv.parentElement.dataset.cursor = '×2 speed';
    card.addEventListener('mouseenter', () => { s.speed = 2.4; });
    card.addEventListener('mouseleave', () => { s.speed = 1; });
    new ResizeObserver(() => sizeScreen(s)).observe(s.cv);
  });
  const screenIO = new IntersectionObserver(es => es.forEach(e => {
    const s = screens.find(x => x.cv === e.target);
    if (s) s.vis = e.isIntersecting;
  }), { rootMargin: '80px' });
  screens.forEach(s => screenIO.observe(s.cv));
  if (!reduced) {
    let last = performance.now();
    const loop = now => {
      requestAnimationFrame(loop);
      const dt = Math.min((now - last) / 1000, .05); last = now;
      for (const s of screens) {
        if (!s.vis) continue;
        s.t += dt * s.speed;
        s.fn(s.g, s.cv.width, s.cv.height, s.t);
      }
    };
    requestAnimationFrame(loop);
  }

  // live-preview popups load their iframe on first hover
  $$('.live-wrap').forEach(w => w.addEventListener('mouseenter', () => {
    const f = $('iframe', w);
    if (f && !f.src) f.src = f.dataset.src;
  }, { once: true }));

  /* ============================================================
     TOOLS — RPG inventory with pixelated logos
     ============================================================ */
  const CATS = { lang: 'language', web: 'web & backend', ml: 'data & ml', db: 'database', infra: 'infra & tooling' };
  const TOOLS = [
    { n: 'Python', i: 'python', c: 'lang', u: ['Archipelago', 'NewsPrism', 'GradGuide', 'DocAnalyser', 'Migration Reconciler', 'Credit Default Prediction', 'Deep learning research @ KJSCE'] },
    { n: 'Java', i: 'openjdk/e9e4d6', c: 'lang' },
    { n: 'C', i: 'c', c: 'lang' },
    { n: 'JavaScript', i: 'javascript', c: 'lang', u: ['Waypoint Extension', 'GlitchGuard', 'TSP Visualizer'] },
    { n: 'TypeScript', i: 'typescript', c: 'lang', u: ['Legal Research platform', 'Collab Editor'] },
    { n: 'React', i: 'react', c: 'web', u: ['Legal Research platform', 'Archipelago', 'Deep learning research @ KJSCE'] },
    { n: 'Node.js', i: 'nodedotjs', c: 'web', u: ['Observability platform @ Brained', 'Legal Research platform (Express)', 'GlitchGuard', 'Timetable analytics @ KJSCE'] },
    { n: 'FastAPI', i: 'fastapi', c: 'web', u: ['Archipelago', 'NewsPrism', 'FIR assistant', 'Timetable analytics @ KJSCE'] },
    { n: 'Spring Boot', i: 'springboot', c: 'web' },
    { n: 'Socket.io', i: 'socketdotio/e9e4d6', c: 'web', u: ['Collab Editor'] },
    { n: 'PyTorch', i: 'pytorch', c: 'ml', u: ['Deep learning research @ KJSCE'] },
    { n: 'scikit-learn', i: 'scikitlearn', c: 'ml', u: ['Credit Default Prediction'] },
    { n: 'NumPy', i: 'numpy', c: 'ml' },
    { n: 'Pandas', i: 'pandas/e9e4d6', c: 'ml' },
    { n: 'MongoDB', i: 'mongodb', c: 'db', u: ['Legal Research platform', 'Archipelago', 'GlitchGuard'] },
    { n: 'PostgreSQL', i: 'postgresql', c: 'db', u: ['Collab Editor', 'Migration Reconciler'] },
    { n: 'Redis', i: 'redis', c: 'db', u: ['Collab Editor'] },
    { n: 'Oracle DB', i: 'oracle/c74634', c: 'db', u: ['Timetable analytics @ KJSCE'] },
    { n: 'Docker', i: 'docker', c: 'infra' },
    { n: 'Prometheus', i: 'prometheus', c: 'infra', u: ['Observability platform @ Brained'] },
    { n: 'Grafana Loki', i: 'grafana', c: 'infra', u: ['Observability platform @ Brained'] },
    { n: 'Git', i: 'git', c: 'infra', u: ['every project on this page'] },
    { n: 'GitHub', i: 'github/e9e4d6', c: 'infra', u: ['GSSoC open source', 'every project on this page'] },
  ];

  const ICON = 16;
  // brands the icon CDN no longer carries get a hand-drawn sprite
  const ICON_SPRITES = {
    oracle: ['................', '................', '................', '................', '...RRRRRRRRRR...', '..RRRRRRRRRRRR..', '.RRR........RRR.', '.RR..........RR.', '.RRR........RRR.', '..RRRRRRRRRRRR..', '...RRRRRRRRRR...'],
  };
  async function pixelIcon(slug, cv) {
    cv.width = cv.height = ICON;
    const x = cv.getContext('2d');
    const own = ICON_SPRITES[slug.split('/')[0]];
    if (own) { drawSprite(cv, [...own, ...Array(ICON - own.length).fill('.'.repeat(ICON))], { R: '#e3483a' }); return true; }
    try {
      const res = await fetch(`https://cdn.simpleicons.org/${slug}`);
      if (!res.ok) throw new Error(res.status);
      let svg = await res.text();
      svg = svg.replace('<svg', '<svg width="96" height="96"');
      const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      const img = new Image();
      await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
      x.drawImage(img, 1, 1, ICON - 2, ICON - 2);
      URL.revokeObjectURL(url);
      // hard alpha threshold: no soft edges, pure pixels
      const d = x.getImageData(0, 0, ICON, ICON);
      for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 90 ? 255 : 0;
      x.putImageData(d, 0, 0);
      return true;
    } catch (e) {
      return false;
    }
  }

  const inv = $('#inventory'), inspect = $('#inspect');
  const slots = TOOLS.map((tool, idx) => {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.className = 'slot';
    btn.type = 'button';
    btn.setAttribute('aria-label', `${tool.n}, ${CATS[tool.c]}`);
    const cv = document.createElement('canvas');
    btn.appendChild(cv);
    li.appendChild(btn);
    inv.appendChild(li);
    const pick = () => select(idx);
    btn.addEventListener('mouseenter', pick);
    btn.addEventListener('focus', pick);
    btn.addEventListener('click', () => {
      pick();
      btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop');
      const r = btn.getBoundingClientRect();
      spawn(r.left + r.width / 2, r.top + r.height / 2, 12, 1.6);
    });
    return { btn, cv, tool };
  });

  function select(idx) {
    const { tool, cv, btn } = slots[idx];
    slots.forEach(s => s.btn.classList.toggle('selected', s.btn === btn));
    const uses = tool.u && tool.u.length
      ? `<p class="label">seen in</p><ul>${tool.u.map(u => `<li>${u}</li>`).join('')}</ul>`
      : `<p class="label">seen in</p><p class="none">in the toolkit; not in a project on this page yet</p>`;
    inspect.innerHTML = `
      <div class="inspect-head"><canvas width="${ICON}" height="${ICON}"></canvas>
        <div><h3>${tool.n}</h3><p class="cat">[ ${CATS[tool.c]} ]</p></div></div>${uses}`;
    const big = $('canvas', inspect);
    if (cv.isConnected) big.getContext('2d').drawImage(cv, 0, 0);
    else { const bx = big.getContext('2d'); bx.fillStyle = C.lilac; bx.font = '12px Tiny5'; bx.fillText(tool.n[0], 4, 12); }
  }
  // logos come from a CDN: fetch them only when the inventory is near the screen
  let iconsLoaded = false;
  const loadIcons = () => {
    if (iconsLoaded) return;
    iconsLoaded = true;
    slots.forEach(({ tool, cv, btn }, idx) => pixelIcon(tool.i, cv).then(ok => {
      if (!ok) { cv.remove(); const f = document.createElement('span'); f.className = 'slot-fallback'; f.textContent = tool.n[0]; btn.appendChild(f); }
      if (btn.classList.contains('selected')) select(idx); // refresh the inspector's copy of the logo
    }));
  };
  const invIO = new IntersectionObserver(([e]) => { if (e.isIntersecting) { loadIcons(); invIO.disconnect(); } }, { rootMargin: '900px 0px' });
  invIO.observe(inv);
  select(0);

  $$('.filters .tab').forEach(f => f.addEventListener('click', () => {
    $$('.filters .tab').forEach(o => { o.classList.toggle('active', o === f); o.setAttribute('aria-pressed', o === f); });
    const cat = f.dataset.filter;
    slots.forEach(s => s.btn.classList.toggle('dimmed', cat !== 'all' && s.tool.c !== cat));
    const first = slots.findIndex(s => cat === 'all' || s.tool.c === cat);
    if (first >= 0) select(first);
  }));

  /* ---------- achievement sprites ---------- */
  const ACH = {
    trophy: ['..GGGGGGGG..', 'GGGYYYYYYGGG', 'G.GYYYYYYG.G', 'G.GYYYYYYG.G', '.GGYYYYYYGG.', '...GYYYYG...', '....GYYG....', '.....GG.....', '.....GG.....', '....GGGG....', '...KKKKKK...', '...KKKKKK...'],
    medal: ['..PP....LL..', '...PP..LL...', '....PPLL....', '.....PL.....', '....GGGG....', '...GYYYYG...', '..GYYGGYYG..', '..GYGYYGYG..', '..GYYGGYYG..', '...GYYYYG...', '....GGGG....', '............'],
    star: ['.....GG.....', '.....GG.....', '....GYYG....', 'GGGGYYYYGGGG', '.GYYYYYYYYG.', '..GYYYYYYG..', '...GYYYYG...', '..GYYGGYYG..', '..GYG..GYG..', '.GG......GG.', '............', '............'],
  };
  const achPal = { G: C.gold, Y: '#fff0a0', K: C.dim, P: C.pink, L: C.lilac };
  $$('canvas[data-sprite]').forEach(cv => drawSprite(cv, ACH[cv.dataset.sprite], achPal));

  /* ============================================================
     REVEALS, HEADING SCRAMBLE, NAV STATE
     ============================================================ */
  const GLYPHS = '#$%&*+=?<>/@';
  function scramble(el) {
    const text = el.dataset.text || el.textContent;
    el.dataset.text = text;
    el.setAttribute('aria-label', text);
    if (reduced) return;
    const t0 = performance.now(), DUR = 650;
    const step = now => {
      const k = clamp((now - t0) / DUR, 0, 1); // rAF time can precede t0
      el.textContent = [...text].map((ch, i) => (ch === ' ' || i / text.length < k) ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0]).join('');
      if (k < 1) setTimeout(() => requestAnimationFrame(step), 40); else el.textContent = text;
    };
    requestAnimationFrame(step);
  }

  const revealEls = $$('.section-head, .job, .project, .archive, .inventory-wrap, .panel, .contact-lede, .terminal');
  const finish = el => {
    if (el.matches('.panel')) $$('.meter', el).forEach(m => m.classList.add('full'));
    const h = el.matches('.section-head') && $('[data-scramble]', el);
    if (h) scramble(h);
  };
  if (reduced || !('IntersectionObserver' in window)) {
    revealEls.forEach(finish);
  } else {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target;
      io.unobserve(el);
      el.classList.add('visible');
      finish(el);
      // drop the reveal classes once done so hover transitions stay snappy
      setTimeout(() => el.classList.remove('reveal', 'visible'), 600);
    }), { threshold: .12 });
    revealEls.forEach(el => { el.classList.add('reveal'); io.observe(el); });
  }

  const navLinks = $$('.links a');
  const secIO = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const id = e.target.id === 'education' ? 'tools' : e.target.id;
    navLinks.forEach(a => a.classList.toggle('current', a.getAttribute('href') === '#' + id));
  }), { rootMargin: '-45% 0px -50% 0px' });
  $$('main > section[id]').forEach(s => secIO.observe(s));

  /* ---------- copy email + toast ---------- */
  const toastEl = $('#toast');
  let toastT;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }
  const copyBtn = $('#copy-mail'), copyOut = $('#copy-out');
  copyBtn.addEventListener('click', async () => {
    const mail = copyBtn.dataset.email;
    try {
      await navigator.clipboard.writeText(mail);
      copyOut.textContent = '> copied to clipboard ✓';
      copyBtn.textContent = '[ copied! ]';
      toast('email copied ✦');
    } catch (e) {
      copyOut.textContent = '> ' + mail;
    }
    setTimeout(() => { copyBtn.textContent = '[ copy ]'; }, 1800);
  });

  /* ---------- konami code: warp drive ---------- */
  const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let kpos = 0;
  addEventListener('keydown', e => {
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    kpos = key === KONAMI[kpos] ? kpos + 1 : (key === KONAMI[0] ? 1 : 0);
    if (kpos === KONAMI.length) {
      kpos = 0;
      heroState.warp = 3.2;
      scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
      toast('warp drive engaged ✦');
    }
  });
})();
