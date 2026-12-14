// SEM page intro: plays on every page load over a blurred view of the page.
// Scattered pixels gather into the SEM logo, then flow into a turning blower wheel
// whose spare pixels stream off as air, and the wheel pushes forward as the intro
// fades away. Any click, key, scroll or touch skips it. The home page uses a slower,
// calmer timeline over a solid backdrop (class "sem-intro--calm").
(function initSemIntro() {
  const el = document.querySelector('.sem-intro');
  if (!el) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !window.SEMPixels) { el.remove(); document.dispatchEvent(new Event('sem:intro-done')); return; }
  // move out of <body>, whose fade-in transform would otherwise pin this to the page instead of the screen
  document.documentElement.appendChild(el);
  const canvas = el.querySelector('canvas');
  // a line under the logo while it holds, gone before the logo becomes the wheel
  const tag = document.createElement('div');
  tag.className = 'sem-intro-tag';
  tag.innerHTML = '<div class="sem-intro-tagline">Air Moving Solutions</div><div class="sem-intro-rule"></div><div class="sem-intro-meta">45+ Years · ISO 9001:2015</div>';
  el.appendChild(tag);
  const ctx = canvas.getContext('2d');
  const INK = '#eaf3fb', ACCENT = '#5aaee8', AIR = '#9fcbef';
  // timeline, in seconds, plus how spread out and how quick each stage is
  const calm = el.classList.contains('sem-intro--calm');
  const P = calm
    ? { gather: 1.5, gatherSpread: 0.45, morph: 2.3, morphTurn: 1.8, morphEach: 1.3, breeze: 0.5, jitter: 0.08, fade: 4.1, end: 5.2, fadeMs: 950, air: 0.18, spin: [0.8, 2.2, 1.2, 1.5] }
    : { gather: 0.75, gatherSpread: 0.25, morph: 1.3, morphTurn: 1.0, morphEach: 0.65, breeze: 0.3, jitter: 0.05, fade: 2.25, end: 2.9, fadeMs: 650, air: 0.3, spin: [1.2, 3.3, 0.5, 0.6] };
  const GATHER = P.gather, MORPH = P.morph, FADE = P.fade, END = P.end;

  // the logo grid lives in pixels.js, loaded just before this file
  const LOGO = window.SEMPixels.LOGO;
  const PITCH = 1.35, LAYERS = 3;
  const logo = [], accent = [];
  LOGO.forEach((row, r) => {
    for (let col = 0; col < row.length; col++) {
      if (row[col] !== '#') continue;
      for (let l = 0; l < LAYERS; l++) {
        logo.push([(col - (row.length - 1) / 2) * PITCH, (r - (LOGO.length - 1) / 2) * PITCH, (l - (LAYERS - 1) / 2) * PITCH]);
        accent.push(col >= 62 && r <= 12);
      }
    }
  });

  // Blower wheel, axis pointing at the viewer: curved blades, a back plate and a front ring.
  const wheel = [], wheelNormal = [];
  const BLADES = 28, RI = 26, RO = 37, W = 13, CURVE = 0.32;
  for (let b = 0; b < BLADES; b++) {
    const a0 = b / BLADES * Math.PI * 2;
    for (let k = 0; k < 3; k++) {
      const r = RI + (RO - RI) * k / 2, a = a0 + CURVE * k / 2;
      // blade tangent in the wheel plane, so its normal can catch the light as it turns
      const dr = (RO - RI) / 2, da = CURVE / 2;
      const tx = Math.cos(a) * dr - r * Math.sin(a) * da, ty = Math.sin(a) * dr + r * Math.cos(a) * da;
      const tl = Math.hypot(tx, ty);
      for (let zi = 0; zi < 7; zi++) {
        wheel.push([r * Math.cos(a), r * Math.sin(a), -W + 2 * W * zi / 6]);
        wheelNormal.push([-ty / tl, tx / tl, 0]);
      }
    }
  }
  [[6, 8], [12, 14], [18, 20], [24, 26]].forEach(([r, n]) => {
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2;
      wheel.push([r * Math.cos(a), r * Math.sin(a), -W]);
      wheelNormal.push([0, 0, -1]);
    }
  });
  for (let i = 0; i < 40; i++) {
    const a = i / 40 * Math.PI * 2, r = (RI + RO) / 2;
    wheel.push([r * Math.cos(a), r * Math.sin(a), W]);
    wheelNormal.push([0, 0, 1]);
  }

  const count = logo.length;
  const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  // where each pixel starts: a loose cloud around the logo
  const scatter = logo.map((p, i) => {
    const u = hash(i + 5e4) * 2 - 1, th = hash(i + 6e4) * Math.PI * 2, r = 50 + hash(i + 7e4) * 60, s = Math.sqrt(1 - u * u);
    return [r * s * Math.cos(th), r * s * Math.sin(th) * 0.7, r * u];
  });
  const gatherDelay = logo.map((p, i) => hash(i + 8e4) * P.gatherSpread);
  // the breeze travels left to right, so the S lets go first
  const delay = logo.map((p, i) => (p[0] / PITCH + 36) / 72 * P.breeze + hash(i) * P.jitter);
  const kick = logo.map((p, i) => (hash(i + 1e4) - 0.5) * 30);
  const airAng = logo.map((p, i) => hash(i + 2e4) * Math.PI * 2);
  const airPhase = logo.map((p, i) => hash(i + 3e4));
  const airZ = logo.map((p, i) => (hash(i + 4e4) - 0.5) * 2 * W);

  // Pair logo pixels with wheel pixels at a similar angle so the logo unwinds into the wheel;
  // whatever is left over becomes air.
  const slot = new Int16Array(count);
  (function assignSlots() {
    const tau = Math.PI * 2;
    const byAngle = pts => pts.map((p, i) => [(Math.atan2(p[1], p[0]) + tau) % tau, i])
      .sort((a, b) => a[0] - b[0]).map(x => x[1]);
    const w = byAngle(wheel);
    let last = -1;
    byAngle(logo).forEach((li, rank) => {
      const s = Math.floor(rank * w.length / count);
      slot[li] = s !== last ? w[s] : -1;
      last = s;
    });
  })();

  const clamp01 = v => Math.max(0, Math.min(1, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const easeOut = p => 1 - Math.pow(1 - p, 3);
  const easeInOut = p => p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  let T = 0, phi = 0, lastTs = 0, fading = false, finished = false;

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // just below the letters, which sit about 18 units under the logo's centre
    const scale = Math.min(canvas.clientWidth * 0.82, 620) / 108;
    tag.style.top = Math.round(canvas.clientHeight / 2 + 27 * scale) + 'px';
  }

  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const gm = easeInOut(clamp01((T - MORPH) / P.morphTurn));
    // the wheel pushes towards the viewer as the intro fades out
    const zoom = 1 + Math.pow(clamp01((T - FADE + 0.4) / (END - FADE + 0.4)), 2) * 0.9;
    const scale = Math.min(w * 0.82, 620) / 108 * zoom, cx = w / 2, cy = h / 2;
    const yaw = lerp(0.18 * Math.sin(T * 0.5), -0.62, gm), pitch = lerp(0.05 * Math.sin(T * 0.6), 0.28, gm);
    const cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const cs = Math.cos(phi), sn = Math.sin(phi);
    const turn = (x, y, z) => {
      const x1 = x * cyw + z * syw, z1 = -x * syw + z * cyw;
      return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
    };
    const out = new Array(count);
    for (let i = 0; i < count; i++) {
      const gIn = easeOut(clamp01((T - gatherDelay[i]) / (GATHER - P.gatherSpread)));
      const e = easeInOut(clamp01((T - MORPH - delay[i]) / P.morphEach));
      const s0 = scatter[i], l = logo[i];
      const a = [lerp(s0[0], l[0], gIn), lerp(s0[1], l[1], gIn), lerp(s0[2], l[2], gIn)];
      let b, bn, bSize, fade = 1, color;
      if (slot[i] >= 0) {
        const q = wheel[slot[i]], qn = wheelNormal[slot[i]];
        b = [q[0] * cs - q[1] * sn, q[0] * sn + q[1] * cs, q[2]];
        bn = [qn[0] * cs - qn[1] * sn, qn[0] * sn + qn[1] * cs, qn[2]];
        bSize = 2.7;
        color = INK;
      } else {
        // air: spirals out from inside the wheel, turning with it, and thins out as it leaves
        const u = (airPhase[i] + T * P.air) % 1, r = 14 + u * 50, ang = airAng[i] + phi * 0.9 + u * 3.2;
        b = [r * Math.cos(ang), r * Math.sin(ang), airZ[i] * (1 - u * 0.5)];
        bn = [0, 0, 1];
        bSize = 1.4;
        fade = Math.sin(Math.PI * u);
        color = AIR;
      }
      const swirl = Math.sin(Math.PI * e) * 1.0, burst = 1 + 0.2 * Math.sin(Math.PI * e);
      const x = lerp(a[0], b[0], e), y = lerp(a[1], b[1], e);
      const sx = Math.cos(swirl), sy = Math.sin(swirl);
      const pos = turn((x * sx - y * sy) * burst, (x * sy + y * sx) * burst, lerp(a[2], b[2], e) + Math.sin(Math.PI * e) * kick[i]);
      const n = turn(bn[0] * e, bn[1] * e, lerp(1, bn[2], e));
      const facing = Math.abs(n[2]) / (Math.hypot(n[0], n[1], n[2]) || 1);
      out[i] = [pos[0], pos[1], pos[2], facing * lerp(1, fade, e) * gIn, lerp(PITCH * 0.92, bSize, e), e < 0.5 ? (accent[i] ? ACCENT : INK) : color];
    }
    out.sort((m, k) => m[2] - k[2]);
    ctx.clearRect(0, 0, w, h);
    for (const [x, y, z, light, size, color] of out) {
      if (light <= 0.01) continue;
      const k = 260 / (260 - z), side = size * k * scale;
      ctx.globalAlpha = (0.16 + 0.84 * light) * (0.55 + 0.45 * clamp01((z + 40) / 80));
      ctx.fillStyle = color;
      ctx.fillRect(cx + x * k * scale - side / 2, cy + y * k * scale - side / 2, side, side);
    }
    ctx.globalAlpha = 1;
  }

  function finish() {
    if (fading) return;
    fading = true;
    document.dispatchEvent(new Event('sem:intro-done'));
    el.classList.add('done');
    setTimeout(() => { finished = true; el.remove(); }, P.fadeMs);
    ['click', 'keydown', 'wheel', 'touchstart'].forEach(type => window.removeEventListener(type, finish));
  }

  function loop(ts) {
    if (finished) return;
    const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0);
    lastTs = ts;
    T += dt;
    // the wheel picks up speed once it has formed
    phi += dt * (P.spin[0] + P.spin[1] * clamp01((T - MORPH - P.spin[2]) / P.spin[3]));
    tag.classList.toggle('show', T >= GATHER * 0.8 && T < MORPH + 0.05);
    if (T >= FADE) finish();
    draw();
    requestAnimationFrame(loop);
  }

  ['click', 'keydown', 'wheel', 'touchstart'].forEach(type => window.addEventListener(type, finish, { passive: true }));
  window.addEventListener('resize', resize);
  resize();
  requestAnimationFrame(loop);
})();
