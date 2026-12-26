/* ==========================================================================
   Thunderline Full-Bleed Living Lattice (Raw Canvas 2D · Zero Dependencies)
   - Full-bleed viewport-adaptive 3x3 local-perception NCA lattice behind hero
   - Additive bloom pass using pre-rendered glow sprites (60fps, DPR capped at 2)
   - Cursor wake disturbance + self-repair wave propagation + click shockwave
   - Scroll parallax & depth modulation; pauses offscreen and when tab hidden
   - Respects prefers-reduced-motion (renders single luminous static frame)
   ========================================================================== */
(function () {
  "use strict";

  const hero = document.querySelector(".hero-lab");
  const stage = document.getElementById("nca-stage");
  const canvas = document.getElementById("nca-canvas");
  if (!hero || !stage || !canvas) return;

  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return;

  const btnSeed = document.getElementById("nca-seed");
  const btnDisrupt = document.getElementById("nca-disrupt");
  const btnToggle = document.getElementById("nca-toggle");
  const readout = document.getElementById("nca-readout");
  const statusEl = document.getElementById("nca-status");

  const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";
  const reducedMotion = window.matchMedia(REDUCED_QUERY);

  // Query fresh MQL for live checks so polling inside rAF never suppresses Blink's change event on reducedMotion
  function isReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia(REDUCED_QUERY).matches);
  }

  // Pre-rendered radial glow sprites for zero-cost additive bloom at 60fps
  function makeGlowSprite(stops) {
    const s = 64;
    const off = document.createElement("canvas");
    off.width = s;
    off.height = s;
    const c = off.getContext("2d");
    const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    for (let i = 0; i < stops.length; i++) {
      g.addColorStop(stops[i][0], stops[i][1]);
    }
    c.fillStyle = g;
    c.fillRect(0, 0, s, s);
    return off;
  }

  const glowAmber = makeGlowSprite([
    [0.0, "rgba(255, 220, 140, 0.36)"],
    [0.25, "rgba(232, 155, 34, 0.17)"],
    [0.6, "rgba(232, 155, 34, 0.04)"],
    [1.0, "rgba(232, 155, 34, 0)"]
  ]);

  const glowTeal = makeGlowSprite([
    [0.0, "rgba(170, 250, 242, 0.38)"],
    [0.26, "rgba(66, 194, 182, 0.18)"],
    [0.62, "rgba(66, 194, 182, 0.04)"],
    [1.0, "rgba(66, 194, 182, 0)"]
  ]);

  const glowCore = makeGlowSprite([
    [0.0, "rgba(244, 240, 232, 0.45)"],
    [0.25, "rgba(232, 155, 34, 0.22)"],
    [0.62, "rgba(66, 194, 182, 0.05)"],
    [1.0, "rgba(7, 9, 13, 0)"]
  ]);

  // Adaptive simulation grid
  let COLS = 58;
  let ROWS = 34;
  let N = COLS * ROWS;

  let alive = new Float32Array(N);
  let aliveNext = new Float32Array(N);
  let repair = new Float32Array(N);
  let repairNext = new Float32Array(N);
  let sig = new Float32Array(N);
  let sigNext = new Float32Array(N);
  let vel = new Float32Array(N);
  let morph = new Float32Array(N);

  let width = 0;
  let height = 0;
  let dpr = 1;
  let focalX = 0.68;
  let focalY = 0.47;

  let ticks = 0;
  let disruptIdx = 0;
  let ripples = [];
  let scrollProgress = 0;
  let targetScroll = 0;
  let cursorX = -999;
  let cursorY = -999;
  let lastCursorGX = -999;
  let lastCursorGY = -999;
  let cursorEnergy = 0;

  function hash2(x, y) {
    let n = Math.imul(x + 37, 374761393) + Math.imul(y + 91, 668265263);
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }

  function allocateGrid(cols, rows) {
    COLS = cols;
    ROWS = rows;
    N = COLS * ROWS;
    alive = new Float32Array(N);
    aliveNext = new Float32Array(N);
    repair = new Float32Array(N);
    repairNext = new Float32Array(N);
    sig = new Float32Array(N);
    sigNext = new Float32Array(N);
    vel = new Float32Array(N);
    morph = new Float32Array(N);
  }

  // Full-bleed architectural lattice field: core 9-node OKO manifold + outer orbital conduits
  function buildMorphField() {
    focalX = width >= 940 ? 0.69 : 0.50;
    focalY = width >= 940 ? 0.46 : 0.34;
    const cx = (COLS - 1) * focalX;
    const cy = (ROWS - 1) * focalY;
    const scale = Math.min(COLS * (width >= 940 ? 0.31 : 0.46), ROWS * 0.44);

    const nodes = [
      [0, 0, 0.34],
      [-0.72, -0.64, 0.25], [0, -0.78, 0.22], [0.72, -0.64, 0.25],
      [-0.82, 0, 0.22],                       [0.82, 0, 0.22],
      [-0.72, 0.64, 0.25],  [0, 0.78, 0.22],  [0.72, 0.64, 0.25]
    ];

    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const idx = y * COLS + x;
        const nx = (x - cx) / scale;
        const ny = (y - cy) / scale;
        const dist = Math.hypot(nx, ny);

        let field = 0;
        for (let k = 0; k < nodes.length; k++) {
          const d = Math.hypot(nx - nodes[k][0], ny - nodes[k][1]);
          const lobe = Math.exp(-(d * d) / (nodes[k][2] * nodes[k][2] * 1.48));
          if (lobe > field) field = lobe;
        }

        // Primary cellular perimeter lattice
        const boxD = Math.max(Math.abs(nx) * 0.94, Math.abs(ny) * 1.02);
        const ring = Math.exp(-Math.pow((boxD - 0.74) / 0.11, 2)) * 0.80;

        // Inner radial conduits & diagonal filament bridges
        const cross = (Math.exp(-Math.pow(nx / 0.1, 2)) + Math.exp(-Math.pow(ny / 0.1, 2))) *
          (dist < 0.82 ? 0.64 : 0);
        const diag = Math.exp(-Math.pow((Math.abs(nx) + Math.abs(ny) - 0.76) / 0.11, 2)) * 0.54;

        // Sweeping outer orbital arc & horizontal filaments extending full-bleed across the hero
        const outerArc = Math.exp(-Math.pow((dist - 1.38) / 0.11, 2)) * 0.56;
        const farStream = Math.exp(-Math.pow((ny - Math.sin(nx * 1.15) * 0.28) / 0.14, 2)) *
          (nx < -0.55 && nx > -2.95 ? 0.44 : 0);
        const upperStream = Math.exp(-Math.pow((ny + 0.72 - Math.cos(nx * 0.9) * 0.16) / 0.11, 2)) *
          (nx < -0.4 && nx > -2.7 ? 0.34 : 0);

        const m = Math.max(field, ring, cross, diag, outerArc, farStream, upperStream);
        const jitter = (hash2(x, y) - 0.5) * 0.08;
        morph[idx] = m > 0.22 ? Math.min(1, Math.max(0, m + jitter)) : 0;
      }
    }
  }

  function seedColony() {
    alive.fill(0);
    repair.fill(0);
    sig.fill(0);
    vel.fill(0);

    const cx = Math.round((COLS - 1) * focalX);
    const cy = Math.round((ROWS - 1) * focalY);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const gx = Math.min(COLS - 2, Math.max(1, cx + dx));
        const gy = Math.min(ROWS - 2, Math.max(1, cy + dy));
        const idx = gy * COLS + gx;
        alive[idx] = dx === 0 && dy === 0 ? 1.0 : 0.78;
        repair[idx] = 0.96;
        sig[idx] = 0.9;
      }
    }

    // Secondary seed on far-left conduit so full-bleed streams grow simultaneously
    if (width >= 940) {
      const lx = Math.max(2, Math.round(COLS * 0.16));
      const ly = Math.round(ROWS * 0.48);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const idx = (ly + dy) * COLS + (lx + dx);
          if (idx >= 0 && idx < N) {
            alive[idx] = 0.72;
            repair[idx] = 0.92;
            sig[idx] = 0.7;
          }
        }
      }
    }

    ticks = 0;
  }

  function disruptAt(gx, gy, radius, emitRipple) {
    const r2 = radius * radius;
    const outer2 = (radius + 2.8) * (radius + 2.8);
    for (let y = 1; y < ROWS - 1; y++) {
      for (let x = 1; x < COLS - 1; x++) {
        const d2 = (x - gx) * (x - gx) + (y - gy) * (y - gy);
        const idx = y * COLS + x;
        if (d2 <= r2) {
          alive[idx] *= 0.08;
          repair[idx] = 0.05;
          sig[idx] = -0.35;
          vel[idx] = 0;
        } else if (d2 <= outer2 && alive[idx] > 0.12) {
          repair[idx] = Math.min(1, repair[idx] + 0.96);
          vel[idx] += 0.52;
        }
      }
    }
    if (emitRipple !== false && !isReducedMotion()) {
      ripples.push({ x: gx, y: gy, r: radius * 0.5, alpha: 0.95, hue: "teal" });
      if (ripples.length > 10) ripples.shift();
    }
  }

  function disruptRandomPatch() {
    const cx = COLS * focalX;
    const cy = ROWS * focalY;
    const spots = [
      [cx - COLS * 0.12, cy - ROWS * 0.15],
      [cx + COLS * 0.12, cy - ROWS * 0.14],
      [cx, cy],
      [cx - COLS * 0.14, cy + ROWS * 0.16],
      [cx + COLS * 0.13, cy + ROWS * 0.15],
      [COLS * 0.25, ROWS * 0.48]
    ];
    const pick = spots[disruptIdx % spots.length];
    disruptIdx++;
    disruptAt(pick[0], pick[1], 4.2, true);
  }

  // Strictly local 3x3 NCA simulation tick
  function stepNCA() {
    ticks++;
    const pulse = Math.sin(ticks * 0.048) * (0.18 + scrollProgress * 0.14);
    const cx = Math.round((COLS - 1) * focalX);
    const cy = Math.round((ROWS - 1) * focalY);

    for (let y = 1; y < ROWS - 1; y++) {
      const row = y * COLS;
      for (let x = 1; x < COLS - 1; x++) {
        const i = row + x;

        const aC = alive[i];
        const aN = alive[i - COLS];
        const aS = alive[i + COLS];
        const aW = alive[i - 1];
        const aE = alive[i + 1];
        const aNW = alive[i - COLS - 1];
        const aNE = alive[i - COLS + 1];
        const aSW = alive[i + COLS - 1];
        const aSE = alive[i + COLS + 1];

        const nAvg = (aN + aS + aW + aE) * 0.175 + (aNW + aNE + aSW + aSE) * 0.075;
        const nMax = Math.max(aN, aS, aW, aE, aNW, aNE, aSW, aSE);
        const gx = (aNE + 2 * aE + aSE) - (aNW + 2 * aW + aSW);
        const gy = (aSW + 2 * aS + aSE) - (aNW + 2 * aN + aNE);
        const grad = Math.hypot(gx, gy);

        const target = morph[i];
        let nextA = aC;
        let nextR = repair[i] * 0.942;

        if (target > 0.05 && nMax > 0.18) {
          const deficit = target - aC;
          if (deficit > 0.01) {
            const growthRate = 0.074 + 0.125 * nAvg + 0.065 * repair[i];
            nextA = aC + deficit * growthRate;
            nextR = Math.min(1, nextR + deficit * 0.66 + grad * 0.11);
          } else {
            nextA = aC + deficit * 0.09;
          }
        } else if (target <= 0.05) {
          nextA = aC * 0.85;
        }

        const rAvg = (repair[i - COLS] + repair[i + COLS] + repair[i - 1] + repair[i + 1]) * 0.25;
        nextR = Math.min(1, Math.max(0, nextR * 0.72 + rAvg * 0.28 + (aC > 0.2 && grad > 1.05 ? 0.13 : 0)));

        const sLap = (sig[i - COLS] + sig[i + COLS] + sig[i - 1] + sig[i + 1]) * 0.25 - sig[i];
        let v = (vel[i] + sLap * 0.25) * 0.945;
        if (nextA > 0.35 && Math.abs(x - cx) < 2 && Math.abs(y - cy) < 2) {
          v += pulse * 0.095;
        }
        const nextS = Math.max(-1, Math.min(1, (sig[i] + v) * (nextA > 0.15 ? 0.992 : 0.78)));

        aliveNext[i] = Math.max(0, Math.min(1, nextA));
        repairNext[i] = nextR;
        sigNext[i] = nextS;
        vel[i] = v;
      }
    }

    let tmp = alive; alive = aliveNext; aliveNext = tmp;
    tmp = repair; repair = repairNext; repairNext = tmp;
    tmp = sig; sig = sigNext; sigNext = tmp;
  }

  function resize(preserveState) {
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const newCols = Math.max(24, Math.min(64, Math.round(width / 23)));
    const newRows = Math.max(18, Math.min(40, Math.round(height / 23)));

    if (!preserveState || Math.abs(newCols - COLS) > 3 || Math.abs(newRows - ROWS) > 3) {
      allocateGrid(newCols, newRows);
      buildMorphField();
      seedColony();
      const warmup = isReducedMotion() ? 140 : 122;
      for (let k = 0; k < warmup; k++) stepNCA();
    } else {
      buildMorphField();
    }
  }

  let renderTime = 0;

  function render(dt) {
    if (!width || !height) return;
    const reduced = isReducedMotion();
    if (!reduced) {
      renderTime += dt;

      // Smooth scroll parallax damping
      scrollProgress += (targetScroll - scrollProgress) * 0.12;
      cursorEnergy *= 0.94;
    }

    const parallaxBg = scrollProgress * 36;
    const parallaxLattice = scrollProgress * 64;

    // 1. Deep void obsidian base + subtle shifting aurora atmosphere
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#07090D";
    ctx.fillRect(0, 0, width, height);

    const driftX = Math.sin(renderTime * 0.22) * width * 0.04;
    const driftY = Math.cos(renderTime * 0.17) * height * 0.04;
    const fx = width * focalX;
    const fy = height * focalY - parallaxBg;

    // Warm tungsten atmospheric bloom behind lattice core
    const g1 = ctx.createRadialGradient(fx + driftX, fy + driftY, 0, fx, fy, Math.max(width, height) * 0.52);
    g1.addColorStop(0, "rgba(232, 155, 34, 0.15)");
    g1.addColorStop(0.42, "rgba(66, 194, 182, 0.09)");
    g1.addColorStop(1, "rgba(7, 9, 13, 0)");
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, width, height);

    // Secondary phosphor teal horizon aurora on lower-left
    const g2 = ctx.createRadialGradient(width * 0.16 - driftX, height * 0.78 - parallaxBg * 0.6, 0, width * 0.16, height * 0.78, width * 0.45);
    g2.addColorStop(0, "rgba(66, 194, 182, 0.11)");
    g2.addColorStop(0.55, "rgba(20, 62, 78, 0.06)");
    g2.addColorStop(1, "rgba(7, 9, 13, 0)");
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, width, height);

    // 2. Thin HUD drafting grid & orbital radar rings around core
    const gridStep = 48;
    ctx.strokeStyle = "rgba(244, 240, 232, 0.032)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = (width * 0.5) % gridStep; x < width; x += gridStep) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    const yOff = (-parallaxBg * 0.5) % gridStep;
    for (let y = yOff; y < height; y += gridStep) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    // Orbital telemetry rings around the primary lattice focal center
    const coreR = Math.min(width, height) * 0.34;
    ctx.save();
    ctx.translate(fx, height * focalY - parallaxLattice * 0.65);
    ctx.strokeStyle = "rgba(66, 194, 182, 0.11)";
    ctx.setLineDash([4, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, coreR * (1 + scrollProgress * 0.08), 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(232, 155, 34, 0.10)";
    ctx.setLineDash([2, 14]);
    ctx.beginPath();
    ctx.arc(0, 0, coreR * 1.42 * (1 + scrollProgress * 0.12), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Subtle slow scanning light plane
    if (!reduced) {
      const scanY = ((renderTime * 34) % (height + 160)) - 80;
      const scanGrad = ctx.createLinearGradient(0, scanY - 60, 0, scanY + 60);
      scanGrad.addColorStop(0, "rgba(66, 194, 182, 0)");
      scanGrad.addColorStop(0.5, "rgba(66, 194, 182, 0.045)");
      scanGrad.addColorStop(1, "rgba(66, 194, 182, 0)");
      ctx.fillStyle = scanGrad;
      ctx.fillRect(0, scanY - 60, width, 120);
    }

    const padX = width * 0.03;
    const padY = height * 0.04;
    const pitchX = (width - padX * 2) / (COLS - 1);
    const pitchY = (height - padY * 2) / (ROWS - 1);
    const cellMaxR = Math.min(pitchX, pitchY) * 0.39;

    // 3. Dormant lattice substrate points
    ctx.fillStyle = "rgba(178, 186, 196, 0.12)";
    for (let y = 0; y < ROWS; y++) {
      const py = padY + y * pitchY - parallaxLattice;
      if (py < -20 || py > height + 20) continue;
      for (let x = 0; x < COLS; x++) {
        if (alive[y * COLS + x] < 0.11) {
          ctx.fillRect(padX + x * pitchX - 0.75, py - 0.75, 1.5, 1.5);
        }
      }
    }

    // 4. Local coupling filaments (neighbor-to-neighbor bonds)
    ctx.lineWidth = 1.1;
    for (let y = 1; y < ROWS - 1; y++) {
      const py = padY + y * pitchY - parallaxLattice;
      if (py < -40 || py > height + 40) continue;
      const row = y * COLS;
      for (let x = 1; x < COLS - 1; x++) {
        const i = row + x;
        const a = alive[i];
        if (a < 0.22) continue;

        const px = padX + x * pitchX;
        const r = repair[i];
        const s = sig[i];

        const bonds = [
          [i + 1, px + pitchX, py],
          [i + COLS, px, py + pitchY]
        ];
        for (let k = 0; k < 2; k++) {
          const nb = bonds[k][0];
          const a2 = alive[nb];
          if (a2 < 0.22) continue;
          const strength = Math.min(a, a2);
          const rep = Math.max(r, repair[nb]);
          const alpha = Math.min(0.82, 0.14 + strength * 0.32 + Math.abs(s) * 0.16);
          if (rep > 0.26) {
            ctx.strokeStyle = "rgba(66, 194, 182, " + Math.min(0.88, alpha + rep * 0.38).toFixed(2) + ")";
          } else {
            ctx.strokeStyle = "rgba(232, 155, 34, " + alpha.toFixed(2) + ")";
          }
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(bonds[k][1], bonds[k][2]);
          ctx.stroke();
        }
      }
    }

    // 5. Additive Bloom Pass (calibrated crisp volumetric glow via pre-rendered sprites)
    ctx.globalCompositeOperation = "lighter";
    for (let y = 1; y < ROWS - 1; y++) {
      const py = padY + y * pitchY - parallaxLattice;
      if (py < -50 || py > height + 50) continue;
      const row = y * COLS;
      for (let x = 1; x < COLS - 1; x++) {
        const i = row + x;
        const a = alive[i];
        if (a < 0.38) continue;
        const r = repair[i];
        const s = sig[i];
        if (a < 0.68 && r < 0.32 && s < 0.25) continue;

        const px = padX + x * pitchX;
        const bloomR = cellMaxR * (1.7 + a * 0.95 + r * 1.15 + Math.max(0, s) * 0.65);
        const sprite = r > 0.32 ? glowTeal : (a > 0.86 ? glowCore : glowAmber);
        ctx.globalAlpha = Math.min(0.36, 0.08 + a * 0.12 + r * 0.18);
        ctx.drawImage(sprite, px - bloomR, py - bloomR, bloomR * 2, bloomR * 2);
      }
    }

    // Interactive cursor aura on the living lattice
    if (cursorEnergy > 0.02 && cursorX > 0 && !reduced) {
      ctx.globalAlpha = cursorEnergy * 0.42;
      const cr = 96;
      ctx.drawImage(glowTeal, cursorX - cr, cursorY - cr, cr * 2, cr * 2);
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";

    // 6. Crisp Cell Bodies & Chalk-Ivory Nuclei
    let activeCount = 0;
    let repairingCount = 0;

    for (let y = 1; y < ROWS - 1; y++) {
      const py = padY + y * pitchY - parallaxLattice;
      if (py < -20 || py > height + 20) continue;
      const row = y * COLS;
      for (let x = 1; x < COLS - 1; x++) {
        const i = row + x;
        const a = alive[i];
        if (a < 0.08) continue;

        activeCount++;
        const r = repair[i];
        if (r > 0.26) repairingCount++;
        const s = sig[i];

        const px = padX + x * pitchX;
        const radius = Math.max(1.4, cellMaxR * (0.34 + a * 0.66 + s * 0.1));

        const mix = Math.min(1, r * 1.35);
        const cr = Math.round(232 * (1 - mix) + 66 * mix);
        const cg = Math.round(155 * (1 - mix) + 194 * mix);
        const cb = Math.round(34 * (1 - mix) + 182 * mix);

        ctx.fillStyle = "rgba(" + cr + "," + cg + "," + cb + "," + (0.58 + a * 0.42).toFixed(2) + ")";
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();

        if (a > 0.56) {
          ctx.fillStyle = "rgba(244, 240, 232, " + Math.min(1, (a - 0.36) * 1.25).toFixed(2) + ")";
          ctx.beginPath();
          ctx.arc(px, py, Math.max(1.2, radius * 0.42), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 7. Additive Disruption Shockwave Rings
    if (ripples.length && !reduced) {
      ctx.globalCompositeOperation = "lighter";
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        const rx = padX + rp.x * pitchX;
        const ry = padY + rp.y * pitchY - parallaxLattice;
        const rad = rp.r * Math.min(pitchX, pitchY);
        ctx.strokeStyle = "rgba(66, 194, 182, " + rp.alpha.toFixed(2) + ")";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(rx, ry, rad, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "rgba(232, 155, 34, " + (rp.alpha * 0.45).toFixed(2) + ")";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(rx, ry, rad * 0.72, 0, Math.PI * 2);
        ctx.stroke();

        rp.r += 0.28;
        rp.alpha *= 0.92;
        if (rp.alpha < 0.035) ripples.splice(i, 1);
      }
      ctx.globalCompositeOperation = "source-over";
    }

    if (readout && !reduced && ticks % 6 === 0) {
      const stateLabel = repairingCount > 24 ? "RECOVERING" : "EQUILIBRIUM";
      readout.textContent = "CONCEPT DEMO · " + activeCount + " CELLS · " + stateLabel + " · STEP " + ticks;
    }
  }

  // Pointer reactivity across the entire full-bleed hero
  function pointerToGrid(ev) {
    const rect = stage.getBoundingClientRect();
    const padX = rect.width * 0.03;
    const padY = rect.height * 0.04;
    const parallaxLattice = scrollProgress * 64;
    const lx = ev.clientX - rect.left;
    const ly = ev.clientY - rect.top;
    cursorX = lx;
    cursorY = ly;
    const gx = ((lx - padX) / (rect.width - padX * 2)) * (COLS - 1);
    const gy = ((ly + parallaxLattice - padY) / (rect.height - padY * 2)) * (ROWS - 1);
    return [gx, gy];
  }

  let pointerDown = false;

  hero.addEventListener("pointerdown", function (ev) {
    if (ev.target.closest("a, button, summary, details, input")) return;
    pointerDown = true;
    const pt = pointerToGrid(ev);
    if (isReducedMotion()) {
      disruptAt(pt[0], pt[1], 3.8, false);
      stepNCA();
      render(0);
      return;
    }
    disruptAt(pt[0], pt[1], 3.8, true);
    cursorEnergy = 1;
    if (!running) {
      stepNCA();
      render(0.016);
    }
  });

  window.addEventListener("pointerup", function () { pointerDown = false; });

  hero.addEventListener("pointermove", function (ev) {
    if (isReducedMotion()) return;
    const pt = pointerToGrid(ev);
    const gx = Math.round(pt[0]);
    const gy = Math.round(pt[1]);
    cursorEnergy = 1;
    if (gx < 1 || gx >= COLS - 1 || gy < 1 || gy >= ROWS - 1) return;

    if (pointerDown) {
      disruptAt(pt[0], pt[1], 3.2, false);
    } else if (running && (gx !== lastCursorGX || gy !== lastCursorGY)) {
      lastCursorGX = gx;
      lastCursorGY = gy;
      // Gentle cursor wake: disturb immediate center cell and excite surrounding repair ring
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const x = gx + dx;
          const y = gy + dy;
          if (x < 1 || x >= COLS - 1 || y < 1 || y >= ROWS - 1) continue;
          const d2 = dx * dx + dy * dy;
          const idx = y * COLS + x;
          if (d2 <= 1 && alive[idx] > 0.25) {
            alive[idx] *= 0.28;
            repair[idx] = Math.min(1, repair[idx] + 0.9);
          } else if (d2 <= 5 && alive[idx] > 0.14) {
            repair[idx] = Math.min(1, repair[idx] + 0.65);
            vel[idx] += 0.34;
          }
        }
      }
    }
  }, { passive: true });

  hero.addEventListener("pointerleave", function () {
    lastCursorGX = -999;
    lastCursorGY = -999;
  }, { passive: true });

  // Scroll parallax listener (passive, zero layout thrash)
  function updateScroll() {
    if (!height) return;
    targetScroll = Math.min(1.15, Math.max(0, window.scrollY / Math.max(height, 1)));
    if (!running && inView && !isReducedMotion()) {
      render(0);
    }
  }
  window.addEventListener("scroll", updateScroll, { passive: true });

  // Playback loop: 60fps render, ~30Hz NCA physics accumulator
  let running = !isReducedMotion();
  let inReducedMode = isReducedMotion();
  let inView = true;
  let rafId = 0;
  let lastTs = 0;
  let stepAccum = 0;

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastTs = 0;
    stepAccum = 0;
  }

  function updateToggleUI() {
    const reduced = isReducedMotion();
    if (reduced) running = false;
    if (btnToggle) {
      btnToggle.disabled = reduced;
      btnToggle.setAttribute("aria-disabled", String(reduced));
      btnToggle.setAttribute("aria-pressed", String(!running));
      btnToggle.textContent = running ? "Pause" : "Play";
      if (reduced) {
        btnToggle.title = "Playback disabled while reduced motion is active";
      } else {
        btnToggle.removeAttribute("title");
      }
    }
    if (statusEl) {
      statusEl.textContent = running ? "CONCEPT DEMO ACTIVE" : "PAUSED · STATIC CONCEPT FRAME";
    }
  }

  function enterReducedMotion() {
    running = false;
    stopLoop();
    ripples.length = 0;
    cursorEnergy = 0;
    scrollProgress = 0;
    targetScroll = 0;
    updateToggleUI();
    if (!inReducedMode) {
      inReducedMode = true;
      render(0);
    }
    if (readout) readout.textContent = "REDUCED MOTION · STATIC CONCEPT FRAME";
  }

  function loop(ts) {
    if (isReducedMotion()) {
      rafId = 0;
      enterReducedMotion();
      return;
    }
    if (!running || !inView || document.hidden) {
      rafId = 0;
      return;
    }
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    stepAccum += dt;
    while (stepAccum >= 0.033) {
      stepNCA();
      stepAccum -= 0.033;
    }
    render(dt);
    rafId = requestAnimationFrame(loop);
  }

  function startLoop() {
    if (isReducedMotion()) {
      enterReducedMotion();
      return;
    }
    if (running && inView && !document.hidden && !rafId) {
      lastTs = 0;
      rafId = requestAnimationFrame(loop);
    }
  }

  if (btnSeed) {
    btnSeed.addEventListener("click", function () {
      seedColony();
      if (isReducedMotion()) {
        stepNCA();
      } else if (!running) {
        for (let k = 0; k < 85; k++) stepNCA();
      }
      render(0);
    });
  }

  if (btnDisrupt) {
    btnDisrupt.addEventListener("click", function () {
      disruptRandomPatch();
      if (isReducedMotion()) {
        stepNCA();
      } else if (!running) {
        for (let k = 0; k < 4; k++) stepNCA();
      }
      render(0);
    });
  }

  if (btnToggle) {
    btnToggle.addEventListener("click", function () {
      if (isReducedMotion()) {
        enterReducedMotion();
        return;
      }
      running = !running;
      updateToggleUI();
      if (running) {
        startLoop();
      } else {
        stopLoop();
      }
    });
  }

  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(function (entries) {
      inView = entries[0].isIntersecting;
      if (inView) {
        startLoop();
      } else {
        stopLoop();
      }
    }, { threshold: 0.02 });
    io.observe(hero);
  }

  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) {
      startLoop();
    } else {
      stopLoop();
    }
  });

  function onReducedMotionChange(ev) {
    if ((ev && ev.matches) || isReducedMotion()) {
      enterReducedMotion();
    } else {
      inReducedMode = false;
      updateToggleUI();
    }
  }
  if (reducedMotion.addEventListener) {
    reducedMotion.addEventListener("change", onReducedMotionChange);
  } else if (reducedMotion.addListener) {
    reducedMotion.addListener(onReducedMotionChange);
  }

  let resizeTimer = 0;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      resize(true);
      render(0);
    }, 120);
  });

  // Boot
  resize(false);
  updateScroll();

  if (isReducedMotion()) {
    inReducedMode = true;
    render(0);
    if (readout) readout.textContent = "REDUCED MOTION · STATIC CONCEPT FRAME";
  } else {
    render(0);
    startLoop();
  }
  updateToggleUI();
})();
