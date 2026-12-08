/**
 * Stage 3 Night Backdrop: Dynamic Aurora Violet (极光紫) Light Curtains + Multi-Depth Snowfall.
 * Matches the frost-white / glacial-blue / champagne-gold snowy night aesthetic with rich
 * flowing aurora violet ribbons and bokeh snow depth.
 */
export function createAuroraVioletSky(canvas) {
  const ctx = canvas.getContext('2d');
  let w = 1;
  let h = 1;
  let dpr = 1;
  let raf = 0;
  let last = 0;
  let t = 0;
  let paused = true;
  let dead = false;

  // Deterministic pseudo-random helper
  let seed = 918273;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // High-altitude crisp night stars
  const stars = Array.from({ length: 185 }, () => ({
    x: rand(),
    y: rand() * 0.78,
    r: 0.45 + rand() * 1.35,
    phase: rand() * Math.PI * 2,
    speed: 0.6 + rand() * 1.8,
    tint: rand() < 0.25 ? '#f4d9ff' : rand() < 0.55 ? '#d9ecff' : '#ffffff',
  }));

  // Multi-depth snowfall layers: 0 = distant snow dust, 1 = mid crisp flakes, 2 = foreground soft bokeh snow
  const flakes = [];
  function initFlakes() {
    flakes.length = 0;
    const isNarrow = w < 700;
    const counts = isNarrow ? [90, 65, 22] : [150, 105, 34];
    for (let layer = 0; layer < 3; layer++) {
      for (let i = 0; i < counts[layer]; i++) {
        flakes.push({
          layer,
          x: rand() * w,
          y: rand() * h,
          r: layer === 0 ? 0.8 + rand() * 1.2 : layer === 1 ? 1.8 + rand() * 2.1 : 4.2 + rand() * 5.2,
          vy: layer === 0 ? 18 + rand() * 18 : layer === 1 ? 36 + rand() * 30 : 58 + rand() * 42,
          vx: (rand() - 0.42) * (layer === 0 ? 10 : layer === 1 ? 20 : 32),
          swayAmp: layer === 0 ? 6 : layer === 1 ? 14 : 24,
          swayFreq: 0.4 + rand() * 0.85,
          phase: rand() * Math.PI * 2,
          alpha: layer === 0 ? 0.35 + rand() * 0.32 : layer === 1 ? 0.58 + rand() * 0.35 : 0.22 + rand() * 0.24,
        });
      }
    }
  }

  // Soft pre-rendered snowflake glow sprite for lush bokeh snow
  const flakeSprite = document.createElement('canvas');
  flakeSprite.width = 64;
  flakeSprite.height = 64;
  const fctx = flakeSprite.getContext('2d');
  const fg = fctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  fg.addColorStop(0, 'rgba(255,255,255,1)');
  fg.addColorStop(0.32, 'rgba(242,248,255,0.88)');
  fg.addColorStop(0.68, 'rgba(218,232,255,0.26)');
  fg.addColorStop(1, 'rgba(200,220,255,0)');
  fctx.fillStyle = fg;
  fctx.fillRect(0, 0, 64, 64);

  function resize() {
    w = Math.max(1, window.innerWidth);
    h = Math.max(1, window.innerHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 1.65);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!flakes.length) initFlakes();
  }

  function drawAuroraViolet() {
    // 1. Deep midnight-amethyst cosmos backdrop
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, '#04020c');
    skyGrad.addColorStop(0.34, '#0c0620');
    skyGrad.addColorStop(0.68, '#130a2e');
    skyGrad.addColorStop(1, '#060414');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Soft nebula violet radial wash behind the tree
    const nebula = ctx.createRadialGradient(w * 0.5, h * 0.44, 0, w * 0.5, h * 0.44, Math.max(w, h) * 0.62);
    nebula.addColorStop(0, 'rgba(138, 72, 232, 0.22)');
    nebula.addColorStop(0.42, 'rgba(92, 46, 178, 0.14)');
    nebula.addColorStop(0.75, 'rgba(42, 26, 98, 0.06)');
    nebula.addColorStop(1, 'rgba(8, 4, 24, 0)');
    ctx.fillStyle = nebula;
    ctx.fillRect(0, 0, w, h);

    // 3. Twinkling background starfield
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const tw = 0.28 + 0.72 * Math.pow(0.5 + 0.5 * Math.sin(t * s.speed + s.phase), 2);
      ctx.globalAlpha = tw;
      ctx.fillStyle = s.tint;
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 4. Flowing dynamic Aurora Violet (极光紫) silk light curtains
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    const bands = [
      {
        baseY: 0.25,
        amp1: 0.085,
        amp2: 0.028,
        speed: 0.24,
        phase: 0.0,
        len: 0.34,
        topCol: 'rgba(86, 48, 210, 0)',
        midCol: 'rgba(156, 78, 255, ',
        edgeCol: 'rgba(218, 128, 255, ',
        footCol: 'rgba(116, 186, 255, ',
        strength: 0.68,
      },
      {
        baseY: 0.35,
        amp1: 0.072,
        amp2: 0.022,
        speed: -0.19,
        phase: 2.1,
        len: 0.30,
        topCol: 'rgba(120, 42, 198, 0)',
        midCol: 'rgba(196, 86, 246, ',
        edgeCol: 'rgba(245, 160, 255, ',
        footCol: 'rgba(146, 122, 255, ',
        strength: 0.52,
      },
      {
        baseY: 0.18,
        amp1: 0.06,
        amp2: 0.02,
        speed: 0.14,
        phase: 4.3,
        len: 0.26,
        topCol: 'rgba(54, 96, 232, 0)',
        midCol: 'rgba(104, 134, 255, ',
        edgeCol: 'rgba(170, 126, 255, ',
        footCol: 'rgba(112, 224, 255, ',
        strength: 0.42,
      },
    ];

    const slices = Math.min(260, Math.max(110, Math.floor(w / 5)));
    const sliceW = w / slices + 1.4;

    for (const band of bands) {
      for (let i = 0; i < slices; i++) {
        const u = i / slices;
        const x = u * w;
        const wave =
          Math.sin(u * 4.6 + t * band.speed + band.phase) * band.amp1 +
          Math.sin(u * 10.4 - t * band.speed * 1.4 + band.phase * 1.7) * band.amp2;
        const fold = Math.sin(u * 23 + Math.sin(u * 7 + t * 0.32) * 3.1 + band.phase);
        const yBot = h * (band.baseY + wave + fold * 0.008);
        const rayLen = h * band.len * (0.76 + 0.32 * Math.sin(u * 6.5 - t * 0.28 + band.phase));
        const filament =
          (0.28 + 0.72 * Math.pow(0.5 + 0.5 * Math.sin(u * 58 + Math.sin(u * 13 + t * 0.35) * 4.2 + band.phase), 3)) *
          Math.pow(Math.sin(u * Math.PI), 0.55) *
          band.strength;

        if (filament < 0.02) continue;

        const g = ctx.createLinearGradient(x, yBot - rayLen, x, yBot + 24);
        g.addColorStop(0, band.topCol);
        g.addColorStop(0.36, `${band.midCol}${(filament * 0.34).toFixed(3)})`);
        g.addColorStop(0.76, `${band.edgeCol}${(filament * 0.72).toFixed(3)})`);
        g.addColorStop(0.92, `${band.footCol}${(filament * 0.85).toFixed(3)})`);
        g.addColorStop(1, 'rgba(92, 62, 190, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(x, yBot - rayLen, sliceW, rayLen + 24);
      }
    }

    // Soft violet-blue atmospheric shimmer near snowy ground (full-height rect prevents any clipping seam)
    const floorGlow = ctx.createRadialGradient(w * 0.5, h * 0.94, 0, w * 0.5, h * 0.94, Math.max(w, h) * 0.52);
    floorGlow.addColorStop(0, 'rgba(136, 98, 255, 0.22)');
    floorGlow.addColorStop(0.45, 'rgba(72, 126, 224, 0.08)');
    floorGlow.addColorStop(1, 'rgba(10, 8, 28, 0)');
    ctx.fillStyle = floorGlow;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  function drawSnow(dt) {
    ctx.save();
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.y += f.vy * dt;
      f.x += (f.vx + Math.sin(t * f.swayFreq + f.phase) * f.swayAmp) * dt;
      if (f.y > h + 16) {
        f.y = -14;
        f.x = rand() * w;
      }
      if (f.x < -16) f.x = w + 14;
      if (f.x > w + 16) f.x = -14;

      ctx.globalAlpha = f.alpha;
      const size = f.r * (f.layer === 2 ? 3.2 : 2.5);
      ctx.drawImage(flakeSprite, f.x - size * 0.5, f.y - size * 0.5, size, size);
    }
    ctx.restore();
  }

  function frame(now) {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    if (paused || document.hidden) return;
    t += dt;
    drawAuroraViolet();
    drawSnow(dt);
  }

  resize();
  window.addEventListener('resize', resize);
  raf = requestAnimationFrame(frame);

  return {
    setPaused(v) {
      paused = Boolean(v);
      if (!paused) {
        last = performance.now();
        resize();
      }
    },
    destroy() {
      dead = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    },
  };
}
