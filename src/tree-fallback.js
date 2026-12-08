/* Canvas 2D renderer for browsers where WebGL is unavailable.
 * Uses the same three-dimensional particle positions and interaction contract.
 * All projection, rotation, assembly and photo transformations run locally.
 */
export function createTreeFallback(container, options = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'tree-canvas-fallback';
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, { display: 'block', width: '100%', height: '100%', touchAction: 'none' });
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) {
    const error = '此浏览器暂时无法绘制圣诞树，请使用较新的浏览器打开。';
    options.onError?.(error);
    let mode = 'welcome', expanded = false, paused = false;
    return { setMode(v) { mode = v; }, setExpanded(v) { expanded = !!v; }, toggleExpanded() { expanded = !expanded; }, setPhotos() {}, resize() {}, destroy() {}, setPaused(v) { paused = !!v; }, getState: () => ({ mode, expanded, paused, error, renderer: 'unavailable', webgl: false, photoCount: 0 }) };
  }
  container.appendChild(canvas);
  let mode = 'welcome', expanded = false, expansion = 0, formation = 1;
  let paused = false, destroyed = false, width = 1, height = 1, pixelRatio = 1;
  let centerX = 0, centerY = 0, targetX = 0, targetY = 0, scale = 0.55, targetScale = 0.55, widthFactor = 1;
  let rotation = 0, tilt = 0, velocity = 0, elapsed = 0, frame = 0, lastFrame = 0;
  let formationClock = performance.now();
  let photos = [], photoGeneration = 0, photoHits = [];
  let seed = 734219;
  const random = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const count = (container.clientWidth || window.innerWidth) < 700 ? 9000 : 15000;
  const particles = [];
  const palette = [[225, 249, 255], [163, 224, 255], [96, 196, 255], [114, 235, 238]];
  const bins = Array.from({ length: 24 }, () => []);
  const paletteStyles = [];
  for (let color = 0; color < 4; color++) {
    for (let alpha = 0; alpha < 6; alpha++) paletteStyles.push(`rgba(${palette[color].join(',')},${0.20 + alpha * 0.145})`);
  }

  for (let i = 0; i < count; i++) {
    let h, r, angle;
    if (i < count * 0.49) {
      h = random(); angle = h * Math.PI * 2 * 5.3 + (i % 3) * Math.PI * 2 / 3 + (random() - 0.5) * 0.12;
      r = 24 * Math.pow(1 - h, 0.86) + (random() - 0.5) * 0.7;
    } else if (i < count * 0.79) {
      const level = Math.floor(random() * 10), local = random();
      h = (level + local * 0.82) / 10; angle = random() * Math.PI * 2;
      r = 24 * Math.pow(1 - h, 0.86) * (0.47 + 0.53 * Math.pow(1 - local, 0.55));
      r *= 0.85 + 0.15 * Math.sin(angle * 6 + level * 0.8);
    } else {
      h = random(); angle = random() * Math.PI * 2; r = 24 * Math.pow(1 - h, 0.9) * Math.sqrt(random()) * 0.94;
    }
    const azimuth = random() * Math.PI * 2, elevation = Math.acos(2 * random() - 1), shell = 0.32 + Math.pow(random(), 0.28) * 0.68;
    particles.push({
      x: r * Math.cos(angle), y: -31 + h * 63, z: r * Math.sin(angle), h,
      sx: Math.sin(elevation) * Math.cos(azimuth) * shell * 52,
      sy: Math.cos(elevation) * shell * 36 + 1,
      sz: Math.sin(elevation) * Math.sin(azimuth) * shell * 26,
      seed: random(), color: Math.floor(random() * 4), size: random() < 0.024 ? 1.8 + random() * 0.8 : 0.44 + random() * 0.62,
    });
    const point = particles[particles.length - 1];
    point.twinkleGroup = i % 3;
    point.phaseSin = Math.sin(point.seed * 40); point.phaseCos = Math.cos(point.seed * 40);
  }

  const glow = document.createElement('canvas'); glow.width = glow.height = 128;
  const glowCtx = glow.getContext('2d');
  const gradient = glowCtx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(243,255,255,1)'); gradient.addColorStop(0.07, 'rgba(209,247,255,.85)');
  gradient.addColorStop(0.18, 'rgba(135,222,255,.45)'); gradient.addColorStop(0.40, 'rgba(60,175,255,.11)'); gradient.addColorStop(1, 'rgba(20,125,255,0)');
  glowCtx.fillStyle = gradient; glowCtx.fillRect(0, 0, 128, 128);

  let cr = 1, sr = 0, ct = 1, st = 0;
  function project(x, y, z, rotate = true, result = {}) {
    if (rotate) {
      const rx = x * cr + z * sr, rz = -x * sr + z * cr;
      x = rx; z = y * st + rz * ct; y = y * ct - rz * st;
    }
    const perspective = (height / (2 * Math.tan(22 * Math.PI / 180))) / (115 - z * scale);
    result.x = centerX + x * scale * perspective; result.y = centerY - y * scale * perspective;
    result.depth = z; result.unit = scale * perspective; return result;
  }

  function recalculate() {
    const viewHeight = 2 * Math.tan(22 * Math.PI / 180) * 115, viewWidth = viewHeight * width / height;
    if (mode === 'welcome') {
      targetScale = width < 700 ? 0.40 : 0.55;
      targetX = width * (width < 700 ? 0.705 : 0.745); targetY = height * (width < 700 ? 0.60 : 0.58);
    } else if (mode === 'forming') {
      // Leave clear space below the heading and above the invitation button.
      targetScale = Math.min(width < 700 ? 0.59 : 0.625, viewWidth / 58);
      targetX = width / 2; targetY = height * (width < 700 ? 0.53 : 0.54);
    } else {
      targetScale = Math.min(width < 700 ? 0.60 : 0.69, viewWidth / 58);
      targetX = width / 2; targetY = height * 0.50;
    }
    widthFactor = Math.min(1.38, Math.max(0.55, viewWidth * 0.36 / (46 * targetScale)));
  }
  function resize() {
    if (destroyed) return;
    width = Math.max(1, container.clientWidth || window.innerWidth); height = Math.max(1, container.clientHeight || window.innerHeight);
    pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * pixelRatio); canvas.height = Math.round(height * pixelRatio);
    recalculate();
  }

  function drawRing() {
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(105,216,255,.07)'; ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = 0; i <= 100; i++) {
      const a = i / 100 * Math.PI * 2;
      const p = project(Math.cos(a) * 26.6, -32, Math.sin(a) * 26.6);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(162,237,255,.30)'; ctx.lineWidth = 0.9; ctx.stroke();
    ctx.fillStyle = 'rgba(183,242,255,.85)'; ctx.beginPath();
    for (let i = 0; i < 1350; i++) {
      const a = i / 1350 * Math.PI * 2 + elapsed * 0.035;
      const r = 26 + Math.sin(i * 3.73) * 0.65 + Math.cos(i * 1.19) * 0.18;
      const p = project(Math.cos(a) * r, -32 + Math.sin(i) * 0.18, Math.sin(a) * r);
      ctx.rect(p.x, p.y, 0.72, 0.72);
    }
    ctx.fill();
  }

  function drawBodyGlow() {
    ctx.globalCompositeOperation = 'lighter';
    const closed = Math.pow(1 - expansion, 2);
    const layers = [[-20, 48, 29, 0.15], [0, 33, 28, 0.48], [19, 21, 23, 0.78]];
    for (const [y, w, h, level] of layers) {
      const reveal = clamp((formation - level * 0.64) / 0.30, 0, 1);
      if (reveal < 0.001 || closed < 0.001) continue;
      const p = project(0, y, 0, false);
      ctx.globalAlpha = 0.11 * closed * reveal;
      ctx.drawImage(glow, p.x - w * p.unit / 2, p.y - h * p.unit / 2, w * p.unit, h * p.unit);
    }
    const base = project(0, -32, 0, false);
    ctx.globalAlpha = 0.20;
    ctx.drawImage(glow, base.x - 30 * base.unit, base.y - 4.8 * base.unit, 60 * base.unit, 9.6 * base.unit);
    if (expansion > 0.001) {
      const p = project(0, 0, 0, false);
      ctx.globalAlpha = 0.12 * expansion;
      ctx.drawImage(glow, p.x - 50 * p.unit * widthFactor, p.y - 34 * p.unit, 100 * p.unit * widthFactor, 68 * p.unit);
    }
    ctx.globalAlpha = 1;
  }

  function drawRibbons() {
    const opacity = Math.pow(1 - expansion, 2) * clamp(formation * 3, 0, 1);
    if (opacity < 0.005) return;
    const end = clamp(formation / 0.97, 0, 1);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = opacity;
    for (let ribbon = 0; ribbon < 3; ribbon++) {
      ctx.beginPath();
      for (let i = 0; i <= 420; i++) {
        const h = i / 420 * end, angle = h * Math.PI * 2 * 5.3 + ribbon * Math.PI * 2 / 3;
        const r = 24 * Math.pow(1 - h, 0.86);
        const p = project(Math.cos(angle) * r, -31 + h * 63, Math.sin(angle) * r);
        if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
      }
      ctx.strokeStyle = 'rgba(96,210,255,.05)'; ctx.lineWidth = 5.5; ctx.stroke();
      ctx.strokeStyle = 'rgba(143,230,255,.17)'; ctx.lineWidth = 1.25; ctx.stroke();
      ctx.strokeStyle = 'rgba(207,249,255,.19)'; ctx.lineWidth = 0.5; ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawParticles() {
    for (const bin of bins) bin.length = 0;
    const flares = [];
    const frequencies = [1.0, 1.65, 2.3];
    const waveSin = frequencies.map(f => Math.sin(elapsed * f)), waveCos = frequencies.map(f => Math.cos(elapsed * f));
    const projection = {};
    const isAssembled = formation >= 0.9999, isClosed = expansion < 0.001;
    for (let i = 0; i < particles.length; i++) {
      const point = particles[i];
      let birth = 1, gx = point.x, gy = point.y, gz = point.z;
      if (!isAssembled) {
        birth = clamp((formation - point.h * 0.64 - point.seed * 0.06) / 0.30, 0, 1);
        const ease = 1 - Math.pow(1 - birth, 3), angle = point.seed * Math.PI * 2 + (1 - ease) * 2.8;
        gx = mix(Math.cos(angle) * (18 + point.seed * 10), point.x, ease);
        gy = mix(-33, point.y, ease); gz = mix(Math.sin(angle) * 22, point.z, ease);
      }
      let x = gx, y = gy, z = gz;
      if (!isClosed) {
        x = mix(gx, point.sx * widthFactor + Math.cos(elapsed * 0.27 + point.seed * 15) * 0.55, expansion);
        y = mix(gy, point.sy + Math.sin(elapsed * 0.42 + point.seed * 12), expansion);
        z = mix(gz, point.sz, expansion);
      }
      const p = project(x, y, z, true, projection);
      if (p.x < -10 || p.x > width + 10 || p.y < -10 || p.y > height + 10) continue;
      const twinkle = 0.74 + 0.26 * (waveSin[point.twinkleGroup] * point.phaseCos + waveCos[point.twinkleGroup] * point.phaseSin);
      const alpha = (0.18 + 0.82 * clamp(birth / 0.16, 0, 1)) * twinkle * clamp(0.78 + p.depth / 100, 0.4, 1);
      const bucket = point.color * 6 + Math.floor(clamp(alpha * 5.9, 0, 5.9));
      // Fine glitter rather than large opaque cyan discs. The rare bright
      // particles still receive a soft flare, so the spirals remain legible.
      const size = Math.max(0.28, point.size * p.unit * 0.17);
      bins[bucket].push(p.x, p.y, size);
      if (point.size > 1.8 && i % 7 === 0 && birth > 0.15) flares.push(p.x, p.y, Math.max(7, size * 12), alpha);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < bins.length; i++) {
      const bin = bins[i]; if (!bin.length) continue;
      ctx.fillStyle = paletteStyles[i]; ctx.beginPath();
      for (let j = 0; j < bin.length; j += 3) {
        const x = bin[j], y = bin[j + 1], s = bin[j + 2];
        if (s < 1.05) ctx.rect(x - s / 2, y - s / 2, s, s);
        else { ctx.moveTo(x + s, y); ctx.arc(x, y, s, 0, Math.PI * 2); }
      }
      ctx.fill();
    }
    for (let i = 0; i < flares.length; i += 4) {
      ctx.globalAlpha = flares[i + 3] * 0.95;
      const size = flares[i + 2]; ctx.drawImage(glow, flares[i] - size / 2, flares[i + 1] - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
  }

  function drawStar() {
    const p = project(0, 35 + expansion * 4, 0, false);
    const pulse = 1 + Math.sin(elapsed * 1.55) * 0.035;
    const haloWidth = 34 * p.unit * pulse;
    const haloHeight = (mode === 'forming' ? 18 : width < 700 ? 14 : 26) * p.unit * pulse;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.95; ctx.drawImage(glow, p.x - haloWidth / 2, p.y - haloHeight / 2, haloWidth, haloHeight); ctx.globalAlpha = 1;
    ctx.save(); ctx.translate(p.x, p.y);
    for (let i = 0; i < 12; i++) {
      ctx.save(); ctx.rotate(i * Math.PI / 6);
      const rayLength = i % 6 === 0 ? (mode === 'forming' ? 8.2 : width < 700 ? 4.5 : 10.5) : i % 3 === 0 ? 17.5 : 5.4;
      const length = rayLength * p.unit;
      const g = ctx.createLinearGradient(0, 0, 0, -length);
      g.addColorStop(0, 'rgba(248,255,255,.95)'); g.addColorStop(0.22, 'rgba(184,239,255,.55)'); g.addColorStop(1, 'rgba(120,215,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-0.65, 0); ctx.lineTo(0, -length); ctx.lineTo(0.65, 0); ctx.fill(); ctx.restore();
    }
    ctx.fillStyle = '#f3feff'; ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 - Math.PI / 2, r = (i % 2 ? 0.65 : 1.65) * p.unit;
      if (i) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }

  function drawPhotos() {
    photoHits = [];
    if (mode !== 'gallery') return;
    const drawable = [];
    photos.forEach((photo, index) => {
      if (!photo.loaded) return;
      const fraction = photos.length <= 1 ? 0.43 : (index + 0.5) / photos.length;
      const h = 0.13 + fraction * 0.62, a = index * 2.399963, r = 24 * Math.pow(1 - h, 0.86) * 0.98;
      const angle = index * 2.399963 + 0.9, spreadRadius = Math.sqrt((index + 0.9) / (photos.length + 0.6));
      const p = project(
        mix(Math.cos(a) * r, Math.cos(angle) * spreadRadius * 43 * widthFactor, expansion),
        mix(-31 + 63 * h, Math.sin(angle) * spreadRadius * 26 + 1, expansion) + Math.sin(elapsed * 0.7 + index) * expansion * 0.5,
        mix(Math.sin(a) * r + 3, 12 + Math.sin(index * 3.8) * 7, expansion),
      );
      const s = mix(0.82, width < 700 ? 1.06 : 1.25, expansion);
      const w = (photo.aspect >= 1 ? 5.8 : 5.8 * photo.aspect) * p.unit * s;
      const hPx = (photo.aspect >= 1 ? 5.8 / photo.aspect : 5.8) * p.unit * s;
      drawable.push({ photo, x: p.x, y: p.y, w, h: hPx, border: Math.max(1, 0.24 * p.unit * s), foot: 0.81 * p.unit * s, a: Math.sin(index * 2.73) * 0.08, depth: p.depth });
    });
    drawable.sort((a, b) => a.depth - b.depth);
    ctx.globalCompositeOperation = 'source-over';
    for (const item of drawable) {
      const { x, y, w, h, a, border, foot, photo } = item;
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      ctx.fillStyle = '#e7f3f6'; ctx.shadowColor = 'rgba(0,9,20,.45)'; ctx.shadowBlur = 9;
      ctx.fillRect(-w / 2 - border, -h / 2 - border, w + border * 2, h + border + foot);
      ctx.shadowBlur = 0; ctx.drawImage(photo.image, -w / 2, -h / 2, w, h);
      ctx.fillStyle = '#7cb1c5'; ctx.fillRect(-w * 0.12, h / 2 + foot * 0.52, w * 0.24, Math.max(0.7, border * 0.23));
      ctx.restore(); photoHits.push(item);
    }
  }

  function render(timestamp) {
    if (destroyed) return;
    frame = requestAnimationFrame(render);
    const formationDelta = Math.max(0, (timestamp - formationClock) / 1000);
    formationClock = timestamp;
    if (paused || document.hidden) { lastFrame = timestamp; return; }
    // Assembly uses visible wall-clock time, independently of the capped
    // motion step and software-rendering frame throttle.
    if (mode === 'forming') formation = Math.min(1, formation + formationDelta / 5.2);
    if (timestamp - lastFrame < 29) return; // A steady ~30 fps is kinder to software rendering.
    const delta = Math.min(0.12, (timestamp - (lastFrame || timestamp)) / 1000); lastFrame = timestamp;
    elapsed += delta;
    expansion = mix(expansion, expanded ? 1 : 0, 1 - Math.exp(-2.8 * delta));
    const damping = 1 - Math.exp(-3.4 * delta);
    centerX = mix(centerX, targetX, damping); centerY = mix(centerY, targetY, damping); scale = mix(scale, targetScale, damping);
    if (!pointers.size) { rotation += (mode === 'gallery' ? 0.035 : 0.055) * delta + velocity; velocity *= Math.exp(-6.5 * delta); tilt *= Math.exp(-1.8 * delta); }
    cr = Math.cos(rotation); sr = Math.sin(rotation); ct = Math.cos(tilt); st = Math.sin(tilt);
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0); ctx.clearRect(0, 0, width, height);
    drawBodyGlow(); drawRing(); drawRibbons(); drawParticles(); drawStar(); drawPhotos();
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }

  function setMode(next, { animate = true } = {}) {
    if (!['welcome', 'forming', 'gallery'].includes(next) || destroyed) return;
    const changed = mode !== next; mode = next;
    if (mode === 'forming' && (changed || animate)) { formation = animate ? 0 : 1; formationClock = performance.now(); }
    if (mode === 'welcome' || (mode === 'gallery' && changed)) formation = 1;
    if (mode !== 'gallery') setExpanded(false);
    pointers.clear(); pinchStart = null; recalculate();
    if (!animate) { centerX = targetX; centerY = targetY; scale = targetScale; expansion = expanded ? 1 : 0; }
    canvas.style.cursor = mode === 'gallery' ? 'grab' : 'default';
  }
  function setExpanded(value) {
    const next = mode === 'gallery' && Boolean(value);
    if (next !== expanded) { expanded = next; options.onExpandedChange?.(expanded); }
  }
  function setPhotos(items = []) {
    const generation = ++photoGeneration;
    photos = items.filter(p => p && typeof p.src === 'string').map(data => {
      const item = { data, image: new Image(), aspect: 1, loaded: false };
      item.image.onload = () => { if (generation !== photoGeneration || destroyed) return; item.aspect = item.image.naturalWidth / item.image.naturalHeight; item.loaded = true; };
      item.image.onerror = () => { if (generation === photoGeneration && !destroyed) options.onPhotoError?.(data); };
      item.image.src = data.src; return item;
    });
    photoHits = [];
  }
  function photoAt(event) {
    if (mode !== 'gallery') return null;
    const bounds = canvas.getBoundingClientRect(), x = event.clientX - bounds.left, y = event.clientY - bounds.top;
    for (let i = photoHits.length - 1; i >= 0; i--) {
      const p = photoHits[i], dx = x - p.x, dy = y - p.y;
      const localX = dx * Math.cos(p.a) + dy * Math.sin(p.a), localY = -dx * Math.sin(p.a) + dy * Math.cos(p.a);
      if (Math.abs(localX) <= p.w / 2 + p.border && localY >= -p.h / 2 - p.border && localY <= p.h / 2 + p.foot) return p.photo.data;
    }
    return null;
  }

  const pointers = new Map(); let moved = false, pinchStart = null, wheelTime = 0;
  function pointerDown(event) {
    if (mode !== 'gallery') return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY });
    moved = pointers.size > 1; velocity = 0; canvas.setPointerCapture?.(event.pointerId); canvas.style.cursor = 'grabbing';
  }
  function pointerMove(event) {
    const p = pointers.get(event.pointerId);
    if (!p || mode !== 'gallery') { if (mode === 'gallery') canvas.style.cursor = photoAt(event) ? 'pointer' : 'grab'; return; }
    const dx = event.clientX - p.x, dy = event.clientY - p.y;
    if (Math.hypot(event.clientX - p.startX, event.clientY - p.startY) > 5) moved = true;
    p.x = event.clientX; p.y = event.clientY;
    if (pointers.size === 1) { rotation += dx * 0.008; velocity = dx * 0.0045; tilt = clamp(tilt + dy * 0.0015, -0.15, 0.15); }
    else if (pointers.size === 2) {
      const [a, b] = Array.from(pointers.values()); const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchStart === null) pinchStart = distance;
      if (distance - pinchStart > 16) { setExpanded(true); pinchStart = distance; }
      if (distance - pinchStart < -16) { setExpanded(false); pinchStart = distance; }
      moved = true;
    }
  }
  function pointerUp(event) {
    if (!pointers.has(event.pointerId)) return;
    const tap = !moved && pointers.size === 1; pointers.delete(event.pointerId); if (pointers.size < 2) pinchStart = null;
    if (tap) { const photo = photoAt(event); if (photo) options.onPhotoClick?.(photo); }
    canvas.style.cursor = 'grab';
  }
  function pointerCancel(event) { pointers.delete(event.pointerId); moved = true; pinchStart = null; canvas.style.cursor = 'grab'; }
  function wheel(event) {
    if (mode !== 'gallery' || Math.abs(event.deltaY) < 2) return;
    event.preventDefault(); if (performance.now() - wheelTime < 280) return;
    wheelTime = performance.now(); setExpanded(event.deltaY > 0);
  }
  const listeners = [['pointerdown', pointerDown], ['pointermove', pointerMove], ['pointerup', pointerUp], ['pointercancel', pointerCancel], ['wheel', wheel, { passive: false }]];
  listeners.forEach(([name, callback, args]) => canvas.addEventListener(name, callback, args));
  const onVisibilityChange = () => { formationClock = performance.now(); };
  document.addEventListener('visibilitychange', onVisibilityChange);
  resize(); centerX = targetX; centerY = targetY; scale = targetScale;
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null; observer?.observe(container);
  window.addEventListener('resize', resize); frame = requestAnimationFrame(render);
  return {
    setMode, setExpanded, toggleExpanded: () => setExpanded(!expanded), setPhotos, resize,
    setPaused(value) { paused = Boolean(value); lastFrame = 0; formationClock = performance.now(); },
    getState: () => ({ mode, expanded, paused, formation: Number(formation.toFixed(3)), expansion: Number(expansion.toFixed(3)), photoCount: photos.length, loadedPhotoCount: photos.filter(p => p.loaded).length, particleCount: count, renderer: 'canvas2d', fallback: true, webgl: false, error: null }),
    destroy() {
      destroyed = true; photoGeneration++; cancelAnimationFrame(frame); observer?.disconnect(); window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      listeners.forEach(([name, callback, args]) => canvas.removeEventListener(name, callback, args));
      photos.forEach(p => { p.image.onload = p.image.onerror = null; }); photos = []; photoHits = []; canvas.remove();
    },
  };
}
