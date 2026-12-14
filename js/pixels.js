// SEM pixel effects, shared across the site.
//   SEMPixels.fan(canvas, opts)    a 3D pixel blower wheel whose speed and airflow can be driven live
//   SEMPixels.morph(canvas, opts)  pixels that gather into shapes and travel between them
//   SEMPixels.textShape / logoShape / pathShape   shapes for morph, in CSS pixels
// Also wires up the pieces built on them: the scroll-powered back-to-top fan, the 404 mark and
// the home hero stats. With reduced motion everything draws a single still frame.
(function () {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAU = Math.PI * 2;
  const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const clamp01 = v => Math.max(0, Math.min(1, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const easeInOut = p => p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;

  // /images/sem-logo.png sampled at 72 x 28 cells; the "+" is the top-right block.
  const LOGO = [
    '.................................................................#......',
    '.................................................................##.....',
    '.................................................................##.....',
    '.................................................................##.....',
    '.................................................................##.....',
    '............................................................####...####.',
    '...........................................................#####...#####',
    '........................................................................',
    '.................................................................##.....',
    '.................................................................##.....',
    '.................................................................##.....',
    '.................................................................##.....',
    '....###########.....###############....##.................#......#......',
    '..##############...#################...###...............###............',
    '.###############....###############....####.............####............',
    '.###...................................#####...........#####............',
    '.##....................................######........#######............',
    '.###...................................#######......########............',
    '.####..................................##..####....####..###............',
    '.##############....#################...##...####..####...###............',
    '..##############...#################...##....########....###............',
    '.............####......................##.....######.....###............',
    '..............###......................##......####......###............',
    '..............###......................##.......##.......###............',
    '.............####......................##................###............',
    '..##############....###############....##................###............',
    '.##############....#################...##................###............',
    '..############......###############....##.................#.............'
  ];

  // Keep a canvas's backing store matched to its CSS size. onResize runs on later size changes
  // only, so callers can use the returned surface inside it.
  function surface(canvas, onResize) {
    const ctx = canvas.getContext('2d');
    const s = { ctx, w: 0, h: 0 };
    let first = true;
    const fit = () => {
      const dpr = window.devicePixelRatio || 1;
      s.w = canvas.clientWidth;
      s.h = canvas.clientHeight;
      canvas.width = Math.round(s.w * dpr);
      canvas.height = Math.round(s.h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (onResize && !first) onResize();
      first = false;
    };
    s.ro = new ResizeObserver(fit);
    s.ro.observe(canvas);
    fit();
    return s;
  }

  // Call frame(dt) every animation frame while the canvas is on screen and the tab is visible.
  // frame() returns false when there is nothing left to animate; wake() starts it again.
  function animator(canvas, frame) {
    let running = false, onScreen = false, lastTs = 0, alive = true;
    const tick = ts => {
      if (!running) return;
      const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0);
      lastTs = ts;
      if (frame(dt) === false) { running = false; return; }
      requestAnimationFrame(tick);
    };
    const update = () => {
      const on = alive && onScreen && !document.hidden && !reducedMotion;
      if (on === running) return;
      running = on;
      if (on) { lastTs = 0; requestAnimationFrame(tick); }
    };
    const io = new IntersectionObserver(entries => { onScreen = entries[0].isIntersecting; update(); });
    io.observe(canvas);
    document.addEventListener('visibilitychange', update);
    return {
      wake: update,
      stop() {
        alive = false;
        running = false;
        io.disconnect();
        document.removeEventListener('visibilitychange', update);
      }
    };
  }

  // Draw pixels back to front with a simple perspective. Each item is [x, y, z, alpha, size, color].
  function paint(ctx, w, h, items, scale, ox, oy, depth) {
    items.sort((a, b) => a[2] - b[2]);
    ctx.clearRect(0, 0, w, h);
    for (const [x, y, z, alpha, size, color] of items) {
      if (alpha <= 0.01) continue;
      const k = depth / (depth - z), side = size * k * scale;
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.fillStyle = color;
      ctx.fillRect(ox + x * k * scale - side / 2, oy + y * k * scale - side / 2, side, side);
    }
    ctx.globalAlpha = 1;
  }

  // ── Fan ────────────────────────────────────────────────────
  // Forward-curved blower wheel, axis towards the viewer, in world units (outer radius 37).
  function wheelGeometry(o) {
    const blades = o.blades || 28, radial = o.radial || 3, depthSteps = o.depthSteps || 7;
    const RI = 26, RO = 37, W = 13, CURVE = 0.32;
    const pts = [], normals = [];
    for (let b = 0; b < blades; b++) {
      const a0 = b / blades * TAU;
      for (let k = 0; k < radial; k++) {
        const f = radial > 1 ? k / (radial - 1) : 0;
        const r = RI + (RO - RI) * f, a = a0 + CURVE * f;
        // blade tangent in the wheel plane, so its normal can catch the light as it turns
        const tx = Math.cos(a) * (RO - RI) - r * Math.sin(a) * CURVE, ty = Math.sin(a) * (RO - RI) + r * Math.cos(a) * CURVE;
        const tl = Math.hypot(tx, ty);
        for (let zi = 0; zi < depthSteps; zi++) {
          pts.push([r * Math.cos(a), r * Math.sin(a), depthSteps > 1 ? -W + 2 * W * zi / (depthSteps - 1) : 0]);
          normals.push([-ty / tl, tx / tl, 0]);
        }
      }
    }
    if (o.plate !== false) {
      [[8, 8], [16, 14], [24, 20]].forEach(([r, n]) => {
        for (let i = 0; i < n; i++) {
          pts.push([r * Math.cos(i / n * TAU), r * Math.sin(i / n * TAU), -W]);
          normals.push([0, 0, -1]);
        }
      });
    }
    const ring = o.ring === false ? 0 : 36;
    for (let i = 0; i < ring; i++) {
      pts.push([(RI + RO) / 2 * Math.cos(i / ring * TAU), (RI + RO) / 2 * Math.sin(i / ring * TAU), W]);
      normals.push([0, 0, 1]);
    }
    return { pts, normals, W };
  }

  function fan(canvas, opts = {}) {
    const ink = opts.ink || '#2A6496', airColor = opts.airColor || '#7fb6e0';
    const geo = wheelGeometry(opts);
    const POOL = opts.airPool == null ? 220 : opts.airPool;
    const seeds = Array.from({ length: POOL }, (_, i) => [hash(i + 2e4) * TAU, hash(i + 3e4), (hash(i + 4e4) - 0.5) * 2 * geo.W]);
    const yaw0 = opts.yaw == null ? -0.6 : opts.yaw, pitch = opts.pitch == null ? 0.3 : opts.pitch;
    let speed = opts.speed || 0, target = speed, air = opts.airflow || 0, airTarget = air;
    let phi = hash(7) * TAU, t = 0, flow = 0;
    const surf = surface(canvas, () => draw());

    function draw() {
      const { ctx, w, h } = surf;
      if (!w || !h) return;
      const scale = Math.min(w, h) / (opts.fit || 100);
      const yaw = yaw0 + (opts.sway ? 0.08 * Math.sin(t * 0.4) : 0);
      const cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const turn = (x, y, z) => {
        const x1 = x * cyw + z * syw, z1 = -x * syw + z * cyw;
        return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
      };
      const cs = Math.cos(phi), sn = Math.sin(phi);
      const items = [];
      for (let i = 0; i < geo.pts.length; i++) {
        const q = geo.pts[i], qn = geo.normals[i];
        const p = turn(q[0] * cs - q[1] * sn, q[0] * sn + q[1] * cs, q[2]);
        const n = turn(qn[0] * cs - qn[1] * sn, qn[0] * sn + qn[1] * cs, qn[2]);
        const facing = Math.abs(n[2]) / (Math.hypot(n[0], n[1], n[2]) || 1);
        items.push([p[0], p[1], p[2], (0.18 + 0.82 * facing) * (0.55 + 0.45 * clamp01((p[2] + 40) / 80)), opts.pixel || 2.6, ink]);
      }
      // air spirals out of the wheel, turning with it, and thins as it leaves
      const shown = Math.round(air * POOL);
      for (let i = 0; i < shown; i++) {
        const s = seeds[i], u = (s[1] + flow) % 1, r = 14 + u * 52, ang = s[0] + phi * 0.9 + u * 3.2;
        const p = turn(r * Math.cos(ang), r * Math.sin(ang), s[2] * (1 - u * 0.5));
        items.push([p[0], p[1], p[2], Math.sin(Math.PI * u) * 0.85, opts.airPixel || 1.4, airColor]);
      }
      paint(ctx, w, h, items, scale, w / 2, h / 2, 260);
    }

    const anim = animator(canvas, dt => {
      t += dt;
      speed += (target - speed) * (1 - Math.exp(-dt * (opts.response || 2.5)));
      air += (airTarget - air) * (1 - Math.exp(-dt * 2.5));
      phi += speed * dt;
      flow += dt * (0.05 + 0.3 * air) * Math.min(1, Math.abs(speed) / 1.5);
      draw();
      if (!opts.sway && target === 0 && Math.abs(speed) < 0.01 && airTarget === 0 && air < 0.01) return false;
    });

    return {
      set(next) {
        if ('speed' in next) target = next.speed;
        if ('airflow' in next) airTarget = next.airflow;
        if (reducedMotion) { speed = target; air = airTarget; draw(); }
        else anim.wake();
      },
      destroy() { anim.stop(); surf.ro.disconnect(); }
    };
  }

  // Map a catalogue spec row to fan settings: wheel speed follows RPM, the air stream follows CMH.
  function fanFromSpec(spec) {
    const first = v => { const m = String(v == null ? '' : v).match(/\d+(?:\.\d+)?/); return m ? Number(m[0]) : 0; };
    const rpm = first(spec && spec.rpm);
    const cmh = first(spec && (spec.airflow_cmh != null ? spec.airflow_cmh : spec.airflow));
    return {
      rpm, cmh,
      speed: rpm ? 0.8 + rpm / 3000 * 4.5 : 2,
      airflow: cmh ? 0.12 + 0.88 * clamp01((Math.log(cmh) - Math.log(50)) / (Math.log(20000) - Math.log(50))) : 0.3
    };
  }

  // ── Shapes (points in CSS pixels; [x, y, color]) ───────────
  // Rasterise a drawing and keep a point wherever it is inked, every `pitch` pixels.
  function raster(width, height, pitch, drawFn) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(width);
    c.height = Math.ceil(height);
    const ctx = c.getContext('2d');
    drawFn(ctx);
    const data = ctx.getImageData(0, 0, c.width, c.height).data, pts = [];
    for (let y = pitch / 2; y < c.height; y += pitch) {
      for (let x = pitch / 2; x < c.width; x += pitch) {
        if (data[(Math.floor(y) * c.width + Math.floor(x)) * 4 + 3] > 110) pts.push([x, y]);
      }
    }
    return pts;
  }

  // Text, positioned so (0, 0) is the left end of its baseline.
  function textShape(text, font, pitch, color) {
    const m = document.createElement('canvas').getContext('2d');
    m.font = font;
    const metrics = m.measureText(text);
    const asc = Math.ceil(metrics.actualBoundingBoxAscent) + 2, desc = Math.ceil(metrics.actualBoundingBoxDescent) + 2;
    const pts = raster(metrics.width + 4, asc + desc, pitch, ctx => { ctx.font = font; ctx.fillText(text, 0, asc); });
    return { pts: pts.map(([x, y]) => [x, y - asc, color]), width: metrics.width, ascent: asc, descent: desc, size: pitch * 0.9 };
  }

  // The SEM logo, centred on (0, 0), with the "+" in an accent colour.
  function logoShape(pitch, color, accent) {
    const pts = [];
    LOGO.forEach((row, r) => {
      for (let col = 0; col < row.length; col++) {
        if (row[col] === '#') pts.push([(col - (row.length - 1) / 2) * pitch, (r - (LOGO.length - 1) / 2) * pitch, col >= 62 && r <= 12 ? accent : color]);
      }
    });
    return { pts, width: LOGO[0].length * pitch, height: LOGO.length * pitch, size: pitch * 0.9 };
  }

  // Any canvas drawing, centred on (0, 0).
  function pathShape(width, height, pitch, color, drawFn) {
    return { pts: raster(width, height, pitch, drawFn).map(([x, y]) => [x - width / 2, y - height / 2, color]), size: pitch * 0.9 };
  }

  // ── Morph ──────────────────────────────────────────────────
  // Pixels that travel between shapes. opts.shapes: [{ pts, size }], positions relative to the
  // canvas centre. With opts.scatter the pixels start as a faint cloud and gather on goTo().
  function morph(canvas, opts) {
    const surf = surface(canvas, () => draw());
    const depth = opts.depth || 900;
    const shapes = opts.shapes.slice();
    const N = Math.max.apply(null, shapes.map(s => s.pts.length));
    // pair pixels across shapes by angle around each shape's centre, so one unwinds into the next
    const pair = shape => {
      const cx = shape.pts.reduce((a, p) => a + p[0], 0) / shape.pts.length, cy = shape.pts.reduce((a, p) => a + p[1], 0) / shape.pts.length;
      const order = shape.pts.map((p, i) => [Math.atan2(p[1] - cy, p[0] - cx), i]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
      return Array.from({ length: N }, (_, r) => {
        const p = shape.pts[order[Math.floor(r * shape.pts.length / N)]];
        return [p[0], p[1], 0, 1, shape.size || 3, p[2] || opts.color || '#2A6496'];
      });
    };
    const paired = shapes.map(pair);
    const kick = Array.from({ length: N }, (_, i) => (hash(i + 1e4) - 0.5) * (opts.kick == null ? 160 : opts.kick));
    let fromPts, toPts, elapsed = 0, dur = 1, stagger = 0.35, swirl = 0, burst = 0, delays = [], moving = false, resolve = null, t = 0, current = -1;

    if (opts.scatter) {
      const w = canvas.clientWidth || 300, h = canvas.clientHeight || 150, base = paired[0];
      fromPts = base.map((p, i) => {
        const a = hash(i + 5e4) * TAU, r = 0.35 + hash(i + 6e4) * 0.65;
        return [Math.cos(a) * r * w * 0.55, Math.sin(a) * r * h * 0.7, (hash(i + 7e4) - 0.5) * 300, 0, p[4], p[5]];
      });
    } else {
      fromPts = paired[0].map(p => p.slice());
      current = 0;
    }
    toPts = fromPts;

    function position(i) {
      const a = fromPts[i], b = toPts[i];
      const p = moving ? clamp01((elapsed / dur - delays[i]) / (1 - stagger)) : 1;
      const e = easeInOut(p), arc = Math.sin(Math.PI * e);
      let x = lerp(a[0], b[0], e), y = lerp(a[1], b[1], e);
      const ang = arc * swirl, c = Math.cos(ang), s = Math.sin(ang), grow = 1 + arc * burst;
      const px = opts.pivot ? opts.pivot[0] : 0, py = opts.pivot ? opts.pivot[1] : 0;
      const dx = x - px, dy = y - py;
      x = px + (dx * c - dy * s) * grow;
      y = py + (dx * s + dy * c) * grow;
      return [x, y, lerp(a[2], b[2], e) + arc * kick[i], lerp(a[3], b[3], e), lerp(a[4], b[4], e), e < 0.5 ? a[5] : b[5]];
    }

    function draw() {
      const { ctx, w, h } = surf;
      if (!w || !h) return;
      const yaw = opts.sway && !reducedMotion ? 0.14 * Math.sin(t * 0.5) : 0, cy = Math.cos(yaw), sy = Math.sin(yaw);
      const items = new Array(N);
      for (let i = 0; i < N; i++) {
        const p = position(i);
        items[i] = [p[0] * cy + p[2] * sy, p[1], -p[0] * sy + p[2] * cy, p[3], p[4], p[5]];
      }
      paint(ctx, w, h, items, 1, w / 2, h / 2, depth);
    }

    const anim = animator(canvas, dt => {
      t += dt;
      if (moving) {
        elapsed += dt;
        if (elapsed >= dur) {
          moving = false;
          fromPts = toPts;
          if (resolve) { resolve(); resolve = null; }
        }
      }
      draw();
      if (!moving && !opts.sway) return false;
    });

    function goTo(index, o = {}) {
      const snapshot = Array.from({ length: N }, (_, i) => position(i));
      if (resolve) { resolve(); resolve = null; }
      fromPts = snapshot;
      toPts = paired[index];
      current = index;
      dur = o.duration || 1.2;
      stagger = o.stagger == null ? 0.35 : o.stagger;
      swirl = o.swirl || 0;
      burst = o.burst || 0;
      // a breeze from the left: pixels further left start first
      const xs = fromPts.map(p => p[0]), lo = Math.min.apply(null, xs), hi = Math.max.apply(null, xs);
      delays = fromPts.map((p, i) => (hi > lo ? (p[0] - lo) / (hi - lo) : 0) * stagger * 0.9 + hash(i) * stagger * 0.1);
      elapsed = 0;
      if (reducedMotion) {
        moving = false;
        fromPts = toPts;
        draw();
        return Promise.resolve();
      }
      moving = true;
      anim.wake();
      return new Promise(r => { resolve = r; });
    }

    draw();
    return { goTo, get current() { return current; }, destroy() { anim.stop(); surf.ro.disconnect(); } };
  }

  window.SEMPixels = { LOGO, fan, fanFromSpec, morph, textShape, logoShape, pathShape, reducedMotion };

  // ── Back-to-top fan (every page) ───────────────────────────
  // Spins with the speed and direction of scrolling; tap it to be blown back to the top.
  (function backToTopFan() {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sem-top-fan';
    button.setAttribute('aria-label', 'Back to top');
    button.innerHTML = '<canvas aria-hidden="true"></canvas>';
    document.body.appendChild(button);
    const wheel = fan(button.querySelector('canvas'), {
      blades: 12, radial: 2, depthSteps: 3, plate: false, pixel: 4.2, airPool: 36, airPixel: 3,
      ink: '#eaf3fb', airColor: '#7eb8e8', yaw: -0.5, pitch: 0.32, fit: 92, response: 3.5
    });
    let lastY = window.scrollY, lastT = performance.now(), idle = null;
    window.addEventListener('scroll', () => {
      const now = performance.now(), y = window.scrollY, dt = Math.max(16, now - lastT);
      const v = (y - lastY) / dt * 1000;
      lastY = y;
      lastT = now;
      button.classList.toggle('show', y > 500);
      const spin = Math.max(-16, Math.min(16, v / 220));
      wheel.set({ speed: spin, airflow: Math.min(1, Math.abs(spin) / 16) });
      clearTimeout(idle);
      idle = setTimeout(() => wheel.set({ speed: 0, airflow: 0 }), 140);
    }, { passive: true });
    button.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' }));
  })();

  // ── 404: the pixels spell 404, then a breeze turns them into the SEM logo and back ──
  (function errorMark() {
    const code = document.querySelector('.error-code');
    if (!code) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'error-code-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    code.appendChild(canvas);
    code.classList.add('px-on');
    const box = code.getBoundingClientRect(), range = document.createRange();
    range.selectNodeContents(code.firstChild);
    const text = range.getBoundingClientRect(), cs = getComputedStyle(code);
    const font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    const size = parseFloat(cs.fontSize);
    const digits = textShape(code.firstChild.textContent.trim(), font, Math.max(3, Math.round(size / 36)), '#9cc3e3');
    // place the digits exactly where the real text sits (canvas origin is its centre)
    const baseline = text.top - box.top + (text.height + digits.ascent - digits.descent) / 2;
    const ox = text.left - box.left - box.width / 2, oy = baseline - box.height / 2;
    digits.pts = digits.pts.map(p => [p[0] + ox, p[1] + oy, p[2]]);
    const logo = logoShape(Math.max(3, Math.round(digits.width * 1.1 / 72)), '#2A6496', '#3f8fd2');
    const centre = [ox + digits.width / 2, oy - (digits.ascent - digits.descent) / 2];
    logo.pts = logo.pts.map(p => [p[0] + centre[0], p[1] + centre[1], p[2]]);
    const m = morph(canvas, { shapes: [digits, logo], scatter: true, sway: true, pivot: centre, kick: 120 });
    let timer = null;
    const toggle = () => {
      clearTimeout(timer);
      const next = m.current === 0 ? 1 : 0;
      m.goTo(next, { duration: 1.8, stagger: 0.4, swirl: 0.9, burst: 0.18 }).then(() => { timer = setTimeout(toggle, 2600); });
    };
    code.addEventListener('click', toggle);
    m.goTo(0, { duration: 1.3, stagger: 0.3 }).then(() => { timer = setTimeout(toggle, 2200); });
  })();

  // ── Home hero stats: each figure gathers from pixels once the intro has gone ──
  (function heroStats() {
    const values = Array.from(document.querySelectorAll('.home-hero-stat-value'));
    if (!values.length || reducedMotion) return;
    // read the figures' colour before hiding them
    const colors = values.map(v => getComputedStyle(v).color);
    values.forEach(v => v.classList.add('px-pending'));
    const start = () => {
      const row = values[0].closest('.home-hero-stats') || values[0].parentElement;
      const rowBox = row.getBoundingClientRect(), M = 40;
      const canvas = document.createElement('canvas');
      canvas.className = 'hero-stats-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      Object.assign(canvas.style, {
        left: rowBox.left + window.scrollX - M + 'px', top: rowBox.top + window.scrollY - M + 'px',
        width: rowBox.width + 2 * M + 'px', height: rowBox.height + 2 * M + 'px'
      });
      document.body.appendChild(canvas);
      const cw = rowBox.width + 2 * M, ch = rowBox.height + 2 * M, pts = [];
      let size = 2;
      values.forEach((v, vi) => {
        const cs = getComputedStyle(v), range = document.createRange();
        range.selectNodeContents(v);
        const r = range.getBoundingClientRect(), fontSize = parseFloat(cs.fontSize);
        const shape = textShape(v.textContent.trim(), cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily, Math.max(2, Math.round(fontSize / 12)), colors[vi]);
        size = shape.size;
        const left = r.left - rowBox.left + M, baseline = r.top - rowBox.top + M + (r.height + shape.ascent - shape.descent) / 2;
        shape.pts.forEach(p => pts.push([p[0] + left - cw / 2, p[1] + baseline - ch / 2, p[2]]));
      });
      const m = morph(canvas, { shapes: [{ pts, size }], scatter: true, kick: 90 });
      m.goTo(0, { duration: 1.4, stagger: 0.45 }).then(() => {
        values.forEach(v => v.classList.remove('px-pending'));
        canvas.classList.add('done');
        setTimeout(() => { m.destroy(); canvas.remove(); }, 600);
      });
    };
    let started = false;
    const go = () => { if (!started) { started = true; requestAnimationFrame(() => requestAnimationFrame(start)); } };
    if (document.querySelector('.sem-intro')) {
      document.addEventListener('sem:intro-done', go, { once: true });
      setTimeout(go, 7000);   // never leave the figures hidden if the intro does not report back
    } else go();
  })();
})();
