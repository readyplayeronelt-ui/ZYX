/**
 * Upgraded 3D Frost-Silver / Glacial-Sapphire / Champagne-Gold Christmas Tree:
 *  - Helical contour-tracing comet ribbon entrance that sweeps upward and crystallizes the tree
 *  - Sculpted tiered snow-frosted pine silhouette matching reference photos 1, 2 & 3
 *  - Expanded mode: Radiant central Warm Yellow-Gold Light Core pulling surrounding 3D spherical
 *    light particles inward along continuous gravitational spiral trajectories (true 3D sphere!)
 *  - Hanging ornaments crafted as miniature Van Cleef & Arpels vintage Alhambra jeweled lockets
 *  - Real 3D falling snow motes drifting through the tree volume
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
  const cy = size / 2 + 16;

  // Helper: trace an Alhambra scalloped quatrefoil (four-leaf clover) path
  function traceAlhambra(r) {
    ctx.beginPath();
    const lobes = 4;
    const steps = 160;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      // Classic rounded Alhambra quatrefoil contour
      const rad = r * (0.82 + 0.18 * Math.pow(Math.abs(Math.cos(2 * a)), 0.72) + 0.08 * Math.cos(4 * a));
      const x = cx + Math.cos(a) * rad;
      const y = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  // Fine antique gold chain & bail clasp at top
  ctx.save();
  const chainGrad = ctx.createLinearGradient(cx - 20, 0, cx + 20, 90);
  chainGrad.addColorStop(0, '#fff2c2');
  chainGrad.addColorStop(0.5, '#d4a648');
  chainGrad.addColorStop(1, '#8c6420');
  ctx.strokeStyle = chainGrad;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 42, 0);
  ctx.quadraticCurveTo(cx - 10, 46, cx, 78);
  ctx.quadraticCurveTo(cx + 10, 46, cx + 42, 0);
  ctx.stroke();

  // Ornate gold bail ring
  ctx.fillStyle = chainGrad;
  ctx.beginPath();
  ctx.ellipse(cx, 76, 12, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff5d1';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Outer antique brushed gold bevel backing
  ctx.save();
  ctx.shadowColor = 'rgba(255, 214, 118, 0.55)';
  ctx.shadowBlur = 22;
  traceAlhambra(214);
  const goldGrad = ctx.createLinearGradient(cx - 200, cy - 200, cx + 200, cy + 200);
  goldGrad.addColorStop(0, '#fff4cf');
  goldGrad.addColorStop(0.28, '#e8bf68');
  goldGrad.addColorStop(0.55, '#b68630');
  goldGrad.addColorStop(0.8, '#f0cc7a');
  goldGrad.addColorStop(1, '#8a5f1a');
  ctx.fillStyle = goldGrad;
  ctx.fill();
  ctx.restore();

  // Signature Van Cleef Perlée gold bead rim around the quatrefoil
  const beadCount = 44;
  for (let i = 0; i < beadCount; i++) {
    const a = (i / beadCount) * Math.PI * 2;
    const r = 205 * (0.82 + 0.18 * Math.pow(Math.abs(Math.cos(2 * a)), 0.72) + 0.08 * Math.cos(4 * a));
    const bx = cx + Math.cos(a) * r;
    const by = cy + Math.sin(a) * r;
    const bg = ctx.createRadialGradient(bx - 3, by - 3, 1, bx, by, 10);
    bg.addColorStop(0, '#fffbe6');
    bg.addColorStop(0.45, '#e8bf66');
    bg.addColorStop(1, '#7c5516');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(bx, by, 9.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Recessed inner antique gold frame
  traceAlhambra(186);
  ctx.fillStyle = '#382714';
  ctx.fill();

  // Clipped photo inside the Alhambra crystal window (cover-fit cleanly)
  ctx.save();
  traceAlhambra(178);
  ctx.clip();
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const box = 370;
  const scale = Math.max(box / iw, box / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);

  // Subtle domed crystal sheen highlight
  const glass = ctx.createLinearGradient(cx - 160, cy - 170, cx + 110, cy + 120);
  glass.addColorStop(0, 'rgba(255, 252, 238, 0.24)');
  glass.addColorStop(0.35, 'rgba(255, 255, 255, 0.04)');
  glass.addColorStop(0.7, 'rgba(255, 240, 210, 0)');
  glass.addColorStop(1, 'rgba(30, 18, 8, 0.18)');
  ctx.fillStyle = glass;
  ctx.fillRect(cx - 210, cy - 210, 420, 420);
  ctx.restore();

  // Inner fine gold bezel ring
  traceAlhambra(178);
  ctx.strokeStyle = '#f8df9c';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Four cardinal vintage gemstones (emerald / sapphire / amethyst / ruby) at clover cusps
  const gemPalettes = [
    ['#b8ffdd', '#1fa66b', '#09422a'], // Emerald
    ['#c6e6ff', '#2c78e4', '#0d2666'], // Sapphire
    ['#f3d1ff', '#9c4ce8', '#3c136b'], // Amethyst
    ['#ffd4e2', '#d43d6e', '#590d28'], // Ruby
  ];
  const [gHi, gMid, gLo] = gemPalettes[gemIndex % gemPalettes.length];
  for (let k = 0; k < 4; k++) {
    const a = k * (Math.PI / 2) + Math.PI / 4;
    const gr = 172;
    const gx = cx + Math.cos(a) * gr;
    const gy = cy + Math.sin(a) * gr;
    ctx.beginPath();
    ctx.arc(gx, gy, 13.5, 0, Math.PI * 2);
    ctx.fillStyle = '#e7be66';
    ctx.fill();
    const gg = ctx.createRadialGradient(gx - 3, gy - 3, 1, gx, gy, 10);
    gg.addColorStop(0, gHi);
    gg.addColorStop(0.45, gMid);
    gg.addColorStop(1, gLo);
    ctx.beginPath();
    ctx.arc(gx, gy, 10, 0, Math.PI * 2);
    ctx.fillStyle = gg;
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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
  const treeGroup = new THREE.Group();
  const coreGroup = new THREE.Group();
  const photoGroup = new THREE.Group();
  const snowGroup = new THREE.Group();
  layout.add(treeGroup, coreGroup, photoGroup, snowGroup);
  scene.add(layout);

  // Soft cosmic lighting for 3D crystal baubles & golden core rings
  scene.add(new THREE.HemisphereLight(0xdce8ff, 0x261447, 1.8));
  const goldPoint = new THREE.PointLight(0xffd26a, 0, 150, 1.2);
  coreGroup.add(goldPoint);

  // Deterministic PRNG
  let seed = 20261225;
  const random = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };

  /* ── 1. Sculpted Frosted-Silver, Glacial-Blue & Champagne-Gold Tree Particles ── */
  const isNarrow = () => (container.clientWidth || window.innerWidth) < 700;
  const count = isNarrow() ? 26000 : 38000;

  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const seeds = new Float32Array(count);
  // aOrbit: x = spherical radius (16..56), y = inclination (-pi/2..pi/2), z = initial azimuth, w = role (>0.42 => gravitational infall stream into golden core!)
  const orbits = new Float32Array(count * 4);

  const height = 66;
  const bottom = -33;
  const maxRadius = 25.5;

  // Color palette faithfully synthesized from user's 3 reference photos
  const cFrostWhite = new THREE.Color('#f5faff');
  const cSilverIce = new THREE.Color('#dbeeff');
  const cGlacialBlue = new THREE.Color('#66c2ff');
  const cSapphire = new THREE.Color('#3c95ff');
  const cChampagne = new THREE.Color('#ffe49c');
  const cWarmGold = new THREE.Color('#ffc94d');
  const cAuroraTint = new THREE.Color('#d2a6ff');

  const tmpCol = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const part = i / count;
    let h = 0;
    let r = 0;
    let theta = 0;
    let ptSize = 1.0;

    if (part < 0.10) {
      // Photo 1 signature: Luminous icy crystalline blue-silver inner trunk spine
      h = Math.pow(random(), 0.92);
      theta = random() * Math.PI * 2;
      r = (0.7 + random() * 2.4) * (1 - h * 0.65);
      tmpCol.copy(cGlacialBlue).lerp(cFrostWhite, random() * 0.55);
      ptSize = 1.1 + random() * 1.9;
    } else if (part < 0.24) {
      // Photo 2 signature: Cascading champagne-gold & silver fairy light garlands wrapping the tree
      const strand = i % 4;
      h = random();
      theta = h * Math.PI * 2 * 6.2 + (strand * Math.PI) / 2 + (random() - 0.5) * 0.09;
      const baseR = maxRadius * Math.pow(1 - h, 0.88);
      // Graceful scalloped catenary sag between boughs
      const sag = Math.sin(theta * 3.0) * 0.7;
      r = baseR * 1.02 + (random() - 0.5) * 0.65;
      h = Math.max(0.01, Math.min(0.99, h - Math.abs(sag) * 0.012));
      if (strand % 2 === 0) {
        tmpCol.copy(cChampagne).lerp(cWarmGold, random() * 0.55);
        ptSize = random() < 0.18 ? 3.2 + random() * 2.2 : 1.1 + random() * 1.6;
      } else {
        tmpCol.copy(cFrostWhite).lerp(cSilverIce, random() * 0.5);
        ptSize = 0.9 + random() * 1.5;
      }
    } else if (part < 0.78) {
      // Photos 1, 2 & 3 signature: Lush tiered snow-frosted pine boughs with organic scalloped tips
      const tiers = 13;
      const tier = Math.floor(Math.pow(random(), 0.78) * tiers);
      const local = random();
      const boughCount = 6 + Math.floor((tiers - tier) * 0.55);
      const boughIdx = Math.floor(random() * boughCount);
      const boughBaseAngle = (boughIdx / boughCount) * Math.PI * 2 + tier * 0.73;
      const spreadAngle = (random() - 0.5) * (0.42 + local * 0.36);
      theta = boughBaseAngle + spreadAngle;

      const tierH = (tier + 0.15) / tiers;
      // Droop gracefully outward at branch tips like heavy snow-flocked pine boughs
      const droop = Math.pow(local, 1.55) * (0.068 * (1 - tierH * 0.45));
      h = Math.max(0.0, Math.min(0.995, tierH + (1 - local) * (0.85 / tiers) - droop));

      const envR = maxRadius * Math.pow(1 - tierH, 0.85);
      const scallop = 0.84 + 0.16 * Math.cos(spreadAngle * 4.0);
      r = envR * (0.18 + 0.86 * Math.pow(local, 0.68)) * scallop + (random() - 0.5) * 0.8;

      // Outer tips are frost-white (Photo 1 & 2); mid-interior glows glacial sapphire blue (Photo 3); occasional warm fairy bulb
      const tipMix = Math.pow(local, 1.25);
      const bulbRoll = random();
      if (bulbRoll < 0.045) {
        tmpCol.copy(cWarmGold).lerp(cFrostWhite, random() * 0.4);
        ptSize = 2.8 + random() * 2.6;
      } else if (tipMix > 0.68) {
        tmpCol.copy(cSilverIce).lerp(cFrostWhite, (tipMix - 0.68) / 0.32);
        ptSize = 0.72 + random() * 1.65;
      } else {
        tmpCol.copy(cSapphire).lerp(cGlacialBlue, random() * 0.75).lerp(cSilverIce, tipMix * 0.45);
        ptSize = 0.65 + random() * 1.55;
      }
    } else {
      // Shimmering frosty aura, fine snow-flocked filler & rare aurora-violet stardust accents
      h = Math.pow(random(), 0.88);
      theta = random() * Math.PI * 2;
      r = maxRadius * Math.pow(1 - h, 0.86) * (0.35 + 0.72 * Math.sqrt(random()));
      const roll = random();
      if (roll < 0.14) tmpCol.copy(cAuroraTint);
      else if (roll < 0.32) tmpCol.copy(cChampagne);
      else if (roll < 0.66) tmpCol.copy(cFrostWhite);
      else tmpCol.copy(cGlacialBlue);
      ptSize = random() < 0.04 ? 3.5 + random() * 2.8 : 0.55 + random() * 1.4;
    }

    positions[i * 3] = Math.cos(theta) * r;
    positions[i * 3 + 1] = bottom + h * height;
    positions[i * 3 + 2] = Math.sin(theta) * r;

    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;

    sizes[i] = ptSize;
    seeds[i] = random();

    // True 3D spherical orbit parameters for Expanded Golden Core Gravity Vortex!
    // Uniformly distributed on a 3D sphere (not flattened in Z!)
    const u = random() * 2 - 1;
    const incl = Math.asin(u); // -pi/2 .. +pi/2
    const az = random() * Math.PI * 2;
    const sphereR = 14.0 + Math.pow(random(), 0.62) * 44.0; // full 3D sphere radius 14..58
    const role = random(); // >= 0.42 => continuously sucked into central yellow-gold core!
    orbits[i * 4] = sphereR;
    orbits[i * 4 + 1] = incl;
    orbits[i * 4 + 2] = az;
    orbits[i * 4 + 3] = role;
  }

  const treeUniforms = {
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
    uniforms: treeUniforms,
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
        // Height normalized 0..1 from bottom (-33) to top (+33)
        float h = clamp((position.y + 33.0) / 66.0, 0.0, 1.0);

        // ── 1. Helical Contour-Tracing Entrance (光粒子沿曲线盘旋着圣诞树轮廓生成) ──
        // Wave travels smoothly bottom -> top as uFormation goes 0 -> 1
        float waveHead = clamp(uFormation * 1.18, 0.0, 1.18);
        float appear = clamp((waveHead - h * 0.88 - aSeed * 0.05) / 0.24, 0.0, 1.0);
        float ease = 1.0 - pow(1.0 - appear, 3.0);

        // Before locking into the bough, each particle spirals along the conical contour curve!
        float leadH = clamp(h - (1.0 - ease) * 0.28, 0.0, 1.0);
        float contourR = 25.5 * pow(max(0.0, 1.0 - leadH), 0.87) + 1.4 * (1.0 - ease);
        float ribbonIndex = floor(aSeed * 3.0);
        float spiralTheta = leadH * 38.9557 + ribbonIndex * 2.09439 + (1.0 - ease) * 4.5 + uTime * 0.35;
        vec3 helixPos = vec3(
          cos(spiralTheta) * contourR,
          -33.0 + leadH * 66.0,
          sin(spiralTheta) * contourR
        );

        vec3 treePos = position;
        // Subtle living pine breeze shimmer
        treePos.x += sin(uTime * 0.75 + aSeed * 42.0) * 0.14;
        treePos.z += cos(uTime * 0.65 + aSeed * 37.0) * 0.14;
        vec3 gathered = mix(helixPos, treePos, ease);

        // ── 2. Expanded Mode: True 3D Spherical Golden Gravity Core Vortex ──
        float r0 = aOrbit.x;
        float incl = aOrbit.y;
        float az0 = aOrbit.z;
        float role = aOrbit.w;

        vec3 vortexPos;
        float coreWarmth = 0.0;
        float vortexFade = 1.0;

        if (role >= 0.42) {
          // Gravitational suction stream: spirals continuously INWARD toward central yellow-gold core!
          float speed = 0.085 + fract(aSeed * 13.7) * 0.11;
          float cycle = fract(aSeed + uTime * speed);
          // Smooth infall from outer 3D sphere r0 down to core radius 3.8
          float pullCurve = pow(cycle, 1.45);
          float curR = mix(r0 * 1.08, 3.4, pullCurve);
          // Angular acceleration as particle gets sucked closer to the golden core
          float spin = az0 + uTime * (0.28 + 0.65 * pullCurve) + pullCurve * 7.4;
          // Gentle inclination tightening into a lush 3D swirling vortex (still deeply 3D!)
          float curIncl = incl * (1.0 - pullCurve * 0.48) + sin(spin * 0.5 + aSeed * 6.28) * 0.12;
          float cosI = cos(curIncl);
          vortexPos = vec3(
            curR * cosI * cos(spin),
            curR * sin(curIncl),
            curR * cosI * sin(spin)
          );
          coreWarmth = smoothstep(0.42, 0.96, pullCurve);
          // Soft fade in at outer edge & melt smoothly into golden core at center
          vortexFade = smoothstep(0.0, 0.12, cycle) * (1.0 - smoothstep(0.90, 1.0, cycle));
        } else {
          // Outer 3D spherical cosmic halo slowly orbiting and leaning toward the golden core
          float orbitSpin = az0 + uTime * (0.12 + 0.18 * aSeed) * (aSeed > 0.5 ? 1.0 : -1.0);
          float breathe = 1.0 + 0.06 * sin(uTime * 1.1 + aSeed * 18.0);
          float curR = r0 * breathe;
          float curIncl = incl + 0.08 * sin(uTime * 0.45 + aSeed * 12.0);
          float cosI = cos(curIncl);
          vortexPos = vec3(
            curR * cosI * cos(orbitSpin),
            curR * sin(curIncl),
            curR * cosI * sin(orbitSpin)
          );
          coreWarmth = 0.12 + 0.18 * smoothstep(42.0, 16.0, curR);
        }

        // Smooth morph between gathered frosted tree and 3D golden-core vortex
        float expEase = smoothstep(0.0, 1.0, uExpanded);
        vec3 finalPos = mix(gathered, vortexPos, expEase);

        vec4 mv = modelViewMatrix * vec4(finalPos, 1.0);
        gl_Position = projectionMatrix * mv;

        float twinkle = 0.62 + 0.38 * sin(uTime * (1.6 + aSeed * 3.2) + aSeed * 57.0);
        float entranceSpark = 1.0 + (1.0 - ease) * 0.85 * step(0.01, appear);
        float sizeBoost = mix(entranceSpark, 1.15 + coreWarmth * 0.45, expEase);
        gl_PointSize = clamp(aSize * 0.85 * sizeBoost * uPixelRatio * (138.0 / max(10.0, -mv.z)) * (0.85 + twinkle * 0.25), 0.9, 13.5);

        // Warm golden tint as particles get pulled toward the central yellow-gold core (or on entrance comet)
        vec3 goldTone = vec3(1.0, 0.86, 0.42);
        vec3 entranceCol = mix(aColor, vec3(0.96, 0.88, 1.0), (1.0 - ease) * 0.45);
        vColor = mix(entranceCol, mix(aColor, goldTone, coreWarmth * 0.88), expEase);

        float birthAlpha = smoothstep(0.0, 0.14, appear);
        vAlpha = mix(birthAlpha, vortexFade, expEase) * twinkle;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec2 p = (gl_PointCoord - 0.5) * 2.0;
        float d = dot(p, p);
        if (d > 1.0) discard;
        float halo = exp(-3.5 * d) * 0.62;
        float core = exp(-18.0 * d) * 0.95;
        gl_FragColor = vec4(vColor * 1.12, min(1.0, (halo + core) * vAlpha));
      }
    `,
  });

  const treePoints = new THREE.Points(treeGeo, treeMat);
  treePoints.frustumCulled = false;
  treeGroup.add(treePoints);

  /* ── 2. Helical Entrance Comet Ribbons (盘旋上升的光带轨迹) ── */
  const ribbonCount = 3;
  const ribbonSegments = 460;
  const entranceRibbons = [];
  const cometHeads = [];

  const warmGlowTex = makeCanvasTexture((ctx, s) => {
    const c = s / 2;
    const g = ctx.createRadialGradient(c, c, 0, c, c, c);
    g.addColorStop(0, 'rgba(255, 253, 232, 1)');
    g.addColorStop(0.14, 'rgba(255, 224, 128, 0.92)');
    g.addColorStop(0.36, 'rgba(255, 184, 58, 0.42)');
    g.addColorStop(0.68, 'rgba(214, 128, 255, 0.10)');
    g.addColorStop(1, 'rgba(120, 60, 220, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  }, 256);

  const iceGlowTex = makeCanvasTexture((ctx, s) => {
    const c = s / 2;
    const g = ctx.createRadialGradient(c, c, 0, c, c, c);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.16, 'rgba(182, 234, 255, 0.85)');
    g.addColorStop(0.42, 'rgba(92, 184, 255, 0.28)');
    g.addColorStop(0.75, 'rgba(148, 96, 255, 0.08)');
    g.addColorStop(1, 'rgba(60, 40, 180, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  }, 256);

  const ribbonColors = ['#ffe294', '#a4dcff', '#e4b8ff'];
  for (let k = 0; k < ribbonCount; k++) {
    const pts = [];
    for (let i = 0; i <= ribbonSegments; i++) {
      const h = i / ribbonSegments;
      const a = h * Math.PI * 2 * 6.2 + (k * Math.PI * 2) / ribbonCount;
      const r = maxRadius * Math.pow(1 - h, 0.87) * 1.03;
      pts.push(new THREE.Vector3(Math.cos(a) * r, bottom + h * height, Math.sin(a) * r));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: ribbonColors[k],
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const line = new THREE.Line(geo, mat);
    treeGroup.add(line);
    entranceRibbons.push({ geo, mat, pts });

    // Glowing comet head riding the tip of each spiral ribbon during entrance!
    const headMat = new THREE.SpriteMaterial({
      map: k === 0 ? warmGlowTex : iceGlowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0,
    });
    const head = new THREE.Sprite(headMat);
    head.scale.set(9, 9, 1);
    treeGroup.add(head);
    cometHeads.push({ sprite: head, mat: headMat });
  }

  /* ── 3. Warm Champagne-Gold 5-Pointed Star Crown (Photo 2 & Photo 3) ── */
  const goldStarTex = makeCanvasTexture((ctx, size) => {
    const c = size / 2;
    const halo = ctx.createRadialGradient(c, c, 0, c, c, c);
    halo.addColorStop(0, 'rgba(255, 254, 240, 1)');
    halo.addColorStop(0.10, 'rgba(255, 232, 146, 0.92)');
    halo.addColorStop(0.28, 'rgba(255, 198, 76, 0.42)');
    halo.addColorStop(0.58, 'rgba(220, 150, 255, 0.08)');
    halo.addColorStop(1, 'rgba(255, 180, 60, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, size, size);

    // Radiant starlight spikes
    ctx.save();
    ctx.translate(c, c);
    for (let i = 0; i < 10; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 5);
      const len = i % 2 === 0 ? c * 0.92 : c * 0.52;
      const lg = ctx.createLinearGradient(0, 0, 0, -len);
      lg.addColorStop(0, 'rgba(255, 252, 224, 0.96)');
      lg.addColorStop(0.35, 'rgba(255, 214, 108, 0.48)');
      lg.addColorStop(1, 'rgba(255, 200, 80, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(0, -len);
      ctx.lineTo(4, 0);
      ctx.fill();
      ctx.restore();
    }

    // Crisp luminous golden 5-pointed star body
    ctx.fillStyle = '#fff9df';
    ctx.shadowColor = '#ffd25a';
    ctx.shadowBlur = 24;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? 58 : 24;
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

  // Soft snowy base shimmer ring
  const baseGlowMat = new THREE.SpriteMaterial({
    map: iceGlowTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.24,
  });
  const baseGlow = new THREE.Sprite(baseGlowMat);
  baseGlow.position.set(0, bottom - 1, 0);
  baseGlow.scale.set(58, 11, 1);
  treeGroup.add(baseGlow);

  /* ── 4. Central Radiant Yellow-Gold Gravity Core (展开时中心的黄色光核心) ── */
  const coreShaderUniforms = {
    uTime: { value: 0 },
    uIntensity: { value: 0 },
  };
  const coreSphereGeo = new THREE.SphereGeometry(5.2, 48, 48);
  const coreSphereMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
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
        float ndv = max(0.0, dot(normalize(vNormal), normalize(vViewDir)));
        float wave = 0.5 + 0.5 * sin(vPos.x * 1.4 + uTime * 2.6) * cos(vPos.y * 1.4 - uTime * 2.1);
        vec3 innerCol = vec3(1.0, 0.98, 0.84);
        vec3 midCol = vec3(1.0, 0.80, 0.26);
        vec3 rimCol = vec3(1.0, 0.58, 0.14);
        vec3 col = mix(rimCol, mix(midCol, innerCol, pow(ndv, 1.6)), ndv);
        col += vec3(0.14, 0.10, 0.02) * wave;
        float alpha = (0.35 + 0.65 * pow(ndv, 0.75)) * uIntensity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const coreSphere = new THREE.Mesh(coreSphereGeo, coreSphereMat);
  coreGroup.add(coreSphere);

  // Outer volumetric golden solar corona & rays
  const coreCoronaMat = new THREE.SpriteMaterial({
    map: warmGlowTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    opacity: 0,
  });
  const coreCorona = new THREE.Sprite(coreCoronaMat);
  coreCorona.scale.set(34, 34, 1);
  coreGroup.add(coreCorona);

  const coreRaysMat = new THREE.SpriteMaterial({
    map: goldStarTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    opacity: 0,
  });
  const coreRays = new THREE.Sprite(coreRaysMat);
  coreRays.scale.set(42, 42, 1);
  coreGroup.add(coreRays);

  // Two delicate glowing accretion rings spinning around the golden gravity core
  const ringMat1 = new THREE.MeshBasicMaterial({
    color: 0xffd670,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(8.8, 0.12, 12, 96), ringMat1);
  ring1.rotation.set(Math.PI * 0.38, 0.2, 0);
  coreGroup.add(ring1);

  const ringMat2 = new THREE.MeshBasicMaterial({
    color: 0xe3b8ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(11.8, 0.085, 12, 96), ringMat2);
  ring2.rotation.set(-Math.PI * 0.34, -0.35, 0.4);
  coreGroup.add(ring2);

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

        // Subtle warm golden aura behind each locket
        const aura = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: warmGlowTex,
            transparent: true,
            opacity: 0.34,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        aura.scale.set(9.2, 9.2, 1);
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
  let elapsed = 0;
  let rafId = 0;
  let lastTime = 0;
  let rotationY = 0;
  let rotationX = 0.04;
  let velY = 0;
  let velX = 0;

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const pointers = new Map();
  let moved = false;
  let pinchStart = null;
  let lastWheel = 0;

  function recalculateLayout() {
    const mobile = width < 700;
    targetScale = Math.min(mobile ? 0.68 : 0.90, viewWidth / 58);
    layoutTarget.set(0, -viewHeight * 0.015, 0);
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
    formationStart = performance.now();
    if (expanded) setExpanded(false);
  }

  function setMode(nextMode, { animate = true } = {}) {
    mode = nextMode;
    if (animate) replayEntrance();
    else formation = 1;
    recalculateLayout();
    canvas.style.cursor = 'grab';
  }

  function setExpanded(value) {
    const next = Boolean(value);
    if (expanded === next) return;
    expanded = next;
    if (expanded && formation < 0.95) formation = 1;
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
      // Generous vertical pitch so user clearly sees the full 3D spherical golden core vortex!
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

      // In Expanded Golden Core Vortex mode, lockets orbit in a lush 3D spherical ring around the golden core!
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

    // 4.4s Helical contour-tracing entrance
    if (formation < 1) {
      formation = Math.min(1, (now - formationStart) / 4400);
    }
    expansion = THREE.MathUtils.damp(expansion, expanded ? 1 : 0, 2.5, dt);

    const smooth = 1 - Math.exp(-dt * 3.8);
    layout.position.lerp(layoutTarget, smooth);
    const curScale = THREE.MathUtils.lerp(layout.scale.x, targetScale, smooth);
    layout.scale.setScalar(curScale);

    if (!pointers.size) {
      rotationY += (expanded ? 0.08 : 0.14) * dt + velY;
      velY *= Math.exp(-dt * 5.8);
      velX *= Math.exp(-dt * 5.8);
      rotationX = THREE.MathUtils.damp(rotationX, expanded ? 0.12 : 0.04, 2.2, dt);
    }

    treeGroup.rotation.set(rotationX, rotationY, 0);
    coreGroup.rotation.set(rotationX, rotationY * 0.65, 0);

    treeUniforms.uTime.value = elapsed;
    treeUniforms.uFormation.value = formation;
    treeUniforms.uExpanded.value = expansion;

    // Entrance helical comet ribbons & comet heads sweep up from 0 -> 1 then soften into delicate garlands
    const sweep = THREE.MathUtils.clamp(formation * 1.15, 0, 1);
    const cometFade = 1 - THREE.MathUtils.smoothstep(formation, 0.84, 1.0);
    const ribbonKeep = (1 - expansion) * (1 - expansion);
    for (let k = 0; k < ribbonCount; k++) {
      const rb = entranceRibbons[k];
      const drawCount = Math.floor((ribbonSegments + 1) * sweep);
      rb.geo.setDrawRange(0, drawCount);
      rb.mat.opacity = (0.14 + 0.56 * cometFade) * ribbonKeep;

      const ch = cometHeads[k];
      const idx = Math.min(ribbonSegments, Math.max(0, drawCount - 1));
      ch.sprite.position.copy(rb.pts[idx]);
      ch.mat.opacity = cometFade * 0.95 * ribbonKeep;
      const hs = 8.5 + Math.sin(elapsed * 9 + k) * 1.4;
      ch.sprite.scale.set(hs, hs, 1);
    }

    // Golden 5-pointed star crown ignites dramatically when helical ribbons reach apex
    const starBorn = THREE.MathUtils.smoothstep(formation, 0.72, 0.98);
    const starFlare = 1 + Math.sin(starBorn * Math.PI) * 0.45 + Math.sin(elapsed * 1.8) * 0.05;
    const starVis = starBorn * (1 - expansion * 0.92);
    starMat.opacity = starVis;
    topStar.scale.set(25 * starFlare * Math.max(0.01, starBorn), 25 * starFlare * Math.max(0.01, starBorn), 1);
    baseGlowMat.opacity = 0.24 * Math.min(1, formation * 2.5) * ribbonKeep;

    // ── Central Yellow-Gold Light Core (radiates & pulls particles inward when expanded!) ──
    const coreVis = THREE.MathUtils.smoothstep(expansion, 0.08, 0.92);
    const corePulse = 1 + Math.sin(elapsed * 2.4) * 0.055 + Math.sin(elapsed * 5.3) * 0.02;
    coreGroup.visible = coreVis > 0.01;
    if (coreGroup.visible) {
      coreShaderUniforms.uTime.value = elapsed;
      coreShaderUniforms.uIntensity.value = coreVis;
      coreSphere.scale.setScalar(coreVis * corePulse);
      coreCoronaMat.opacity = coreVis * (0.82 + 0.12 * Math.sin(elapsed * 2.1));
      coreCorona.scale.setScalar(34 * coreVis * corePulse);
      coreRaysMat.opacity = coreVis * (0.58 + 0.14 * Math.sin(elapsed * 1.7 + 1.0));
      coreRays.scale.setScalar(46 * coreVis * (1 + 0.04 * Math.cos(elapsed * 2.0)));
      coreRays.material.rotation = elapsed * 0.12;
      ringMat1.opacity = coreVis * 0.48;
      ringMat2.opacity = coreVis * 0.34;
      ring1.rotation.z = elapsed * 0.45;
      ring2.rotation.z = -elapsed * 0.32;
      goldPoint.intensity = coreVis * 4.5;
    }

    // 3D WebGL falling snow drifting through tree depth
    const sp = snowGeo.getAttribute('position');
    for (let i = 0; i < snowCount; i++) {
      let sx = sp.getX(i) + (snowVel[i * 3] + Math.sin(elapsed * 0.7 + snowVel[i * 3 + 2]) * 1.4) * dt;
      let sy = sp.getY(i) + snowVel[i * 3 + 1] * dt;
      if (sy < -55) {
        sy = 55;
        sx = (Math.sin(i * 12.9898 + elapsed) * 43758.5453 % 1) * 140 - 70;
      }
      sp.setXY(i, sx, sy);
    }
    sp.needsUpdate = true;

    updatePhotos(dt);
    renderer.render(scene, camera);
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
      particleCount: count,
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
      treeGeo.dispose();
      treeMat.dispose();
      coreSphereGeo.dispose();
      coreSphereMat.dispose();
      snowGeo.dispose();
      snowMat.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
