/**
 * Van Cleef & Arpels (梵克雅宝) High-Jewelry 3D WebGL PBR Locket Showcase Engine.
 *
 * Absorbs & recreates the signature craft and poetic motion language of VCA Holiday Campaigns:
 *  1. High-contrast Place Vendôme jewelry light-tent PMREM environment (deep velvet darks +
 *     warm champagne softboxes) for authentic mirror-polished 18K gold reflections.
 *  2. "The Joyful Dance of Golden Beads" (Perlée): 56 real 3D high-subdivision 18K gold spheres
 *     (front & back double-beaded edge) that cascade rhythmically into orbit on entrance.
 *  3. Guilloché Sunburst Engraving (放射纹饰): Anisotropic radial micro-facet normal map on the
 *     inner 18K gold bevel & full solid Guilloché reverse side, producing rotating solar pinwheel
 *     beams as the pendant sways or responds to pointer tilt.
 *  4. Iconic VCA Hard-Stone Inlay Collar framing the photo:
 *     - Iridescent White Mother-of-Pearl (白色珍珠母贝)
 *     - Royal Lapis Lazuli with Pyrite Gold Flecks (青金石)
 *     - Banded Velvet Malachite (孔雀石)
 *     - Translucent Warm Carnelian (红玉髓)
 *  5. Real 3D interlocking 18K Forçat oval cable chain links + diamond-set clover bail +
 *     4 faceted brilliant-cut diamonds with angle-triggered star-flare glints + poetic winter stardust.
 */
import * as THREE from './card/vendor/three.module.min.js';

/** Mathematical Alhambra four-leaf clover radius r(theta). */
function alhambraRadius(theta, baseR = 1.0) {
  // Authentic rounded 4-lobe Alhambra proportions with crisp inward cusps
  const lobe = Math.abs(Math.cos(2 * theta));
  return baseR * (0.76 + 0.24 * Math.pow(lobe, 0.58) + 0.045 * Math.cos(4 * theta));
}

function buildAlhambraShape(baseR, steps = 200) {
  const shape = new THREE.Shape();
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r = alhambraRadius(a, baseR);
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function buildAlhambraPath(baseR, steps = 200) {
  const path = new THREE.Path();
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r = alhambraRadius(a, baseR);
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
  path.closePath();
  return path;
}

/**
 * High-contrast Jewelry Light-Tent Studio Environment for PMREM reflections.
 * Real luxury gold looks rich because crisp bright softbox strips contrast against deep obsidian velvet!
 */
function createJewelryStudioEnv() {
  const env = new THREE.Scene();
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);

  // Deep obsidian velvet room enclosure
  const room = new THREE.Mesh(
    boxGeo,
    new THREE.MeshBasicMaterial({ color: 0x050409, side: THREE.BackSide }),
  );
  room.scale.set(30, 30, 30);
  env.add(room);

  // Precision studio softbox strips & rim reflectors (high dynamic range scalar colors)
  const panels = [
    // Main left-top warm champagne key softbox
    { pos: [-7.5, 8.2, 10.5], rot: [0.2, 0.48, -0.15], scale: [6.8, 11.5, 0.2], color: 0xfff4dc, intensity: 11.5 },
    // Right crisp white-gold fill strip (creates sharp vertical metallic sheen on Perlée beads!)
    { pos: [8.8, 3.0, 9.2], rot: [0, -0.58, 0.1], scale: [3.6, 13.0, 0.2], color: 0xfffaf0, intensity: 9.2 },
    // Overhead crown highlight bar
    { pos: [0, 13.5, 4.0], rot: [1.3, 0, 0], scale: [12.0, 4.2, 0.2], color: 0xffeac2, intensity: 8.5 },
    // Subtle lower warm gold bounce card
    { pos: [0, -10.5, 7.5], rot: [-0.95, 0, 0], scale: [11.0, 5.0, 0.2], color: 0xffcf7c, intensity: 3.8 },
    // Cool aurora-violet & ice-blue poetic winter rim accents on outer edges
    { pos: [-12.5, -2.0, -4.0], rot: [0, 1.25, 0], scale: [6.0, 12.0, 0.2], color: 0x9ecbff, intensity: 4.5 },
    { pos: [12.0, 5.0, -5.0], rot: [0, -1.2, 0], scale: [6.0, 10.0, 0.2], color: 0xd4a8ff, intensity: 3.6 },
  ];

  for (const p of panels) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(p.color).multiplyScalar(p.intensity),
    });
    const m = new THREE.Mesh(boxGeo, mat);
    m.position.set(...p.pos);
    m.rotation.set(...p.rot);
    m.scale.set(...p.scale);
    env.add(m);
  }
  return env;
}

/**
 * Bake a high-resolution Tangent-Space Normal Map for Van Cleef's iconic
 * Guilloché radial sunburst engraving (放射纹饰) — 144 razor-crisp diamond-chiselled grooves!
 */
function createGuillocheNormalTexture(size = 512, rays = 144) {
  const data = new Uint8Array(size * size * 4);
  const half = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - half) / half;
      const dy = (half - y) / half; // flip Y for WebGL UV
      const r = Math.hypot(dx, dy);
      const theta = Math.atan2(dy, dx);

      // Triangular chisel groove profile: dH/dTheta gives crisp opposing facet reflections!
      const phase = theta * rays;
      const grooveSlope = Math.cos(phase) * 0.95 + Math.cos(phase * 2.0) * 0.22;
      // Subtle concentric engine-turned micro-turning rings
      const ringSlope = Math.sin(r * 190.0) * 0.08;

      // Convert polar slope (1/r * dH/dTheta) into tangent-space (nx, ny)
      const fadeCenter = Math.min(1, r / 0.08);
      const tx = -Math.sin(theta);
      const ty = Math.cos(theta);
      const rx = Math.cos(theta);
      const ry = Math.sin(theta);

      const nx = (tx * grooveSlope * 0.52 + rx * ringSlope) * fadeCenter;
      const ny = (ty * grooveSlope * 0.52 + ry * ringSlope) * fadeCenter;
      const nz = 1.0;
      const inv = 1.0 / Math.hypot(nx, ny, nz);

      const idx = (y * size + x) * 4;
      data[idx] = Math.round(((nx * inv) * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round(((ny * inv) * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round(((nz * inv) * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedurally paint Van Cleef's 4 signature natural hard-stone inlay textures:
 *  0: White Mother-of-Pearl (白色珍珠母贝虹彩)
 *  1: Lapis Lazuli with Pyrite Gold Flecks (深邃青金石)
 *  2: Striated Velvet Malachite (孔雀石丝绒流纹)
 *  3: Translucent Holiday Carnelian (冬日红玉髓)
 */
function createHardStoneTexture(kindIndex = 0, size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const kind = kindIndex % 4;

  const hash = (x, y) => {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const noise = (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy), b = hash(ix + 1, iy);
    const c0 = hash(ix, iy + 1), d0 = hash(ix + 1, iy + 1);
    return a + (b - a) * ux + (c0 - a) * uy + (a - b - c0 + d0) * ux * uy;
  };
  const fbm = (x, y) =>
    noise(x, y) * 0.52 + noise(x * 2.1, y * 2.1) * 0.28 + noise(x * 4.3, y * 4.3) * 0.14 + noise(x * 8.7, y * 8.7) * 0.06;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const idx = (y * size + x) * 4;
      let r = 240, g = 240, b = 245;

      if (kind === 0) {
        // White Mother-of-Pearl: silky nacre layers + delicate rose-aqua orient iridescence
        const n1 = fbm(u * 5.5, v * 3.2 + Math.sin(u * 4.0) * 0.4);
        const n2 = fbm(u * 9.0 + 3.1, v * 7.0);
        const sheen = 0.5 + 0.5 * Math.sin((u + v) * 9.0 + n1 * 4.5);
        r = 236 + n1 * 16 + sheen * 7;
        g = 234 + n2 * 15 + (1 - sheen) * 6;
        b = 238 + n1 * 14 + sheen * 8;
      } else if (kind === 1) {
        // Lapis Lazuli: rich royal ultramarine with calcite clouds & microscopic golden pyrite flecks
        const n = fbm(u * 6.5, v * 6.5);
        const vein = Math.pow(fbm(u * 12.0 + 2.0, v * 10.0), 2.2);
        const fleck = hash(x * 0.7, y * 0.7) > 0.993 ? 1 : 0;
        r = 16 + n * 24 + vein * 28 + fleck * 215;
        g = 36 + n * 44 + vein * 42 + fleck * 175;
        b = 116 + n * 86 + vein * 48 + fleck * 45;
      } else if (kind === 2) {
        // Malachite: iconic organic banded emerald-velvet striations
        const warp = fbm(u * 3.4, v * 3.4) * 2.2;
        const band = 0.5 + 0.5 * Math.sin((v * 14.0 + u * 3.5 + warp * 3.8) * Math.PI);
        const fine = 0.5 + 0.5 * Math.sin((v * 42.0 + warp * 9.5) * Math.PI);
        const mix = band * 0.72 + fine * 0.28;
        r = 8 + mix * 38;
        g = 56 + mix * 118;
        b = 42 + mix * 74;
      } else {
        // Carnelian: warm glowing translucent winter-berry carnelian agate
        const agate = fbm(u * 5.0, v * 5.0);
        const ring = 0.5 + 0.5 * Math.sin((Math.hypot(u - 0.3, v - 0.3) * 10.0 + agate * 2.4) * Math.PI);
        r = 148 + agate * 58 + ring * 26;
        g = 26 + agate * 28 + ring * 14;
        b = 18 + agate * 16;
      }

      d[idx] = Math.min(255, Math.max(0, Math.round(r)));
      d[idx + 1] = Math.min(255, Math.max(0, Math.round(g)));
      d[idx + 2] = Math.min(255, Math.max(0, Math.round(b)));
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStarFlareTexture(size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const mid = size / 2;
  const g = ctx.createRadialGradient(mid, mid, 0, mid, mid, mid * 0.55);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(235,246,255,0.65)');
  g.addColorStop(1, 'rgba(180,220,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(mid, mid);
  for (let k = 0; k < 4; k++) {
    ctx.save();
    ctx.rotate((k * Math.PI) / 2);
    const sg = ctx.createLinearGradient(0, -mid * 0.96, 0, mid * 0.96);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.46, 'rgba(255,250,235,0.85)');
    sg.addColorStop(0.5, 'rgba(255,255,255,1)');
    sg.addColorStop(0.54, 'rgba(255,250,235,0.85)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(0, 0, 1.8, mid * 0.95, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Create a self-contained 3D WebGL PBR Van Cleef & Arpels Locket Showcase inside `canvas`.
 */
export function createVcaJewelryShowcase(canvas) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
  } catch {
    return null;
  }

  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  camera.position.set(0, 0.12, 8.8);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(createJewelryStudioEnv(), 0.025);
  scene.environment = envRT.texture;

  // Dedicated dynamic jewelry lights (a moving glint light creates VCA's living Guilloché sunbeam sweep!)
  scene.add(new THREE.AmbientLight(0xfff6eb, 0.42));
  const keyLight = new THREE.DirectionalLight(0xfff4df, 2.6);
  keyLight.position.set(-3.5, 4.8, 6.2);
  scene.add(keyLight);

  const sweepLight = new THREE.PointLight(0xfff3d1, 5.5, 18, 1.4);
  sweepLight.position.set(2.4, 2.0, 4.2);
  scene.add(sweepLight);

  const rimLight = new THREE.DirectionalLight(0xb8d8ff, 1.35);
  rimLight.position.set(3.8, -2.5, -4.0);
  scene.add(rimLight);

  // Pivot sits high at the necklace chain anchor so the locket swings with authentic pendulum physics!
  const pendulumPivot = new THREE.Group();
  pendulumPivot.position.set(0, 3.6, 0);
  scene.add(pendulumPivot);

  const pendantRoot = new THREE.Group();
  pendantRoot.position.set(0, -3.65, 0);
  pendulumPivot.add(pendantRoot);

  // Flip group lets the user drag-rotate or double-tap to admire the solid 18K Guilloché Sunburst back!
  const locketBody = new THREE.Group();
  pendantRoot.add(locketBody);

  /* ── Materials: 18K Mirror-Polished Yellow Gold, Guilloché Engraved Gold, Hard Stone, Crystal & Diamond ── */
  const guillocheNormal = createGuillocheNormalTexture(512, 148);
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  guillocheNormal.anisotropy = maxAniso;

  const goldPolishedMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f5cf7b'),
    metalness: 1.0,
    roughness: 0.09,
    envMapIntensity: 1.45,
  });

  const goldGuillocheMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f2c972'),
    metalness: 1.0,
    roughness: 0.20,
    normalMap: guillocheNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    envMapIntensity: 1.55,
  });

  const hardStoneTextures = [0, 1, 2, 3].map((k) => {
    const t = createHardStoneTexture(k, 512);
    t.anisotropy = maxAniso;
    return t;
  });

  const hardStoneMat = new THREE.MeshPhysicalMaterial({
    map: hardStoneTextures[0],
    roughness: 0.18,
    metalness: 0.04,
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
    iridescence: 0.65,
    iridescenceIOR: 1.38,
    envMapIntensity: 1.1,
  });

  const photoMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.28,
    metalness: 0.02,
    envMapIntensity: 0.35,
  });

  const sapphireGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.16,
    roughness: 0.03,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    reflectivity: 1.0,
    envMapIntensity: 2.1,
    depthWrite: false,
  });

  const diamondMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fcff,
    metalness: 0.06,
    roughness: 0.02,
    transmission: 0.88,
    ior: 2.417,
    thickness: 0.45,
    clearcoat: 1.0,
    clearcoatRoughness: 0.01,
    envMapIntensity: 3.2,
  });

  /* ── 1. Sculpted 3D Alhambra Chassis, Hard-Stone Inlay Frame, Guilloché Fillet & Guilloché Back ── */
  const OUTER_R = 1.62;
  const STONE_OUTER_R = 1.50;
  const PHOTO_R = 1.29;

  // Main 18K gold case chassis (hollow ring with smooth chamfered bevel)
  const chassisShape = buildAlhambraShape(OUTER_R, 180);
  chassisShape.holes.push(buildAlhambraPath(PHOTO_R - 0.04, 180));
  const chassisGeo = new THREE.ExtrudeGeometry(chassisShape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.038,
    bevelSize: 0.035,
    bevelSegments: 5,
    curveSegments: 1,
  });
  chassisGeo.center();
  const chassisMesh = new THREE.Mesh(chassisGeo, goldPolishedMat);
  locketBody.add(chassisMesh);

  // Natural Hard-Stone Inlay Collar (Mother-of-Pearl / Lapis / Malachite / Carnelian) around the photo!
  const stoneShape = buildAlhambraShape(STONE_OUTER_R, 180);
  stoneShape.holes.push(buildAlhambraPath(PHOTO_R, 180));
  const stoneGeo = new THREE.ExtrudeGeometry(stoneShape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 3,
    curveSegments: 1,
  });
  stoneGeo.center();
  // Assign planar 0..1 UVs so the stone veining maps cleanly across the quatrefoil
  const sPos = stoneGeo.attributes.position;
  const sUv = new Float32Array(sPos.count * 2);
  for (let i = 0; i < sPos.count; i++) {
    sUv[i * 2] = sPos.getX(i) / (STONE_OUTER_R * 2) + 0.5;
    sUv[i * 2 + 1] = sPos.getY(i) / (STONE_OUTER_R * 2) + 0.5;
  }
  stoneGeo.setAttribute('uv', new THREE.BufferAttribute(sUv, 2));
  const stoneMesh = new THREE.Mesh(stoneGeo, hardStoneMat);
  stoneMesh.position.z = 0.088;
  locketBody.add(stoneMesh);

  // Inner 18K Guilloché Sunburst Fillet Ring hugging the photo edge
  const filletShape = buildAlhambraShape(PHOTO_R + 0.035, 180);
  filletShape.holes.push(buildAlhambraPath(PHOTO_R - 0.028, 180));
  const filletGeo = new THREE.ExtrudeGeometry(filletShape, {
    depth: 0.03,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 3,
  });
  filletGeo.center();
  const fPos = filletGeo.attributes.position;
  const fUv = new Float32Array(fPos.count * 2);
  for (let i = 0; i < fPos.count; i++) {
    fUv[i * 2] = fPos.getX(i) / (OUTER_R * 2) + 0.5;
    fUv[i * 2 + 1] = fPos.getY(i) / (OUTER_R * 2) + 0.5;
  }
  filletGeo.setAttribute('uv', new THREE.BufferAttribute(fUv, 2));
  const filletMesh = new THREE.Mesh(filletGeo, goldGuillocheMat);
  filletMesh.position.z = 0.104;
  locketBody.add(filletMesh);

  // Clipped Alhambra Photo Plate + Domed Watch-Crystal Sapphire Glass Front
  const photoPlateGeo = new THREE.ShapeGeometry(buildAlhambraShape(PHOTO_R - 0.01, 180));
  const pPos = photoPlateGeo.attributes.position;
  const pBaseUv = new Float32Array(pPos.count * 2);
  for (let i = 0; i < pPos.count; i++) {
    pBaseUv[i * 2] = pPos.getX(i) / (PHOTO_R * 2) + 0.5;
    pBaseUv[i * 2 + 1] = pPos.getY(i) / (PHOTO_R * 2) + 0.5;
  }
  photoPlateGeo.setAttribute('uv', new THREE.BufferAttribute(pBaseUv.slice(), 2));
  const photoMesh = new THREE.Mesh(photoPlateGeo, photoMat);
  photoMesh.position.z = 0.096;
  locketBody.add(photoMesh);

  // Slightly domed sapphire crystal glass cover for authentic luxury specular reflection
  const glassGeo = photoPlateGeo.clone();
  const gPos = glassGeo.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    const gx = gPos.getX(i);
    const gy = gPos.getY(i);
    const dome = Math.max(0, 1 - (gx * gx + gy * gy) / (PHOTO_R * PHOTO_R)) * 0.045;
    gPos.setZ(i, dome);
  }
  glassGeo.computeVertexNormals();
  const glassMesh = new THREE.Mesh(glassGeo, sapphireGlassMat);
  glassMesh.position.z = 0.108;
  locketBody.add(glassMesh);

  // Solid 18K Guilloché Sunburst Engraved Reverse Plate (so flipping/tilting 180° reveals authentic VCA Guilloché!)
  const backPlateGeo = new THREE.ExtrudeGeometry(buildAlhambraShape(OUTER_R - 0.04, 180), {
    depth: 0.03,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 3,
  });
  backPlateGeo.center();
  const bPos = backPlateGeo.attributes.position;
  const bUv = new Float32Array(bPos.count * 2);
  for (let i = 0; i < bPos.count; i++) {
    bUv[i * 2] = bPos.getX(i) / (OUTER_R * 2) + 0.5;
    bUv[i * 2 + 1] = bPos.getY(i) / (OUTER_R * 2) + 0.5;
  }
  backPlateGeo.setAttribute('uv', new THREE.BufferAttribute(bUv, 2));
  const backPlateMesh = new THREE.Mesh(backPlateGeo, goldGuillocheMat);
  backPlateMesh.position.z = -0.088;
  locketBody.add(backPlateMesh);

  /* ── 2. "The Joyful Dance of Golden Beads" — 56 Real 3D Double-Row Mirror-Polished Perlée Spheres ── */
  const BEADS_PER_ROW = 56;
  const TOTAL_BEADS = BEADS_PER_ROW * 2; // Front row + Back row (authentic VCA double-beaded contour!)
  const beadGeo = new THREE.SphereGeometry(0.086, 24, 24);
  const perleeInstanced = new THREE.InstancedMesh(beadGeo, goldPolishedMat, TOTAL_BEADS);
  locketBody.add(perleeInstanced);

  const beadTargets = [];
  for (let row = 0; row < 2; row++) {
    const zOff = row === 0 ? 0.074 : -0.074;
    for (let i = 0; i < BEADS_PER_ROW; i++) {
      const a = (i / BEADS_PER_ROW) * Math.PI * 2;
      const r = alhambraRadius(a, OUTER_R + 0.032);
      const tx = Math.cos(a) * r;
      const ty = Math.sin(a) * r;
      // Poetic entrance start: beads spiral in from a wider whimsical halo like dancing notes!
      const scatterAngle = a - 1.35;
      const scatterR = r + 0.85 + (i % 5) * 0.14;
      beadTargets.push({
        tx,
        ty,
        tz: zOff,
        sx: Math.cos(scatterAngle) * scatterR,
        sy: Math.sin(scatterAngle) * scatterR + 0.35,
        sz: zOff + (row === 0 ? 0.55 : -0.55),
        delay: (i / BEADS_PER_ROW) * 0.42 + row * 0.06,
      });
    }
  }

  /* ── 3. Four Signature VCA Rounded Gold Prongs + Brilliant-Cut Diamonds & Star-Flare Glints ── */
  const prongGeo = new THREE.SphereGeometry(0.042, 16, 16);
  const diamondGeo = new THREE.OctahedronGeometry(0.095, 1); // Multi-faceted brilliant cut
  const flareTex = createStarFlareTexture(128);
  const diamondFlares = [];

  // 4 cardinal VCA rounded gold claws holding the photo crystal + 4 brilliant cusp diamonds
  for (let k = 0; k < 4; k++) {
    // Inner rounded VCA clover prongs at N/E/S/W lobe crests
    const lobeAngle = k * (Math.PI / 2);
    const pr = alhambraRadius(lobeAngle, PHOTO_R - 0.005);
    const prong = new THREE.Mesh(prongGeo, goldPolishedMat);
    prong.scale.set(1.15, 0.85, 0.9);
    prong.position.set(Math.cos(lobeAngle) * pr, Math.sin(lobeAngle) * pr, 0.128);
    prong.rotation.z = lobeAngle;
    locketBody.add(prong);

    // 4 Brilliant-cut diamonds nestled in gold collets at the 4 inward Alhambra cusps (45°, 135°, 225°, 315°)
    const cuspAngle = k * (Math.PI / 2) + Math.PI / 4;
    const cr = alhambraRadius(cuspAngle, STONE_OUTER_R - 0.08);
    const dx = Math.cos(cuspAngle) * cr;
    const dy = Math.sin(cuspAngle) * cr;

    const collet = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.05, 24), goldPolishedMat);
    collet.rotation.x = Math.PI / 2;
    collet.position.set(dx, dy, 0.11);
    locketBody.add(collet);

    const diamond = new THREE.Mesh(diamondGeo, diamondMat);
    diamond.scale.set(1, 1, 0.62);
    diamond.position.set(dx, dy, 0.138);
    diamond.rotation.z = cuspAngle;
    locketBody.add(diamond);

    // Subtle 4-point optical star-flare that twinkles sharply when light sweeps past this cusp!
    const flareMat = new THREE.SpriteMaterial({
      map: flareTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0,
    });
    const flare = new THREE.Sprite(flareMat);
    flare.position.set(dx, dy, 0.19);
    flare.scale.set(0.52, 0.52, 1);
    locketBody.add(flare);
    diamondFlares.push({ sprite: flare, mat: flareMat, phase: k * 1.57 });
  }

  /* ── 4. Sculpted Diamond-Set Bail (扣头) + Real 3D Interlocking 18K Forçat Cable Chain ── */
  const bailGroup = new THREE.Group();
  const topY = alhambraRadius(Math.PI / 2, OUTER_R) + 0.14;
  bailGroup.position.set(0, topY, 0);
  locketBody.add(bailGroup);

  const bailLoop = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.048, 18, 36), goldPolishedMat);
  bailLoop.scale.set(0.68, 1.25, 0.9);
  bailGroup.add(bailLoop);

  const bailDiamond = new THREE.Mesh(diamondGeo, diamondMat);
  bailDiamond.scale.set(0.62, 0.62, 0.45);
  bailDiamond.position.set(0, 0.02, 0.058);
  bailGroup.add(bailDiamond);

  // Real 3D interlocking oval cable chain links (左链 + 右链, alternating 90° link orientation!)
  const linkGeo = new THREE.TorusGeometry(0.068, 0.021, 12, 24);
  linkGeo.scale(0.72, 1.32, 0.85);
  const LINKS_PER_SIDE = 38;
  const chainInstanced = new THREE.InstancedMesh(linkGeo, goldPolishedMat, LINKS_PER_SIDE * 2);
  pendantRoot.add(chainInstanced);

  const dummy = new THREE.Object3D();
  function buildChainLinks() {
    let idx = 0;
    const anchorY = topY + 0.14;
    for (const side of [-1, 1]) {
      const p0 = new THREE.Vector3(side * 0.05, anchorY, 0);
      const p1 = new THREE.Vector3(side * 0.72, anchorY + 1.55, 0);
      const p2 = new THREE.Vector3(side * 1.75, anchorY + 3.65, 0);
      const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
      for (let i = 0; i < LINKS_PER_SIDE; i++) {
        const t = i / (LINKS_PER_SIDE - 1);
        const pt = curve.getPoint(t);
        const tan = curve.getTangent(t);
        dummy.position.copy(pt);
        const angleZ = Math.atan2(tan.y, tan.x) - Math.PI / 2;
        dummy.rotation.set(0, i % 2 === 0 ? 0.35 : Math.PI / 2 + 0.35, angleZ);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        chainInstanced.setMatrixAt(idx++, dummy.matrix);
      }
    }
    chainInstanced.instanceMatrix.needsUpdate = true;
  }
  buildChainLinks();

  /* ── 5. Poetic Winter Fairy Stardust Orbiting the Jewel (VCA Holiday Campaign Magic) ── */
  const dustCount = 95;
  const dustPos = new Float32Array(dustCount * 3);
  const dustSeed = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 1.65 + Math.random() * 1.65;
    dustPos[i * 3] = Math.cos(a) * r;
    dustPos[i * 3 + 1] = (Math.random() - 0.5) * 3.4;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 1.4;
    dustSeed[i * 3] = a;
    dustSeed[i * 3 + 1] = r;
    dustSeed[i * 3 + 2] = 0.3 + Math.random() * 0.9;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    size: 0.13,
    map: flareTex,
    color: 0xfff1cf,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const fairyDust = new THREE.Points(dustGeo, dustMat);
  pendantRoot.add(fairyDust);

  /* ── Interactive Pendulum & Pointer Tilt State ── */
  let active = false;
  let rafId = 0;
  let lastT = 0;
  let elapsed = 0;
  let entranceClock = 0;
  let currentPhotoTex = null;

  let hoverX = 0;
  let hoverY = 0;
  let flippedBack = false;
  let flipAngle = 0;
  let pendulumAngle = 0;
  let pendulumVel = 0;

  let dragging = false;
  let dragStartX = 0;
  let dragMoved = 0;
  let userYawOffset = 0;
  let lastTapTime = 0;

  function resize() {
    const w = Math.max(1, canvas.clientWidth || window.innerWidth);
    const h = Math.max(1, canvas.clientHeight || window.innerHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Responsive camera framing so the Alhambra locket fills the screen luxuriously on desktop & mobile
    const fitZ = camera.aspect < 0.78 ? 8.8 / Math.max(0.54, camera.aspect * 1.05) : 8.6;
    camera.position.z = fitZ;
    camera.updateProjectionMatrix();
  }

  /** Test if a client (x, y) pointer lies on the 3D Alhambra pendant (so outer edge clicks close cleanly!). */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function hitPendant(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    ndc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(ndc, camera);
    return raycaster.intersectObjects([chassisMesh, photoMesh, backPlateMesh, stoneMesh], false).length > 0;
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (!active) return;
    if (hitPendant(e.clientX, e.clientY)) {
      dragging = true;
      dragStartX = e.clientX;
      dragMoved = 0;
      canvas.setPointerCapture?.(e.pointerId);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!active) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      hoverX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      hoverY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    }
    if (dragging) {
      const dx = e.clientX - dragStartX;
      dragMoved = Math.max(dragMoved, Math.abs(dx));
      dragStartX = e.clientX;
      userYawOffset += dx * 0.011;
      pendulumVel += dx * 0.00045;
      canvas.style.cursor = 'grabbing';
    } else {
      canvas.style.cursor = hitPendant(e.clientX, e.clientY) ? 'grab' : 'pointer';
    }
  });

  canvas.addEventListener('pointerup', (e) => {
    if (!active) return;
    if (dragging) {
      dragging = false;
      canvas.style.cursor = 'grab';
      // Quick tap on the locket itself gently nudges the pendulum; double-tap flips to admire the Guilloché gold reverse!
      if (dragMoved < 6) {
        const now = performance.now();
        if (now - lastTapTime < 340) {
          flippedBack = !flippedBack;
          userYawOffset = 0;
        } else {
          pendulumVel += (hoverX >= 0 ? -1 : 1) * 0.18;
        }
        lastTapTime = now;
      }
      return;
    }
  });

  function openWithPhoto(src, stoneIndex = 0) {
    resize();
    active = true;
    entranceClock = 0;
    flippedBack = false;
    flipAngle = 0;
    userYawOffset = 0;
    // Initial poetic pendulum swing as the necklace lowers into frame
    pendulumAngle = -0.14;
    pendulumVel = 0.22;
    lastT = performance.now();

    // Select matching Van Cleef hard-stone inlay material (Mother-of-Pearl / Lapis / Malachite / Carnelian)
    const kind = stoneIndex % 4;
    hardStoneMat.map = hardStoneTextures[kind];
    hardStoneMat.iridescence = kind === 0 ? 0.88 : 0.16;
    hardStoneMat.roughness = kind === 0 ? 0.16 : 0.20;
    hardStoneMat.needsUpdate = true;

    const loader = new THREE.TextureLoader();
    loader.load(src, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      const img = tex.image;
      const aspect = (img?.width || 1) / (img?.height || 1);

      // Cover-fit UVs cleanly onto the Alhambra photo plate with slight overscan so zero border gaps appear
      const uvAttr = photoPlateGeo.getAttribute('uv');
      const sx = aspect > 1 ? 1 / aspect : 1;
      const sy = aspect < 1 ? aspect : 1;
      const zoom = 0.90; // slight zoom-in trims rounded sticker borders cleanly
      for (let i = 0; i < uvAttr.count; i++) {
        const u0 = pBaseUv[i * 2] - 0.5;
        const v0 = pBaseUv[i * 2 + 1] - 0.5;
        uvAttr.setXY(i, u0 * sx * zoom + 0.5, v0 * sy * zoom + 0.5);
      }
      uvAttr.needsUpdate = true;

      if (currentPhotoTex) currentPhotoTex.dispose();
      currentPhotoTex = tex;
      photoMat.map = tex;
      photoMat.needsUpdate = true;
    });

    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(render);
  }

  function close() {
    active = false;
    dragging = false;
    cancelAnimationFrame(rafId);
  }

  function render(now) {
    if (!active) return;
    rafId = requestAnimationFrame(render);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    elapsed += dt;
    entranceClock += dt;

    // 1. Graceful Necklace Lowering & Damped Pendulum Physics
    const dropT = Math.min(1, entranceClock / 0.95);
    const dropEase = 1 - Math.pow(1 - dropT, 3);
    pendantRoot.position.y = THREE.MathUtils.lerp(-2.35, -3.65, dropEase);

    // Physical pendulum harmonic restoration (-k * angle - c * vel)
    const springF = -6.8 * pendulumAngle - 2.6 * pendulumVel;
    pendulumVel += springF * dt;
    pendulumAngle += pendulumVel * dt;
    pendulumPivot.rotation.z = pendulumAngle + Math.sin(elapsed * 1.15) * 0.012;

    // 2. Smooth 3D Tilt toward Pointer + Optional 180° Guilloché Reverse Flip
    const targetFlip = (flippedBack ? Math.PI : 0) + userYawOffset;
    flipAngle = THREE.MathUtils.damp(flipAngle, targetFlip, 5.5, dt);
    if (!dragging && Math.abs(userYawOffset) > 0.001) {
      userYawOffset = THREE.MathUtils.damp(userYawOffset, 0, 1.8, dt);
    }

    const targetTiltY = flipAngle + hoverX * 0.28 + Math.sin(elapsed * 0.85) * 0.06;
    const targetTiltX = -hoverY * 0.20 + Math.cos(elapsed * 0.7) * 0.035;
    locketBody.rotation.y = THREE.MathUtils.damp(locketBody.rotation.y, targetTiltY, 7.5, dt);
    locketBody.rotation.x = THREE.MathUtils.damp(locketBody.rotation.x, targetTiltX, 7.5, dt);

    // 3. "The Joyful Dance of Golden Beads" — 56 x 2 Perlée spheres cascade rhythmically into bezel!
    for (let i = 0; i < TOTAL_BEADS; i++) {
      const b = beadTargets[i];
      const localT = THREE.MathUtils.clamp((entranceClock - b.delay) / 0.62, 0, 1);
      // Elastic settle curve for lively jewelry bead snap
      const ease = localT === 1
        ? 1
        : 1 - Math.pow(1 - localT, 3) * Math.cos(localT * Math.PI * 1.35);
      // Subtle ongoing sequential ripple wave around the Perlée rim
      const wave = 1 + 0.025 * Math.sin(elapsed * 3.2 - (i % BEADS_PER_ROW) * 0.28);

      dummy.position.set(
        THREE.MathUtils.lerp(b.sx, b.tx, ease),
        THREE.MathUtils.lerp(b.sy, b.ty, ease),
        THREE.MathUtils.lerp(b.sz, b.tz, ease),
      );
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(Math.max(0.001, localT) * wave);
      dummy.updateMatrix();
      perleeInstanced.setMatrixAt(i, dummy.matrix);
    }
    perleeInstanced.instanceMatrix.needsUpdate = true;

    // 4. Sweeping Studio Glint Light -> Drives Rotating Guilloché Sunburst & Diamond Star-Flares!
    const sweepAngle = elapsed * 1.15 + hoverX * 1.4;
    sweepLight.position.set(
      Math.cos(sweepAngle) * 3.4,
      Math.sin(sweepAngle * 0.8) * 2.6 + 0.8,
      3.8,
    );

    for (let k = 0; k < diamondFlares.length; k++) {
      const df = diamondFlares[k];
      // Sharp diamond glint pulse only when the sweep light catches this cusp angle!
      const glint = Math.pow(Math.max(0, Math.sin(sweepAngle - df.phase)), 14);
      df.mat.opacity = glint * 0.92 * dropEase;
      const s = 0.28 + glint * 0.44;
      df.sprite.scale.set(s, s, 1);
      df.mat.rotation = elapsed * 0.5;
    }

    // 5. Poetic Winter Fairy Stardust swirling softly around the suspended jewel
    const dp = dustGeo.getAttribute('position');
    for (let i = 0; i < dustCount; i++) {
      const a = dustSeed[i * 3] + elapsed * 0.24 * dustSeed[i * 3 + 2];
      const r = dustSeed[i * 3 + 1] + Math.sin(elapsed * 1.2 + i) * 0.14;
      let y = dp.getY(i) + dt * 0.22 * dustSeed[i * 3 + 2];
      if (y > 1.85) y = -1.85;
      dp.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r * 0.55);
    }
    dp.needsUpdate = true;
    dustMat.opacity = 0.68 * dropEase;

    renderer.render(scene, camera);
  }

  window.addEventListener('resize', () => { if (active) resize(); });

  return {
    openWithPhoto,
    close,
    hitPendant,
    flipReverse() {
      flippedBack = !flippedBack;
    },
  };
}
