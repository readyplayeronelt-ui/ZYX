/**
 * Upgraded 3D Frost-Silver / Glacial-Sapphire / Champagne-Gold Christmas Tree (V2):
 *  - Lush Volumetric 3D Silk Star-Trail Ribbons + 9,500-Particle Flowing Galaxy Stardust River
 *    (replaces 1px WebGL lines with wide, soft-feathered, flowing bokeh star-trails!)
 *  - Swirling Stardust Base Halo feeding into the sweeping double-helix ribbons
 *  - Eye-soothing Ethereal Ghost-Blue (淡淡幽蓝月光冰魄) Central Gravity Core in Expanded Mode
 *    (zero harsh white/yellow glare; translucent nebula orb pulling 3D stardust gently inward)
 *  - Hanging miniature Van Cleef & Arpels vintage Alhambra jeweled locket pendants
 */
import * as THREE from './card/vendor/three.module.min.js';

function makeCanvasTexture(draw, size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Draw a miniature Van Cleef & Arpels Alhambra vintage beaded gold clover medallion
 * with the user's photo crisply set inside the scalloped quatrefoil bezel.
 */
function createAlhambraMedallionTexture(img, gemIndex = 0) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const cy = size / 2 + 18;

  const quatR = (a, base) =>
    base * (0.76 + 0.24 * Math.pow(Math.abs(Math.cos(2 * a)), 0.58) + 0.045 * Math.cos(4 * a));

  function traceAlhambra(r) {
    ctx.beginPath();
    const steps = 180;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const rad = quatR(a, r);
      const x = cx + Math.cos(a) * rad;
      const y = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  // 1. Interlocking 18K Forçat oval chain links & diamond-set bail at top
  ctx.save();
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const lx = cx + side * (7 + t * 38);
      const ly = 72 - t * 68;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(side * 0.48);
      ctx.strokeStyle = i % 2 === 0 ? '#fbe09c' : '#b88428';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.2, 7.8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
  // Diamond-set sculpted gold bail
  const bailG = ctx.createLinearGradient(cx - 10, 56, cx + 10, 88);
  bailG.addColorStop(0, '#3e2708');
  bailG.addColorStop(0.32, '#fff5cf');
  bailG.addColorStop(0.62, '#d19d3c');
  bailG.addColorStop(1, '#4a2e08');
  ctx.fillStyle = bailG;
  ctx.beginPath();
  ctx.ellipse(cx, 72, 10, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, 71, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. High-contrast Place Vendôme 18K gold bezel chassis (dark studio reflections + blazing champagne bands)
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 16;
  traceAlhambra(202);
  const metalG = ctx.createLinearGradient(cx - 190, cy - 190, cx + 190, cy + 190);
  metalG.addColorStop(0.0, '#4d320b');
  metalG.addColorStop(0.18, '#fbe29d');
  metalG.addColorStop(0.34, '#fffdf0');
  metalG.addColorStop(0.50, '#9e6e1e');
  metalG.addColorStop(0.72, '#f4cd74');
  metalG.addColorStop(0.88, '#fff5cc');
  metalG.addColorStop(1.0, '#3d2607');
  ctx.fillStyle = metalG;
  ctx.fill();
  ctx.restore();

  // 3. Mirror-Polished 3D Perlée Gold Beads (52 spheres with dark studio reflection crescents & specular pinpoints!)
  const beadCount = 52;
  for (let i = 0; i < beadCount; i++) {
    const a = (i / beadCount) * Math.PI * 2;
    const r = quatR(a, 204);
    const bx = cx + Math.cos(a) * r;
    const by = cy + Math.sin(a) * r;

    // Studio reflection sphere shading: dark obsidian rim -> rich 18K gold -> crisp white-gold studio highlight
    const bg = ctx.createRadialGradient(bx - 3.2, by - 3.4, 0.8, bx, by, 9.6);
    bg.addColorStop(0.0, '#ffffff');
    bg.addColorStop(0.22, '#fff1bd');
    bg.addColorStop(0.52, '#d8a23d');
    bg.addColorStop(0.80, '#462c08');
    bg.addColorStop(1.0, '#9c6e21');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(bx, by, 9.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Natural VCA Hard-Stone Inlay Collar (Mother-of-Pearl / Lapis Lazuli / Malachite / Carnelian)
  const stoneStyles = [
    ['#f7f5f2', '#e5ecee', '#f5e7ec'], // Iridescent White Mother-of-Pearl
    ['#183582', '#0d1e54', '#2a52be'], // Lapis Lazuli
    ['#125e42', '#083323', '#238c64'], // Banded Malachite
    ['#9e1f18', '#590c08', '#cf3829'], // Holiday Carnelian
  ];
  const [s1, s2, s3] = stoneStyles[gemIndex % 4];
  ctx.save();
  traceAlhambra(188);
  const stoneG = ctx.createLinearGradient(cx - 180, cy - 160, cx + 180, cy + 160);
  stoneG.addColorStop(0, s1);
  stoneG.addColorStop(0.35, s3);
  stoneG.addColorStop(0.68, s2);
  stoneG.addColorStop(1, s1);
  ctx.fillStyle = stoneG;
  ctx.fill();

  // Subtle Guilloché sunburst rays engraved across the inner gold bevel
  ctx.clip();
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 246, 210, 0.22)' : 'rgba(30, 18, 4, 0.16)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * 195, cy + Math.sin(a) * 195);
    ctx.stroke();
  }
  ctx.restore();

  // 5. Clipped Photo Plate + Domed Sapphire Watch-Crystal Glint
  ctx.save();
  traceAlhambra(164);
  ctx.clip();
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const box = 385;
  const scale = Math.max(box / iw, box / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);

  const glass = ctx.createLinearGradient(cx - 150, cy - 160, cx + 120, cy + 130);
  glass.addColorStop(0, 'rgba(255, 253, 245, 0.30)');
  glass.addColorStop(0.26, 'rgba(255, 255, 255, 0.06)');
  glass.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
  glass.addColorStop(1, 'rgba(12, 8, 22, 0.24)');
  ctx.fillStyle = glass;
  ctx.fillRect(cx - 200, cy - 200, 400, 400);
  ctx.restore();

  // Crisp stepped 18K gold inner fillet & 4 rounded VCA clover prongs
  traceAlhambra(164);
  ctx.strokeStyle = '#4a2f08';
  ctx.lineWidth = 5.5;
  ctx.stroke();
  traceAlhambra(164);
  ctx.strokeStyle = '#fff1be';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // 4 Brilliant-cut diamonds at inward Alhambra cusps with crisp star glints
  for (let k = 0; k < 4; k++) {
    const a = k * (Math.PI / 2) + Math.PI / 4;
    const cr = quatR(a, 176);
    const gx = cx + Math.cos(a) * cr;
    const gy = cy + Math.sin(a) * cr;
    ctx.beginPath();
    ctx.arc(gx, gy, 10.5, 0, Math.PI * 2);
    ctx.fillStyle = '#4e320a';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(gx, gy, 8.8, 0, Math.PI * 2);
    ctx.fillStyle = '#f8d784';
    ctx.fill();
    const dg = ctx.createRadialGradient(gx - 2, gy - 2, 0.5, gx, gy, 6.8);
    dg.addColorStop(0, '#ffffff');
    dg.addColorStop(0.55, '#dff2ff');
    dg.addColorStop(1, '#6c8bb0');
    ctx.beginPath();
    ctx.arc(gx, gy, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = dg;
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Build a wide, smooth, 3D Volumetric Silk Ribbon Strip Geometry wrapping around the tree cone.
 * Uses dual crossed/tilted ribbon normal offsets so it looks wide & plush from every viewing angle
 * (never collapses to a 1px thin line!).
 */
function buildVolumetricHelixRibbonGeo({
  turns = 4.4,
  phase = 0,
  segments = 360,
  baseRadius = 26.8,
  height = 66,
  bottom = -33,
  widthBase = 3.2,
  widthTop = 0.95,
  tilt = 0.42,
}) {
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const indices = [];

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const h = u;
    const theta = h * Math.PI * 2 * turns + phase;
    const r = baseRadius * Math.pow(1 - h * 0.97, 0.86) + 0.45;
    const cx = Math.cos(theta) * r;
    const cy = bottom + h * height;
    const cz = Math.sin(theta) * r;

    // Outward radial + vertical normal blend so the silk band is lushly visible from front & side
    const halfW = 0.5 * (widthBase * (1 - u) + widthTop * u);
    const nx = Math.cos(theta) * Math.sin(tilt);
    const ny = Math.cos(tilt);
    const nz = Math.sin(theta) * Math.sin(tilt);

    const v0 = i * 2;
    const v1 = v0 + 1;

    positions[v0 * 3] = cx - nx * halfW;
    positions[v0 * 3 + 1] = cy - ny * halfW;
    positions[v0 * 3 + 2] = cz - nz * halfW;

    positions[v1 * 3] = cx + nx * halfW;
    positions[v1 * 3 + 1] = cy + ny * halfW;
    positions[v1 * 3 + 2] = cz + nz * halfW;

    uvs[v0 * 2] = u;
    uvs[v0 * 2 + 1] = 0;
    uvs[v1 * 2] = u;
    uvs[v1 * 2 + 1] = 1;

    if (i < segments) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export function createAuroraTreeScene(container, options = {}) {
  let mode = 'gallery';
  let expanded = false;
  let paused = true;
  let destroyed = false;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
      premultipliedAlpha: true,
    });
  } catch (err) {
    options.onError?.(err);
    return {
      setMode() {},
      setExpanded() {},
      toggleExpanded() {},
      replayEntrance() {},
      setPhotos() {},
      resize() {},
      setPaused() {},
      getState: () => ({ webgl: false }),
      destroy() {},
    };
  }

  const canvas = renderer.domElement;
  canvas.className = 'tree-webgl-canvas';
  Object.assign(canvas.style, { width: '100%', height: '100%', display: 'block', touchAction: 'none' });
  container.replaceChildren(canvas);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 460);
  camera.position.set(0, 0, 118);

  const layout = new THREE.Group();
  const snowFieldGroup = new THREE.Group();
  const treeGroup = new THREE.Group();
  const ribbonGroup = new THREE.Group();
  const coreGroup = new THREE.Group();
  const photoGroup = new THREE.Group();
  const snowGroup = new THREE.Group();
  layout.add(snowFieldGroup, treeGroup, ribbonGroup, coreGroup, photoGroup, snowGroup);
  scene.add(layout);

  scene.add(new THREE.HemisphereLight(0xdce8ff, 0x221542, 1.6));
  // Soft ethereal ghost-blue point light at the heart of the expanded nebula
  const etherealLight = new THREE.PointLight(0x74b8ff, 0, 140, 1.4);
  coreGroup.add(etherealLight);

  let seed = 20261225;
  const random = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
  // Box-Muller Gaussian sample for soft volumetric star-trail band cross-sections
  const gauss = () => {
    const u1 = Math.max(1e-5, random());
    const u2 = random();
    return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  };

  const isNarrow = () => (container.clientWidth || window.innerWidth) < 700;
  const height = 66;
  const bottom = -33;
  const maxRadius = 25.5;
  const HELIX_TURNS = 4.4; // Grander, wider, more graceful spiral pitch!

  /* ── 1. Sculpted Frosted-Silver, Glacial-Blue & Champagne-Gold Tree Foliage ── */
  const count = isNarrow() ? 24000 : 34000;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const seeds = new Float32Array(count);
  const orbits = new Float32Array(count * 4);

  const cFrostWhite = new THREE.Color('#f4faff');
  const cSilverIce = new THREE.Color('#d6ebff');
  const cGlacialBlue = new THREE.Color('#66c0ff');
  const cSapphire = new THREE.Color('#3b92f8');
  const cChampagne = new THREE.Color('#ffe5a3');
  const cWarmGold = new THREE.Color('#ffcb57');
  const cAuroraTint = new THREE.Color('#cfa4ff');
  const tmpCol = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const part = i / count;
    let h = 0;
    let r = 0;
    let theta = 0;
    let ptSize = 1.0;

    if (part < 0.11) {
      // Photo 1: Luminous icy crystalline blue-silver inner trunk spine
      h = Math.pow(random(), 0.92);
      theta = random() * Math.PI * 2;
      r = (0.7 + random() * 2.5) * (1 - h * 0.65);
      tmpCol.copy(cGlacialBlue).lerp(cFrostWhite, random() * 0.55);
      ptSize = 1.1 + random() * 1.9;
    } else if (part < 0.74) {
      // Photos 1, 2 & 3: Lush 13-tier snow-frosted pine boughs with organic drooping tips
      const tiers = 13;
      const tier = Math.floor(Math.pow(random(), 0.78) * tiers);
      const local = random();
      const boughCount = 6 + Math.floor((tiers - tier) * 0.55);
      const boughIdx = Math.floor(random() * boughCount);
      const boughBaseAngle = (boughIdx / boughCount) * Math.PI * 2 + tier * 0.73;
      const spreadAngle = (random() - 0.5) * (0.44 + local * 0.38);
      theta = boughBaseAngle + spreadAngle;

      const tierH = (tier + 0.15) / tiers;
      const droop = Math.pow(local, 1.55) * (0.068 * (1 - tierH * 0.45));
      h = Math.max(0.0, Math.min(0.995, tierH + (1 - local) * (0.85 / tiers) - droop));

      const envR = maxRadius * Math.pow(1 - tierH, 0.85);
      const scallop = 0.84 + 0.16 * Math.cos(spreadAngle * 4.0);
      r = envR * (0.16 + 0.86 * Math.pow(local, 0.68)) * scallop + (random() - 0.5) * 0.85;

      const tipMix = Math.pow(local, 1.22);
      const bulbRoll = random();
      if (bulbRoll < 0.05) {
        tmpCol.copy(cChampagne).lerp(cWarmGold, random() * 0.45);
        ptSize = 2.6 + random() * 2.4;
      } else if (tipMix > 0.66) {
        tmpCol.copy(cSilverIce).lerp(cFrostWhite, (tipMix - 0.66) / 0.34);
        ptSize = 0.75 + random() * 1.65;
      } else {
        tmpCol.copy(cSapphire).lerp(cGlacialBlue, random() * 0.75).lerp(cSilverIce, tipMix * 0.45);
        ptSize = 0.68 + random() * 1.55;
      }
    } else {
      // Shimmering snow-flocked volume + swirling stardust base disc (part > 0.92 forms the dreamy galaxy base skirt!)
      if (part > 0.91) {
        // Swirling galaxy stardust base halo at foot of tree
        h = random() * 0.035;
        const arm = i % 3;
        const radNorm = Math.pow(random(), 0.58);
        r = 8.0 + radNorm * 27.0;
        theta = radNorm * 3.6 + (arm * Math.PI * 2) / 3 + gauss() * 0.28;
        tmpCol.copy(random() < 0.38 ? cChampagne : random() < 0.72 ? cGlacialBlue : cAuroraTint);
        ptSize = 0.85 + random() * 2.1;
      } else {
        h = Math.pow(random(), 0.88);
        theta = random() * Math.PI * 2;
        r = maxRadius * Math.pow(1 - h, 0.86) * (0.32 + 0.72 * Math.sqrt(random()));
        const roll = random();
        if (roll < 0.16) tmpCol.copy(cAuroraTint);
        else if (roll < 0.36) tmpCol.copy(cChampagne);
        else if (roll < 0.68) tmpCol.copy(cFrostWhite);
        else tmpCol.copy(cGlacialBlue);
        ptSize = random() < 0.045 ? 3.4 + random() * 2.6 : 0.6 + random() * 1.45;
      }
    }

    positions[i * 3] = Math.cos(theta) * r;
    positions[i * 3 + 1] = bottom + h * height;
    positions[i * 3 + 2] = Math.sin(theta) * r;

    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;

    sizes[i] = ptSize;
    seeds[i] = random();

    // True 3D spherical orbit parameters for Expanded Ethereal Ghost-Blue Gravity Core!
    const u = random() * 2 - 1;
    const incl = Math.asin(u);
    const az = random() * Math.PI * 2;
    const sphereR = 14.5 + Math.pow(random(), 0.62) * 44.0;
    const role = random();
    orbits[i * 4] = sphereR;
    orbits[i * 4 + 1] = incl;
    orbits[i * 4 + 2] = az;
    orbits[i * 4 + 3] = role;
  }

  const sharedUniforms = {
    uTime: { value: 0 },
    uFormation: { value: 0 },
    uExpanded: { value: 0 },
    uPixelRatio: { value: renderer.getPixelRatio() },
  };

  const treeGeo = new THREE.BufferGeometry();
  treeGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  treeGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  treeGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  treeGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  treeGeo.setAttribute('aOrbit', new THREE.BufferAttribute(orbits, 4));

  const treeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: sharedUniforms,
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aSeed;
      attribute vec4 aOrbit;

      uniform float uTime;
      uniform float uFormation;
      uniform float uExpanded;
      uniform float uPixelRatio;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float h = clamp((position.y + 33.0) / 66.0, 0.0, 1.0);

        // Helical Contour-Tracing Entrance matching the 4.4-turn volumetric star-trail ribbons
        float waveHead = clamp(uFormation * 1.18, 0.0, 1.18);
        float appear = clamp((waveHead - h * 0.88 - aSeed * 0.05) / 0.25, 0.0, 1.0);
        float ease = 1.0 - pow(1.0 - appear, 3.0);

        float leadH = clamp(h - (1.0 - ease) * 0.26, 0.0, 1.0);
        float contourR = 26.2 * pow(max(0.0, 1.0 - leadH), 0.86) + (aSeed - 0.5) * 3.2 * (1.0 - ease);
        float ribbonIndex = floor(aSeed * 2.0);
        float spiralTheta = leadH * 27.646 + ribbonIndex * 3.14159 + (1.0 - ease) * 3.6 + uTime * 0.3;
        vec3 helixPos = vec3(
          cos(spiralTheta) * contourR,
          -33.0 + leadH * 66.0,
          sin(spiralTheta) * contourR
        );

        vec3 treePos = position;
        treePos.x += sin(uTime * 0.75 + aSeed * 42.0) * 0.14;
        treePos.z += cos(uTime * 0.65 + aSeed * 37.0) * 0.14;
        vec3 gathered = mix(helixPos, treePos, ease);

        // Expanded Mode: True 3D Spherical Vortex pulled gently into Ethereal Ghost-Blue Core!
        float r0 = aOrbit.x;
        float incl = aOrbit.y;
        float az0 = aOrbit.z;
        float role = aOrbit.w;

        vec3 vortexPos;
        float corePull = 0.0;
        float vortexFade = 1.0;

        if (role >= 0.42) {
          float speed = 0.075 + fract(aSeed * 13.7) * 0.095;
          float cycle = fract(aSeed + uTime * speed);
          float pullCurve = pow(cycle, 1.42);
          float curR = mix(r0 * 1.08, 4.6, pullCurve);
          float spin = az0 + uTime * (0.24 + 0.55 * pullCurve) + pullCurve * 6.8;
          float curIncl = incl * (1.0 - pullCurve * 0.44) + sin(spin * 0.5 + aSeed * 6.28) * 0.12;
          float cosI = cos(curIncl);
          vortexPos = vec3(
            curR * cosI * cos(spin),
            curR * sin(curIncl),
            curR * cosI * sin(spin)
          );
          corePull = smoothstep(0.38, 0.95, pullCurve);
          // Smoothly dissolve before stacking in the very center so center NEVER clips to harsh white!
          vortexFade = smoothstep(0.0, 0.14, cycle) * (1.0 - smoothstep(0.76, 0.98, cycle));
        } else {
          float orbitSpin = az0 + uTime * (0.11 + 0.16 * aSeed) * (aSeed > 0.5 ? 1.0 : -1.0);
          float breathe = 1.0 + 0.06 * sin(uTime * 1.0 + aSeed * 18.0);
          float curR = r0 * breathe;
          float curIncl = incl + 0.08 * sin(uTime * 0.42 + aSeed * 12.0);
          float cosI = cos(curIncl);
          vortexPos = vec3(
            curR * cosI * cos(orbitSpin),
            curR * sin(curIncl),
            curR * cosI * sin(orbitSpin)
          );
          corePull = 0.10 + 0.18 * smoothstep(40.0, 16.0, curR);
        }

        float expEase = smoothstep(0.0, 1.0, uExpanded);
        vec3 finalPos = mix(gathered, vortexPos, expEase);

        vec4 mv = modelViewMatrix * vec4(finalPos, 1.0);
        gl_Position = projectionMatrix * mv;

        float twinkle = 0.62 + 0.38 * sin(uTime * (1.5 + aSeed * 3.0) + aSeed * 57.0);
        float entranceSpark = 1.0 + (1.0 - ease) * 0.75 * step(0.01, appear);
        float sizeBoost = mix(entranceSpark, 1.08 + corePull * 0.25, expEase);
        gl_PointSize = clamp(aSize * 0.85 * sizeBoost * uPixelRatio * (138.0 / max(10.0, -mv.z)) * (0.85 + twinkle * 0.24), 0.9, 13.0);

        // Soft Ethereal Ghost-Blue tint as particles converge toward the center core (serene, zero glare!)
        vec3 ghostBlue = vec3(0.56, 0.80, 0.98);
        vec3 entranceCol = mix(aColor, vec3(0.88, 0.92, 1.0), (1.0 - ease) * 0.42);
        vColor = mix(entranceCol, mix(aColor, ghostBlue, corePull * 0.82), expEase);

        float birthAlpha = smoothstep(0.0, 0.14, appear);
        // Slightly gentler overall alpha in expanded mode so overlapping particles stay silky & translucent
        vAlpha = mix(birthAlpha, vortexFade * 0.82, expEase) * twinkle;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec2 p = (gl_PointCoord - 0.5) * 2.0;
        float d = dot(p, p);
        if (d > 1.0) discard;
        float halo = exp(-3.5 * d) * 0.58;
        float core = exp(-18.0 * d) * 0.90;
        gl_FragColor = vec4(vColor * 1.08, min(1.0, (halo + core) * vAlpha));
      }
    `,
  });

  const treePoints = new THREE.Points(treeGeo, treeMat);
  treePoints.frustumCulled = false;
  treeGroup.add(treePoints);

  /* ── 2. Upgraded Star-Trail System: Wide Volumetric 3D Silk Ribbons + Flowing Galaxy Stardust River ── */
  const ribbonUniforms = {
    uTime: sharedUniforms.uTime,
    uFormation: sharedUniforms.uFormation,
    uExpanded: sharedUniforms.uExpanded,
  };

  // 2A. Volumetric 3D Silk Ribbon Strips (wide Gaussian-feathered glowing bands, NEVER 1px lines!)
  const silkRibbonConfigs = [
    { phase: 0, widthBase: 3.4, widthTop: 1.05, tilt: 0.42, c1: '#86d2ff', c2: '#ffe59e' },
    { phase: Math.PI, widthBase: 3.0, widthTop: 0.92, tilt: 0.42, c1: '#d9adff', c2: '#94dbff' },
    // Cross-tilted companion strips so volumetric thickness stays full from any elevation angle
    { phase: 0, widthBase: 2.6, widthTop: 0.82, tilt: 1.25, c1: '#86d2ff', c2: '#ffe59e' },
    { phase: Math.PI, widthBase: 2.3, widthTop: 0.74, tilt: 1.25, c1: '#d9adff', c2: '#94dbff' },
  ];

  const silkRibbonMeshes = [];
  for (const cfg of silkRibbonConfigs) {
    const rGeo = buildVolumetricHelixRibbonGeo({
      turns: HELIX_TURNS,
      phase: cfg.phase,
      segments: 340,
      baseRadius: maxRadius + 1.25,
      height,
      bottom,
      widthBase: cfg.widthBase,
      widthTop: cfg.widthTop,
      tilt: cfg.tilt,
    });
    const rMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: ribbonUniforms.uTime,
        uFormation: ribbonUniforms.uFormation,
        uExpanded: ribbonUniforms.uExpanded,
        uColA: { value: new THREE.Color(cfg.c1) },
        uColB: { value: new THREE.Color(cfg.c2) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uFormation;
        uniform float uExpanded;
        uniform vec3 uColA;
        uniform vec3 uColB;
        varying vec2 vUv;

        void main() {
          // Entrance sweep progress along ribbon length vUv.x (0 = bottom, 1 = top)
          float head = clamp(uFormation * 1.08, 0.0, 1.08);
          if (vUv.x > head) discard;

          // Soft Gaussian volumetric cross-section across ribbon width (zero sharp edges!)
          float distMid = abs(vUv.y - 0.5) * 2.0;
          float softBand = exp(-3.4 * distMid * distMid);
          float silkyCore = exp(-16.0 * distMid * distMid);

          // Traveling meteor pulse & flowing shimmer moving continuously up the star-trail
          float flowWave = 0.55 + 0.45 * sin(vUv.x * 26.0 - uTime * 3.4);
          float flowSpark = pow(0.5 + 0.5 * sin(vUv.x * 52.0 - uTime * 5.2), 4.0);

          // Bright leading comet wake during the 4.4s entrance
          float cometDist = max(0.0, head - vUv.x);
          float entranceComet = exp(-cometDist * 14.0) * (1.0 - smoothstep(0.86, 1.0, uFormation));

          // Smooth taper at very bottom & top ends
          float endFade = smoothstep(0.0, 0.05, vUv.x) * (1.0 - smoothstep(0.93, 1.0, vUv.x));
          float keepTree = pow(1.0 - clamp(uExpanded, 0.0, 1.0), 2.0);

          vec3 col = mix(uColA, uColB, 0.5 + 0.5 * sin(vUv.x * 11.0 - uTime * 1.4));
          col += vec3(0.45, 0.52, 0.65) * entranceComet;

          float alpha = (softBand * 0.16 * flowWave + silkyCore * (0.20 + 0.18 * flowSpark) + softBand * entranceComet * 0.62)
                        * endFade * keepTree;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const rMesh = new THREE.Mesh(rGeo, rMat);
    rMesh.frustumCulled = false;
    ribbonGroup.add(rMesh);
    silkRibbonMeshes.push({ mesh: rMesh, geo: rGeo, mat: rMat });
  }

  // 2B. Dedicated 9,500-Particle Flowing Star-Trail River (宽幅流动星轨粒子河 + 散景光斑)
  // Flows continuously upward along the wide double-helix bands in GPU vertex shader!
  const trailCount = isNarrow() ? 6500 : 9800;
  const trailParams = new Float32Array(trailCount * 4); // x: baseU, y: radialGaussOffset, z: verticalGaussOffset, w: armIndex (0 or 1)
  const trailColors = new Float32Array(trailCount * 3);
  const trailSizes = new Float32Array(trailCount);
  const trailSeeds = new Float32Array(trailCount);
  const dummyTrailPos = new Float32Array(trailCount * 3);

  for (let i = 0; i < trailCount; i++) {
    const baseU = random();
    const arm = i % 2;
    // Wide plush Gaussian cross-section (sigma ~0.95 -> ~3.8 world-unit wide stardust river!)
    const gR = Math.max(-2.6, Math.min(2.6, gauss() * 0.92));
    const gY = Math.max(-2.8, Math.min(2.8, gauss() * 1.05));
    trailParams[i * 4] = baseU;
    trailParams[i * 4 + 1] = gR;
    trailParams[i * 4 + 2] = gY;
    trailParams[i * 4 + 3] = arm;

    // Center of stream glows warm champagne/pearl-white; outer wings shimmer glacial-blue & orchid-violet!
    const centerCloseness = Math.exp(-0.65 * (gR * gR + gY * gY));
    const roll = random();
    if (centerCloseness > 0.62 && roll < 0.58) {
      tmpCol.copy(cFrostWhite).lerp(cChampagne, 0.55);
    } else if (arm === 0) {
      tmpCol.copy(cGlacialBlue).lerp(cChampagne, roll * 0.65);
    } else {
      tmpCol.copy(cAuroraTint).lerp(cSilverIce, roll * 0.7);
    }
    trailColors[i * 3] = tmpCol.r;
    trailColors[i * 3 + 1] = tmpCol.g;
    trailColors[i * 3 + 2] = tmpCol.b;

    // Mix fine stardust with dreamy large bokeh light pearls along the ribbon!
    const bokehRoll = random();
    if (bokehRoll < 0.055) {
      trailSizes[i] = 5.2 + random() * 4.2; // Dreamy soft bokeh orb
    } else if (bokehRoll < 0.22) {
      trailSizes[i] = 2.4 + random() * 2.0; // Medium star pearl
    } else {
      trailSizes[i] = 0.85 + random() * 1.55; // Dense flowing stardust
    }
    trailSeeds[i] = random();
  }

  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(dummyTrailPos, 3));
  trailGeo.setAttribute('aTrail', new THREE.BufferAttribute(trailParams, 4));
  trailGeo.setAttribute('aColor', new THREE.BufferAttribute(trailColors, 3));
  trailGeo.setAttribute('aSize', new THREE.BufferAttribute(trailSizes, 1));
  trailGeo.setAttribute('aSeed', new THREE.BufferAttribute(trailSeeds, 1));

  const trailMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: sharedUniforms,
    vertexShader: `
      attribute vec4 aTrail;
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aSeed;

      uniform float uTime;
      uniform float uFormation;
      uniform float uExpanded;
      uniform float uPixelRatio;

      varying vec3 vColor;
      varying float vAlpha;
      varying float vIsBokeh;

      void main() {
        // Continuous upward flowing motion along the spiral star-trail!
        float flowSpeed = 0.032 + aSeed * 0.024;
        float u = fract(aTrail.x + uTime * flowSpeed);
        float arm = aTrail.w;

        // Entrance sweep gate: particles only shine below the rising comet head
        float head = clamp(uFormation * 1.08, 0.0, 1.08);
        float visibleGate = smoothstep(u - 0.02, u + 0.03, head);

        // Taper band width gracefully toward the tree apex
        float taper = mix(1.18, 0.28, u);
        float baseR = 26.75 * pow(max(0.0, 1.0 - u * 0.97), 0.86) + 0.45;
        float r = max(0.2, baseR + aTrail.y * taper);
        float theta = u * 27.646 + arm * 3.14159 + (aSeed - 0.5) * 0.16;
        float y = -33.0 + u * 66.0 + aTrail.z * taper;

        vec3 ribbonPos = vec3(cos(theta) * r, y, sin(theta) * r);

        // When expanded, the star-trail river seamlessly morphs into 2 grand 3D celestial spiral arms feeding the Ghost-Blue Core!
        float galPull = fract(aTrail.x + uTime * 0.065);
        float galR = mix(54.0, 5.2, pow(galPull, 1.35));
        float galSpin = galPull * 8.5 + arm * 3.14159 + uTime * 0.22;
        float galTilt = sin(galSpin * 0.5) * 0.48 + aTrail.z * 0.12;
        vec3 galaxyArmPos = vec3(
          cos(galTilt) * cos(galSpin) * galR + aTrail.y * 1.8,
          sin(galTilt) * galR + aTrail.z * 1.8,
          cos(galTilt) * sin(galSpin) * galR
        );

        float expEase = smoothstep(0.0, 1.0, uExpanded);
        vec3 p = mix(ribbonPos, galaxyArmPos, expEase);

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;

        float twinkle = 0.65 + 0.35 * sin(uTime * (2.0 + aSeed * 3.5) + aSeed * 45.0);
        float cometBoost = exp(-max(0.0, head - u) * 16.0) * (1.0 - smoothstep(0.86, 1.0, uFormation));
        float endFade = smoothstep(0.0, 0.05, u) * (1.0 - smoothstep(0.94, 1.0, u));
        float galFade = smoothstep(0.0, 0.12, galPull) * (1.0 - smoothstep(0.78, 0.98, galPull));

        vIsBokeh = step(4.8, aSize);
        float sizeScale = 1.0 + cometBoost * 0.65;
        gl_PointSize = clamp(aSize * sizeScale * uPixelRatio * (142.0 / max(10.0, -mv.z)), 1.0, 22.0);

        vec3 ghostBlue = vec3(0.58, 0.82, 1.0);
        vColor = mix(aColor + vec3(0.35) * cometBoost, mix(aColor, ghostBlue, galPull * 0.78), expEase);

        float treeAlpha = visibleGate * endFade * (0.72 + cometBoost * 0.5);
        // Bokeh orbs are softer & dreamier so they look like real optical out-of-focus fairy lights
        float bokehSoft = mix(0.88, 0.42, vIsBokeh);
        vAlpha = mix(treeAlpha, galFade * 0.72, expEase) * twinkle * bokehSoft;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      varying float vIsBokeh;
      void main() {
        vec2 p = (gl_PointCoord - 0.5) * 2.0;
        float d = dot(p, p);
        if (d > 1.0) discard;
        // Soft dreamy bokeh disc for large pearls; crisp starlight core + halo for fine stardust
        float bokehShape = exp(-2.4 * d) * (1.0 - smoothstep(0.75, 1.0, d));
        float starShape = exp(-3.4 * d) * 0.55 + exp(-18.0 * d) * 0.92;
        float shape = mix(starShape, bokehShape, vIsBokeh);
        gl_FragColor = vec4(vColor, min(1.0, shape * vAlpha));
      }
    `,
  });

  const trailPoints = new THREE.Points(trailGeo, trailMat);
  trailPoints.frustumCulled = false;
  ribbonGroup.add(trailPoints);

  // Soft glowing textures
  const etherealBlueGlowTex = makeCanvasTexture((ctx, s) => {
    const c = s / 2;
    const g = ctx.createRadialGradient(c, c, 0, c, c, c);
    g.addColorStop(0, 'rgba(196, 232, 255, 0.88)');
    g.addColorStop(0.22, 'rgba(116, 184, 255, 0.52)');
    g.addColorStop(0.52, 'rgba(84, 126, 238, 0.18)');
    g.addColorStop(0.80, 'rgba(114, 88, 224, 0.05)');
    g.addColorStop(1, 'rgba(50, 40, 140, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  }, 256);

  const iceGlowTex = makeCanvasTexture((ctx, s) => {
    const c = s / 2;
    const g = ctx.createRadialGradient(c, c, 0, c, c, c);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    g.addColorStop(0.18, 'rgba(182, 234, 255, 0.78)');
    g.addColorStop(0.45, 'rgba(92, 184, 255, 0.26)');
    g.addColorStop(0.78, 'rgba(148, 96, 255, 0.07)');
    g.addColorStop(1, 'rgba(60, 40, 180, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  }, 256);

  // 2C. Soft wide comet head blooms leading the 2 main volumetric ribbons during entrance
  const cometHeads = [0, Math.PI].map((phase, k) => {
    const mat = new THREE.SpriteMaterial({
      map: k === 0 ? iceGlowTex : etherealBlueGlowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(13, 13, 1);
    ribbonGroup.add(sprite);
    return { sprite, mat, phase };
  });

  /* ── 3. Warm Champagne-Gold 5-Pointed Star Crown (Photo 2 & Photo 3) ── */
  const goldStarTex = makeCanvasTexture((ctx, size) => {
    const c = size / 2;
    const halo = ctx.createRadialGradient(c, c, 0, c, c, c);
    halo.addColorStop(0, 'rgba(255, 254, 240, 1)');
    halo.addColorStop(0.10, 'rgba(255, 232, 146, 0.90)');
    halo.addColorStop(0.28, 'rgba(255, 198, 76, 0.38)');
    halo.addColorStop(0.58, 'rgba(180, 160, 255, 0.08)');
    halo.addColorStop(1, 'rgba(255, 180, 60, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(c, c);
    for (let i = 0; i < 10; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 5);
      const len = i % 2 === 0 ? c * 0.90 : c * 0.50;
      const lg = ctx.createLinearGradient(0, 0, 0, -len);
      lg.addColorStop(0, 'rgba(255, 252, 224, 0.92)');
      lg.addColorStop(0.35, 'rgba(255, 214, 108, 0.44)');
      lg.addColorStop(1, 'rgba(255, 200, 80, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(-3.8, 0);
      ctx.lineTo(0, -len);
      ctx.lineTo(3.8, 0);
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = '#fff9df';
    ctx.shadowColor = '#ffd25a';
    ctx.shadowBlur = 22;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? 56 : 23;
      const x = Math.cos(a) * rad;
      const y = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }, 512);

  const starMat = new THREE.SpriteMaterial({
    map: goldStarTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    opacity: 0,
  });
  const topStar = new THREE.Sprite(starMat);
  topStar.position.set(0, bottom + height + 3.2, 0);
  topStar.scale.set(24, 24, 1);
  treeGroup.add(topStar);

  const baseGlowMat = new THREE.SpriteMaterial({
    map: etherealBlueGlowTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.28,
  });
  const baseGlow = new THREE.Sprite(baseGlowMat);
  baseGlow.position.set(0, bottom - 1, 0);
  baseGlow.scale.set(66, 14, 1);
  treeGroup.add(baseGlow);

  /* ── 4. Eye-Soothing Ethereal Ghost-Blue (淡淡幽蓝 · 月光冰魄) Central Gravity Core ── */
  const coreShaderUniforms = {
    uTime: { value: 0 },
    uIntensity: { value: 0 },
  };
  const coreSphereGeo = new THREE.SphereGeometry(5.0, 48, 48);
  // Uses NormalBlending + translucent bioluminescent Fresnel mist so it NEVER clips to glaring white!
  const coreSphereMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: coreShaderUniforms,
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vPos;
      void main() {
        vPos = position;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vPos;
      void main() {
        float ndv = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
        // Slow dreamy bioluminescent ripple inside the ghost-blue pearl
        float ripple = 0.5 + 0.5 * sin(vPos.x * 1.05 - uTime * 1.5) * cos(vPos.y * 1.15 + uTime * 1.2) * cos(vPos.z * 0.9 - uTime * 1.1);

        // Soft moonlight ice-cyan heart -> serene ghost-blue body -> deep periwinkle-indigo mist edge
        vec3 heartCol = vec3(0.72, 0.90, 1.00);   // Soft moonlight ice-blue (never harsh 1.0 white!)
        vec3 midCol   = vec3(0.34, 0.64, 0.95);   // Ethereal ghost cerulean
        vec3 rimCol   = vec3(0.32, 0.38, 0.84);   // Soft twilight periwinkle

        vec3 col = mix(rimCol, mix(midCol, heartCol, pow(ndv, 1.85)), pow(ndv, 0.85));
        col += vec3(0.05, 0.11, 0.18) * ripple;

        // Soft feathered sphere edge so it floats like a translucent spirit mist orb
        float softEdge = smoothstep(0.0, 0.55, ndv);
        float alpha = softEdge * (0.34 + 0.36 * pow(ndv, 1.2)) * uIntensity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const coreSphere = new THREE.Mesh(coreSphereGeo, coreSphereMat);
  coreGroup.add(coreSphere);

  // Whisper-soft outer ghost-blue mist aura (gentle opacity 0.34 max — zero glare!)
  const coreCoronaMat = new THREE.SpriteMaterial({
    map: etherealBlueGlowTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    opacity: 0,
  });
  const coreCorona = new THREE.Sprite(coreCoronaMat);
  coreCorona.scale.set(34, 34, 1);
  coreGroup.add(coreCorona);

  // Two delicate translucent ghost-blue & periwinkle orbital mist rings
  const ringMat1 = new THREE.MeshBasicMaterial({
    color: 0x82c6ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(9.0, 0.10, 12, 96), ringMat1);
  ring1.rotation.set(Math.PI * 0.38, 0.2, 0);
  coreGroup.add(ring1);

  const ringMat2 = new THREE.MeshBasicMaterial({
    color: 0xa799ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(12.4, 0.075, 12, 96), ringMat2);
  ring2.rotation.set(-Math.PI * 0.34, -0.35, 0.4);
  coreGroup.add(ring2);

  /* ── 4B. 3D Flat Snowfield Ground Plain (显现完整后展开的雪地平地场景 + 冰晶微闪) ── */
  const snowPlaneUniforms = {
    uTime: { value: 0 },
    uReveal: { value: 0 },
  };
  const snowPlaneGeo = new THREE.PlaneGeometry(250, 150, 72, 48);
  snowPlaneGeo.rotateX(-Math.PI / 2);
  const spAttr = snowPlaneGeo.attributes.position;
  for (let i = 0; i < spAttr.count; i++) {
    const px = spAttr.getX(i);
    const pz = spAttr.getZ(i);
    const drift =
      Math.sin(px * 0.055 + pz * 0.04) * 0.42 +
      Math.cos(px * 0.11 - pz * 0.09) * 0.18;
    spAttr.setY(i, drift);
  }
  snowPlaneGeo.computeVertexNormals();

  const snowPlaneMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: snowPlaneUniforms,
    vertexShader: `
      varying vec3 vLocalPos;
      varying vec3 vNormal;
      void main() {
        vLocalPos = position;
        vNormal = normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uReveal;
      varying vec3 vLocalPos;
      varying vec3 vNormal;

      void main() {
        vec2 xz = vLocalPos.xz;
        float distTree = length(xz * vec2(0.75, 1.15));
        float fieldMask = exp(-pow(distTree / 74.0, 2.15));
        if (fieldMask < 0.006 || uReveal < 0.005) discard;

        float ridge = 0.5 + 0.5 * vNormal.x * 2.2 + 0.5 * sin(xz.x * 0.14 + xz.y * 0.18);
        vec3 deepSnow = vec3(0.14, 0.13, 0.29);
        vec3 frostSnow = vec3(0.62, 0.73, 0.94);
        vec3 col = mix(deepSnow, frostSnow, clamp(0.28 + 0.34 * ridge, 0.0, 1.0));

        // Luminous ice-blue & pearl reflection cast by the monumental Christmas tree onto the snow
        float treePool = exp(-pow(length(xz) / 29.0, 1.65));
        col += vec3(0.32, 0.60, 0.96) * treePool * 0.68;

        // Warm golden-amber streetlamp light pool on the right snowfield where the couple stands
        vec2 lampXZ = xz - vec2(31.0, 6.0);
        float lampPool = exp(-pow(length(lampXZ * vec2(0.85, 1.25)) / 15.5, 1.7));
        float lampFlicker = 0.95 + 0.05 * sin(uTime * 3.1);
        col += vec3(1.00, 0.76, 0.36) * lampPool * 0.62 * lampFlicker;

        float glint = pow(0.5 + 0.5 * sin(xz.x * 3.7 + uTime * 1.4) * cos(xz.y * 4.1 - uTime * 1.1), 16.0);
        col += vec3(0.55, 0.72, 1.0) * glint * 0.35;

        float waveMask = smoothstep(distTree / 88.0 - 0.15, distTree / 88.0 + 0.22, uReveal * 1.18);
        float alpha = fieldMask * waveMask * uReveal * 0.84;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const snowPlaneMesh = new THREE.Mesh(snowPlaneGeo, snowPlaneMat);
  snowPlaneMesh.position.set(0, bottom - 0.65, 0);
  snowFieldGroup.add(snowPlaneMesh);

  const groundSparkCount = isNarrow() ? 900 : 1600;
  const gsPos = new Float32Array(groundSparkCount * 3);
  for (let i = 0; i < groundSparkCount; i++) {
    const a = random() * Math.PI * 2;
    const r = Math.pow(random(), 0.58) * 76;
    gsPos[i * 3] = Math.cos(a) * r * 1.18;
    gsPos[i * 3 + 1] = bottom - 0.35 + (random() - 0.5) * 0.45;
    gsPos[i * 3 + 2] = Math.sin(a) * r * 0.78;
  }
  const groundSparkGeo = new THREE.BufferGeometry();
  groundSparkGeo.setAttribute('position', new THREE.BufferAttribute(gsPos, 3));
  const groundSparkMat = new THREE.PointsMaterial({
    color: 0xe6f3ff,
    size: 1.05,
    map: iceGlowTex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const groundSparks = new THREE.Points(groundSparkGeo, groundSparkMat);
  snowFieldGroup.add(groundSparks);

  /* ── 5. 3D Falling Snow Motes Drifting Inside WebGL Depth ── */
  const snowCount = isNarrow() ? 650 : 1150;
  const snowPos = new Float32Array(snowCount * 3);
  const snowVel = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i++) {
    snowPos[i * 3] = (random() - 0.5) * 155;
    snowPos[i * 3 + 1] = (random() - 0.5) * 110;
    snowPos[i * 3 + 2] = (random() - 0.5) * 100;
    snowVel[i * 3] = (random() - 0.5) * 2.2;
    snowVel[i * 3 + 1] = -(4.8 + random() * 6.8);
    snowVel[i * 3 + 2] = random() * Math.PI * 2;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowMat = new THREE.PointsMaterial({
    color: 0xf4f9ff,
    size: 1.55,
    map: iceGlowTex,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowGroup.add(snowPoints);

  /* ── 6. Hanging Van Cleef & Arpels Miniature Alhambra Locket Pendants ── */
  let photos = [];
  let photoGeneration = 0;
  const inverseRotation = new THREE.Quaternion();
  const photoFacing = new THREE.Quaternion();
  const worldCameraQuaternion = new THREE.Quaternion();

  function disposePhoto(item) {
    photoGroup.remove(item.group);
    item.group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        obj.material.map?.dispose();
        obj.material.dispose();
      }
    });
  }

  function setPhotos(items = []) {
    const gen = ++photoGeneration;
    photos.forEach(disposePhoto);
    photos = [];
    const valid = items.filter((p) => p && typeof p.src === 'string');
    valid.forEach((photo, index) => {
      const group = new THREE.Group();
      group.userData.photo = photo;
      group.visible = false;
      photoGroup.add(group);
      const item = { group, photo, index, loaded: false };
      photos.push(item);

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (destroyed || gen !== photoGeneration) return;
        const medallionTex = createAlhambraMedallionTexture(img, index);
        medallionTex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        const mesh = new THREE.Mesh(
          new THREE.PlaneGeometry(6.8, 6.8),
          new THREE.MeshBasicMaterial({
            map: medallionTex,
            transparent: true,
            side: THREE.DoubleSide,
            depthWrite: false,
            alphaTest: 0.05,
          }),
        );
        mesh.userData.photo = photo;
        group.add(mesh);

        const aura = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: etherealBlueGlowTex,
            transparent: true,
            opacity: 0.28,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        aura.scale.set(9.0, 9.0, 1);
        aura.position.z = -0.1;
        group.add(aura);

        item.loaded = true;
      };
      img.onerror = () => {
        if (gen === photoGeneration && !destroyed) options.onPhotoError?.(photo);
      };
      img.src = photo.src;
    });
  }

  /* ── Layout, Camera & 360° Free Orbit Controls ── */
  let width = 1;
  let viewportHeight = 1;
  let viewWidth = 1;
  let viewHeight = 1;
  let targetScale = 0.85;
  const layoutTarget = new THREE.Vector3();

  let formation = 0;
  let formationStart = performance.now();
  let expansion = 0;
  let groundReveal = 0;
  let elapsed = 0;
  let rafId = 0;
  let lastTime = 0;
  let rotationY = 0;
  let rotationX = 0.04;
  let ribbonSpinOffset = 0;
  let velY = 0;
  let velX = 0;

  const projTop = new THREE.Vector3();
  const projBase = new THREE.Vector3();
  const projRight = new THREE.Vector3();

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const pointers = new Map();
  let moved = false;
  let pinchStart = null;
  let lastWheel = 0;

  function recalculateLayout() {
    const mobile = width < 700;
    if (expanded) {
      targetScale = Math.min(mobile ? 0.72 : 0.90, viewWidth / 58);
      layoutTarget.set(0, -viewHeight * 0.01, 0);
    } else {
      // Monumental, grand Christmas tree scale (~76% of screen height!), gently offset slightly left
      // so the 1/6-scale couple & 1/4-scale streetlamp stand harmoniously on the right snowfield!
      targetScale = Math.min(mobile ? 0.96 : 1.12, viewWidth / 45);
      layoutTarget.set(mobile ? -viewWidth * 0.075 : -viewWidth * 0.055, viewHeight * 0.052, 0);
    }
  }

  function resize() {
    if (destroyed) return;
    width = Math.max(1, container.clientWidth || window.innerWidth);
    viewportHeight = Math.max(1, container.clientHeight || window.innerHeight);
    camera.aspect = width / viewportHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(width, viewportHeight, false);
    viewHeight = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * camera.position.z;
    viewWidth = viewHeight * camera.aspect;
    recalculateLayout();
  }

  function replayEntrance() {
    formation = 0;
    groundReveal = 0;
    formationStart = performance.now();
    if (expanded) setExpanded(false);
    recalculateLayout();
  }

  function setMode(nextMode, { animate = true } = {}) {
    mode = nextMode;
    if (animate) replayEntrance();
    else {
      formation = 1;
      groundReveal = 1;
    }
    recalculateLayout();
    canvas.style.cursor = 'grab';
  }

  function setExpanded(value) {
    const next = Boolean(value);
    if (expanded === next) return;
    expanded = next;
    if (expanded && formation < 0.95) formation = 1;
    recalculateLayout();
    options.onExpandedChange?.(expanded);
  }

  function getPhotoAt(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(photoGroup.children, true);
    const hit = hits.find((h) => h.object.userData.photo && h.object.parent?.visible);
    return hit?.object.userData.photo || null;
  }

  function onPointerDown(e) {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY });
    moved = false;
    velY = 0;
    velX = 0;
    if (pointers.size > 1) moved = true;
    canvas.setPointerCapture?.(e.pointerId);
    canvas.style.cursor = 'grabbing';
  }

  function onPointerMove(e) {
    const prev = pointers.get(e.pointerId);
    if (!prev) {
      canvas.style.cursor = getPhotoAt(e) ? 'pointer' : 'grab';
      return;
    }
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    if (Math.hypot(e.clientX - prev.startX, e.clientY - prev.startY) > 6) moved = true;
    prev.x = e.clientX;
    prev.y = e.clientY;

    if (pointers.size === 1) {
      velY = dx * 0.0048;
      velX = dy * 0.0022;
      rotationY += dx * 0.0085;
      const pitchLimit = expanded ? 0.78 : 0.34;
      rotationX = THREE.MathUtils.clamp(rotationX + dy * 0.0042, -pitchLimit, pitchLimit);
    } else if (pointers.size === 2) {
      const [a, b] = Array.from(pointers.values());
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchStart === null) pinchStart = dist;
      if (dist - pinchStart > 16) { setExpanded(true); pinchStart = dist; }
      if (dist - pinchStart < -16) { setExpanded(false); pinchStart = dist; }
      moved = true;
    }
  }

  function onPointerUp(e) {
    if (!pointers.has(e.pointerId)) return;
    const canTap = !moved && pointers.size === 1;
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinchStart = null;
    if (canTap) {
      const photo = getPhotoAt(e);
      if (photo) options.onPhotoClick?.(photo);
    }
    canvas.style.cursor = 'grab';
  }

  function onPointerCancel(e) {
    pointers.delete(e.pointerId);
    pinchStart = null;
    moved = true;
    canvas.style.cursor = 'grab';
  }

  function onWheel(e) {
    if (Math.abs(e.deltaY) < 2) return;
    e.preventDefault();
    const now = performance.now();
    if (now - lastWheel < 280) return;
    lastWheel = now;
    setExpanded(e.deltaY > 0);
  }

  const listeners = [
    ['pointerdown', onPointerDown],
    ['pointermove', onPointerMove],
    ['pointerup', onPointerUp],
    ['pointercancel', onPointerCancel],
    ['wheel', onWheel, { passive: false }],
  ];
  listeners.forEach(([ev, fn, opts]) => canvas.addEventListener(ev, fn, opts));

  function updatePhotos(dt) {
    const total = photos.length;
    camera.getWorldQuaternion(worldCameraQuaternion);
    layout.getWorldQuaternion(inverseRotation).invert();
    photoFacing.copy(inverseRotation).multiply(worldCameraQuaternion);
    const smooth = 1 - Math.exp(-dt * 4.5);
    const formReveal = THREE.MathUtils.smoothstep(formation, 0.72, 0.99);

    photos.forEach((item, index) => {
      if (!item.loaded) return;
      const group = item.group;
      group.visible = formReveal > 0.02;
      if (!group.visible) return;

      const norm = total <= 1 ? 0.44 : (index + 0.5) / total;
      const h = 0.16 + norm * 0.58;
      const a = index * 2.399963 + 0.5;
      const r = maxRadius * Math.pow(1 - h, 0.86) * 1.06;
      const closedPos = new THREE.Vector3(
        Math.cos(a) * r,
        bottom + height * h,
        Math.sin(a) * r,
      ).applyEuler(treeGroup.rotation);

      const orbitAngle = (index / Math.max(1, total)) * Math.PI * 2 + elapsed * 0.14;
      const elev = Math.sin(index * 1.9 + 0.4) * 0.55;
      const orbitR = 23 + (index % 3) * 6.5;
      const expandedPos = new THREE.Vector3(
        Math.cos(elev) * Math.cos(orbitAngle) * orbitR,
        Math.sin(elev) * orbitR,
        Math.cos(elev) * Math.sin(orbitAngle) * orbitR,
      ).applyEuler(treeGroup.rotation);

      const target = new THREE.Vector3().lerpVectors(closedPos, expandedPos, expansion);
      target.y += Math.sin(elapsed * 1.3 + index * 1.7) * 0.45;

      if (!group.userData.init) {
        group.position.copy(target);
        group.userData.init = true;
      }
      group.position.lerp(target, smooth);
      group.quaternion.copy(photoFacing);
      group.rotateZ(Math.sin(elapsed * 1.1 + index * 2.1) * 0.045);

      const baseScale = THREE.MathUtils.lerp(0.84, width < 700 ? 1.05 : 1.18, expansion) * formReveal;
      group.scale.setScalar(Math.max(0.001, baseScale));
    });
  }

  function render(now) {
    if (destroyed) return;
    rafId = requestAnimationFrame(render);
    const dt = Math.min(0.05, lastTime ? (now - lastTime) / 1000 : 0.016);
    lastTime = now;
    if (paused || document.hidden) return;
    elapsed += dt;

    if (formation < 1) {
      formation = Math.min(1, (now - formationStart) / 4400);
    }
    expansion = THREE.MathUtils.damp(expansion, expanded ? 1 : 0, 2.5, dt);

    const smooth = 1 - Math.exp(-dt * 3.8);
    layout.position.lerp(layoutTarget, smooth);
    const curScale = THREE.MathUtils.lerp(layout.scale.x, targetScale, smooth);
    layout.scale.setScalar(curScale);

    if (!pointers.size) {
      rotationY += (expanded ? 0.075 : 0.13) * dt + velY;
      velY *= Math.exp(-dt * 5.8);
      velX *= Math.exp(-dt * 5.8);
      rotationX = THREE.MathUtils.damp(rotationX, expanded ? 0.12 : 0.04, 2.2, dt);
    }

    // Xiaohongshu electronic Christmas tree signature: star-trail galaxy ribbons slowly glide
    // with a gentle differential rotation relative to the frosted tree boughs!
    ribbonSpinOffset -= dt * 0.18 * (1 - expansion);

    treeGroup.rotation.set(rotationX, rotationY, 0);
    ribbonGroup.rotation.set(rotationX, rotationY + ribbonSpinOffset, 0);
    coreGroup.rotation.set(rotationX, rotationY * 0.65, 0);

    sharedUniforms.uTime.value = elapsed;
    sharedUniforms.uFormation.value = formation;
    sharedUniforms.uExpanded.value = expansion;

    // Update leading entrance comet heads along the 2 plush volumetric star-trail ribbons
    const headU = THREE.MathUtils.clamp(formation * 1.08, 0, 1);
    const cometFade = (1 - THREE.MathUtils.smoothstep(formation, 0.85, 1.0)) * Math.pow(1 - expansion, 2);
    for (let k = 0; k < cometHeads.length; k++) {
      const ch = cometHeads[k];
      const theta = headU * Math.PI * 2 * HELIX_TURNS + ch.phase;
      const r = (maxRadius + 1.25) * Math.pow(1 - headU * 0.97, 0.86) + 0.45;
      ch.sprite.position.set(Math.cos(theta) * r, bottom + headU * height, Math.sin(theta) * r);
      ch.mat.opacity = cometFade * 0.88;
      const hs = 12.5 + Math.sin(elapsed * 8 + k) * 1.6;
      ch.sprite.scale.set(hs, hs, 1);
    }

    // Golden 5-pointed star crown at tree apex
    const starBorn = THREE.MathUtils.smoothstep(formation, 0.74, 0.98);
    const starFlare = 1 + Math.sin(starBorn * Math.PI) * 0.42 + Math.sin(elapsed * 1.8) * 0.045;
    starMat.opacity = starBorn * (1 - expansion * 0.94);
    topStar.scale.set(24 * starFlare * Math.max(0.01, starBorn), 24 * starFlare * Math.max(0.01, starBorn), 1);
    baseGlowMat.opacity = 0.28 * Math.min(1, formation * 2.2) * Math.pow(1 - expansion, 2);

    // ── Serene Ethereal Ghost-Blue Central Gravity Core (淡淡幽蓝色柔和星核，绝不刺眼!) ──
    const coreVis = THREE.MathUtils.smoothstep(expansion, 0.08, 0.92);
    const corePulse = 1 + Math.sin(elapsed * 1.8) * 0.04;
    coreGroup.visible = coreVis > 0.01;
    if (coreGroup.visible) {
      coreShaderUniforms.uTime.value = elapsed;
      coreShaderUniforms.uIntensity.value = coreVis;
      coreSphere.scale.setScalar(coreVis * corePulse);
      // Gentle, eye-soothing mist halo (0.36 opacity max — zero blown-out white center!)
      coreCoronaMat.opacity = coreVis * (0.34 + 0.05 * Math.sin(elapsed * 1.6));
      coreCorona.scale.setScalar(32 * coreVis * corePulse);
      ringMat1.opacity = coreVis * 0.25;
      ringMat2.opacity = coreVis * 0.18;
      ring1.rotation.z = elapsed * 0.36;
      ring2.rotation.z = -elapsed * 0.26;
      etherealLight.intensity = coreVis * 2.2;
    }

    // 3D WebGL falling snow
    const sp = snowGeo.getAttribute('position');
    for (let i = 0; i < snowCount; i++) {
      let sx = sp.getX(i) + (snowVel[i * 3] + Math.sin(elapsed * 0.7 + snowVel[i * 3 + 2]) * 1.4) * dt;
      let sy = sp.getY(i) + snowVel[i * 3 + 1] * dt;
      if (sy < -55) {
        sy = 55;
        sx = ((Math.sin(i * 12.9898 + elapsed) * 43758.5453) % 1) * 140 - 70;
      }
      sp.setXY(i, sx, sy);
    }
    sp.needsUpdate = true;

    // ── Snowfield Flat Ground & Live 1/6 Couple / 1/4 Streetlamp Metric Projection ──
    const wantGround = formation >= 0.96 && !expanded ? 1 : 0;
    groundReveal = THREE.MathUtils.damp(groundReveal, wantGround, wantGround ? 2.6 : 4.5, dt);
    snowFieldGroup.visible = groundReveal > 0.005;
    if (snowFieldGroup.visible) {
      snowFieldGroup.rotation.set(rotationX * 0.45, 0, 0);
      snowPlaneUniforms.uTime.value = elapsed;
      snowPlaneUniforms.uReveal.value = groundReveal;
      groundSparkMat.opacity = groundReveal * 0.55;
    }

    updatePhotos(dt);
    renderer.render(scene, camera);

    if (options.onSnowSceneFrame) {
      projTop.set(0, bottom + height + 3.2, 0).applyMatrix4(layout.matrixWorld).project(camera);
      projBase.set(0, bottom - 0.5, 0).applyMatrix4(layout.matrixWorld).project(camera);
      projRight.set(maxRadius * 0.94, bottom - 0.5, 0).applyMatrix4(layout.matrixWorld).project(camera);

      const topY = ((1 - projTop.y) * 0.5) * viewportHeight;
      const baseY = ((1 - projBase.y) * 0.5) * viewportHeight;
      const rightX = ((projRight.x + 1) * 0.5) * width;
      const treeHeightPx = Math.max(180, baseY - topY);
      const groundBottomPx = Math.max(58, viewportHeight - baseY);

      options.onSnowSceneFrame({
        ready: wantGround === 1,
        reveal: groundReveal,
        treeHeightPx,
        groundBottomPx,
        treeRightPx: rightX,
        viewportWidth: width,
      });
    }
  }

  resize();
  layout.position.copy(layoutTarget);
  layout.scale.setScalar(targetScale);
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  ro?.observe(container);
  window.addEventListener('resize', resize);
  rafId = requestAnimationFrame(render);

  return {
    setMode,
    setExpanded,
    toggleExpanded: () => setExpanded(!expanded),
    replayEntrance,
    setPhotos,
    resize,
    setPaused(v) {
      paused = Boolean(v);
      if (!paused) {
        lastTime = 0;
        resize();
      }
    },
    getState: () => ({
      mode,
      expanded,
      paused,
      formation: Number(formation.toFixed(3)),
      expansion: Number(expansion.toFixed(3)),
      photoCount: photos.length,
      particleCount: count + trailCount,
      webgl: true,
    }),
    destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', resize);
      listeners.forEach(([ev, fn, opts]) => canvas.removeEventListener(ev, fn, opts));
      photos.forEach(disposePhoto);
      silkRibbonMeshes.forEach((r) => {
        r.geo.dispose();
        r.mat.dispose();
      });
      trailGeo.dispose();
      trailMat.dispose();
      treeGeo.dispose();
      treeMat.dispose();
      coreSphereGeo.dispose();
      coreSphereMat.dispose();
      snowPlaneGeo.dispose();
      snowPlaneMat.dispose();
      groundSparkGeo.dispose();
      groundSparkMat.dispose();
      snowGeo.dispose();
      snowMat.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
