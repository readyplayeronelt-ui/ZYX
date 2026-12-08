/**
 * 3D Cotton-Paper Origami Greeting Card Scene (adapted & extended from 3d-card-master).
 *
 * Retains 100% of 3d-card-master's tactile studio engine:
 *   - Layered paper-cut cover with real thickness backings & PCFSoftShadowMap
 *   - Baked cold-press cotton relief + metallic gold foil + LampGate pointer lamp
 *   - Living movers UV-warp shader, warm cabin window glow, falling snow & sparkle bursts
 *   - Free drag-to-orbit with inertia coasting + left-hinged spring page flip with bowing
 *
 * Extended with:
 *   - Image 1 (girl-teddy-sticker.webp) & Origami Crane raised on the cover with baked relief
 *   - Inside 3D Origami Art: pop-up folded crane, spine accordion pleats, diagonal origami pocket
 *   - Three interactive 3D pull-out cards (Card 1: Image 2 Christmas Card, Card 2: Lake Fireworks,
 *     Card 3: Polar Aurora Tree) with hover lift, pull-out animation & raycast selection
 */
import * as THREE from './vendor/three.module.min.js';
import {
  CARD_W,
  CARD_H,
  CARD_THICKNESS,
  BEND_SEGMENTS,
  OPEN_MAX,
  LAYER_BACKING_DEPTH,
  layerZ,
  layerFrame,
} from './layout.js';
import { captureBendBuffers, applyBow } from './bend.js';
import {
  stepHinge,
  stepSpring,
  LAYOUT_SPRING,
  LAYOUT_BEND_AMP,
  HINGE_SPRING_REDUCED,
} from './motion.js';
import {
  createInsideLeftCanvas,
  createInsideRightBaseCanvas,
  createBackCanvas,
  createSnowfallCanvas,
  createSnowMaskCanvas,
  createCardShadowTexture,
  buildPaperNormalTile,
  CARD_SHADOW_PAD_X,
  CARD_SHADOW_PAD_Y,
  CARD_SHADOW_OFFSET,
} from './surfaces.js';
import { createLampGate } from './lampGate.js';
import {
  DEFAULT_WINTER_LIVE,
  createLiveRuntime,
  kickMovers,
  stepLive,
  packMoverUniforms,
  resolveLiveTap,
  coverLocalToPx,
  coverPxToLocal,
  installMoverShader,
} from './live.js';
import { createCardParticles, createSparkleTexture } from './particles.js';
import { createOrigamiSpread } from './origami.js';

const CAMERA_FOV = 30;
const FIT_HEIGHT = 0.56;
const FIT_WIDTH_CLOSED = 0.72;
const FIT_WIDTH_OPEN = 0.86;
const DOCK_RESERVE = 0.02;
const MOBILE_ASPECT_FLOOR = 0.46;

const LAYER_BACKING_TONE = new THREE.Color(0.74, 0.7, 0.64);
const LIFT_SEGMENTS = 16;
const BOW_AMP = LAYOUT_BEND_AMP;

const ORBIT_LIMIT = { yaw: 1.12, pitch: 0.56 };
const ORBIT_PER_PX = { yaw: 0.0065, pitch: 0.005 };
const COAST_DAMPING = 5;

const DEFAULT_WINTER = {
  snowArea: [218, 140, 504, 655],
  glow: { at: [418, 640], color: '#ffd27a', size: 0.5, intensity: 0.68, flicker: true },
  particles: { kind: 'snow', area: [218, 140, 504, 655], count: 44, size: 0.15 },
};

function distanceFor(size, fraction, halfFovTan) {
  return size / (fraction * 2 * halfFovTan);
}

function fitStage(cardW, cardH, fovDeg, aspect) {
  const tanV = Math.tan(THREE.MathUtils.degToRad(fovDeg / 2));
  const aspectClosed = aspect < 1 ? Math.max(aspect, MOBILE_ASPECT_FLOOR) : aspect;
  const aspectOpen = Math.max(aspect, MOBILE_ASPECT_FLOOR);
  return {
    closedZ: Math.max(
      distanceFor(cardH, FIT_HEIGHT, tanV),
      distanceFor(cardW, FIT_WIDTH_CLOSED, tanV * aspectClosed),
    ),
    openZ: Math.max(
      distanceFor(cardH, FIT_HEIGHT + 0.04, tanV),
      distanceFor(cardW * 2.08, FIT_WIDTH_OPEN, tanV * aspectOpen),
    ),
    // Slight positive camera Y shifts the card slightly lower so top header never touches it
    camYPerZ: 0.028 * 2 * tanV,
  };
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

async function loadJSON(src) {
  const res = await fetch(src);
  if (!res.ok) throw new Error(`Failed to load ${src}: ${res.status}`);
  return res.json();
}

function makeTexture(source, anisotropy, isColor = true) {
  const tex = new THREE.Texture(source);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function surfaceTextures(normalImg, surfaceImg, anisotropy) {
  return {
    normal: makeTexture(normalImg, anisotropy, false),
    surface: makeTexture(surfaceImg, anisotropy, false),
  };
}

function putSurface(mat, s) {
  mat.normalMap = s.normal;
  mat.normalScale.set(1, 1);
  mat.roughnessMap = s.surface;
  mat.metalnessMap = s.surface;
  mat.roughness = 1;
  mat.metalness = 1;
}

function drawInsideLeftDedication(canvas, recipient) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const w = canvas.width;
  const h = canvas.height;

  // Delicate gold inner border frame
  ctx.save();
  ctx.strokeStyle = 'rgba(196, 162, 92, 0.34)';
  ctx.lineWidth = 2;
  ctx.strokeRect(46, 46, w - 92, h - 92);
  ctx.strokeStyle = 'rgba(196, 162, 92, 0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(58, 58, w - 116, h - 116);

  // Subtle folded-paper corner flourishes
  ctx.fillStyle = 'rgba(150, 124, 86, 0.68)';
  ctx.font = 'italic 24px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('WINTER ORIGAMI LETTER', w / 2, 134);

  // Dedication below the 3D origami crane
  ctx.fillStyle = 'rgba(72, 56, 44, 0.88)';
  ctx.font = '600 34px "Songti SC", "Noto Serif SC", "Microsoft YaHei", serif';
  const greeting = recipient ? `致亲爱的 ${recipient}` : '致特别的你';
  ctx.fillText(greeting, w / 2, h - 252);

  ctx.fillStyle = 'rgba(128, 108, 86, 0.82)';
  ctx.font = '24px "Songti SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('纸鹤衔着冬夜的星光', w / 2, h - 196);
  ctx.fillText('右侧信袋里，藏着三份为你准备的惊喜', w / 2, h - 154);

  ctx.strokeStyle = 'rgba(202, 166, 94, 0.48)';
  ctx.beginPath();
  ctx.moveTo(w / 2 - 110, h - 112);
  ctx.lineTo(w / 2 + 110, h - 112);
  ctx.stroke();

  ctx.fillStyle = 'rgba(154, 128, 92, 0.72)';
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText('Warm & Cozy · Dec 2026', w / 2, h - 78);
  ctx.restore();
  return canvas;
}

function drawInsideRightHeader(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const w = canvas.width;
  const h = canvas.height;
  ctx.save();
  ctx.strokeStyle = 'rgba(196, 162, 92, 0.34)';
  ctx.lineWidth = 2;
  ctx.strokeRect(46, 46, w - 92, h - 92);
  ctx.fillStyle = 'rgba(156, 128, 84, 0.72)';
  ctx.font = 'italic 22px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('PULL OUT THREE MEMORIES', w / 2, 114);
  ctx.fillStyle = 'rgba(104, 86, 68, 0.78)';
  ctx.font = '23px "Songti SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('轻触抽出三张冬日立体卡片', w / 2, 152);
  ctx.restore();
  return canvas;
}

export async function createOrigamiCardScene(canvas, options = {}) {
  if (!canvas || typeof canvas.getContext !== 'function') {
    throw new Error('createOrigamiCardScene: canvas required');
  }
  const basePath = (options.basePath || './card').replace(/\/$/, '');
  const resolveAsset = (rel) => `${basePath}/${rel.replace(/^\.\//, '')}`;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene();
  scene.background = null;
  renderer.setClearAlpha(0);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(createRoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.28;

  scene.add(new THREE.AmbientLight(0xfff9f8, 1.32));
  scene.add(new THREE.HemisphereLight(0xfffaf6, 0xe0d2cc, 0.48));
  const key = new THREE.DirectionalLight(0xfff8f0, 1.48);
  key.position.set(6.4, 4.9, 3.6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 20;
  key.shadow.camera.left = -4.5;
  key.shadow.camera.right = 4.5;
  key.shadow.camera.top = 4.5;
  key.shadow.camera.bottom = -4.5;
  key.shadow.bias = -0.0005;
  scene.add(key);
  const keyTarget = new THREE.Object3D();
  scene.add(keyTarget);
  key.target = keyTarget;

  const rim = new THREE.DirectionalLight(0xdce8ff, 0.68);
  rim.position.set(-5.5, -2.0, 2.8);
  scene.add(rim);

  const outer = new THREE.Group();
  const center = new THREE.Group();
  outer.add(center);
  scene.add(outer);

  const lampGate = createLampGate();
  const hoverLamp = new THREE.PointLight(0xfff6e5, 0, 2.1, 1.35);
  hoverLamp.position.set(CARD_W / 2, 0, 0.6);
  center.add(hoverLamp);

  const paperNormalTex = makeTexture(
    pixelsToCanvas(buildPaperNormalTile(512, 24)),
    maxAnisotropy,
    false,
  );
  paperNormalTex.wrapS = THREE.RepeatWrapping;
  paperNormalTex.wrapT = THREE.RepeatWrapping;
  paperNormalTex.repeat.set(3.5, 3.5 * (CARD_H / CARD_W));

  const edge = new THREE.MeshPhysicalMaterial({
    color: 0xe6ddd1,
    roughness: 0.9,
    metalness: 0,
    normalMap: paperNormalTex,
    normalScale: new THREE.Vector2(0.8, 0.8),
  });
  const cover = new THREE.MeshStandardMaterial({
    roughness: 0.6,
    metalness: 0.55,
    normalMap: paperNormalTex,
    normalScale: new THREE.Vector2(1, 1),
  });
  const insideLeft = new THREE.MeshPhysicalMaterial({
    roughness: 0.86,
    metalness: 0.01,
    normalMap: paperNormalTex,
    normalScale: new THREE.Vector2(0.9, 0.9),
  });
  insideLeft.color = new THREE.Color(0xffffff);
  const insideRightBase = new THREE.MeshPhysicalMaterial({
    roughness: 0.86,
    metalness: 0.01,
    normalMap: paperNormalTex,
    normalScale: new THREE.Vector2(0.9, 0.9),
  });
  const back = new THREE.MeshStandardMaterial({
    roughness: 0.88,
    metalness: 0.01,
    normalMap: paperNormalTex,
    normalScale: new THREE.Vector2(0.9, 0.9),
  });

  const moverShader = installMoverShader(cover, 940, 1316);
  for (const m of [edge, cover, insideLeft, insideRightBase, back]) {
    lampGate.install(m);
  }

  const rightGeo = new THREE.BoxGeometry(CARD_W, CARD_H, CARD_THICKNESS, BEND_SEGMENTS, 1, 1);
  const rightMesh = new THREE.Mesh(rightGeo, [edge, edge, edge, edge, insideRightBase, back]);
  rightMesh.position.set(CARD_W / 2, 0, 0);
  rightMesh.castShadow = true;
  rightMesh.receiveShadow = true;
  center.add(rightMesh);

  const frontPivot = new THREE.Group();
  frontPivot.position.set(0, 0, CARD_THICKNESS * 0.5 + 0.026);
  center.add(frontPivot);

  const frontGeo = new THREE.BoxGeometry(CARD_W, CARD_H, CARD_THICKNESS, BEND_SEGMENTS, 1, 1);
  const coverMesh = new THREE.Mesh(frontGeo, [edge, edge, edge, edge, cover, insideLeft]);
  coverMesh.position.set(CARD_W / 2, 0, CARD_THICKNESS * 0.5);
  coverMesh.castShadow = true;
  coverMesh.receiveShadow = true;
  frontPivot.add(coverMesh);

  const shadowTex = makeTexture(createCardShadowTexture(), maxAnisotropy);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.82,
  });
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(CARD_W * CARD_SHADOW_PAD_X, CARD_H * CARD_SHADOW_PAD_Y),
    shadowMat,
  );
  shadowPlane.position.set(CARD_SHADOW_OFFSET.x, CARD_SHADOW_OFFSET.y, CARD_SHADOW_OFFSET.z);
  outer.add(shadowPlane);

  /* Load layout.json + art + baked relief maps + 3 pull-out card textures */
  const layout = await loadJSON(resolveAsset('./art/layout.json'));
  const coverW = (layout.size && layout.size[0]) || 940;
  const coverH = (layout.size && layout.size[1]) || 1316;
  moverShader.setSize(coverW, coverH);

  let bakedByName = null;
  try {
    const manifest = await loadJSON(resolveAsset('./art/baked/manifest.json'));
    bakedByName = new Map(manifest.entries.map((e) => [e.name, e]));
  } catch {
    bakedByName = null;
  }
  const baked = (name) => {
    const entry = bakedByName && bakedByName.get(name);
    if (!entry) return Promise.resolve(null);
    return loadImage(resolveAsset(`./art/baked/${entry.normal}`)).then((normal) =>
      loadImage(resolveAsset(`./art/baked/${entry.surface}`)).then((surface) => ({ normal, surface })),
    );
  };

  const baseImg = await loadImage(resolveAsset(layout.base));
  const coverReliefImgs = await baked('base');
  const itemImages = await Promise.all(
    (layout.items || []).map(async (it) => {
      const img = await loadImage(resolveAsset(it.src));
      const reliefImgs = await baked(`layer-${it.id}`);
      return { spec: it, img, reliefImgs };
    }),
  );

  // Load 3 pull-out card artworks & their baked cotton/foil relief maps
  const pulloutTextures = await Promise.all(
    [1, 2, 3].map(async (idx) => {
      const [colImg, normImg, surfImg] = await Promise.all([
        loadImage(resolveAsset(`./art/elements/pullout-card-${idx}.webp`)),
        loadImage(resolveAsset(`./art/baked/pullout-${idx}-normal.webp`)).catch(() => null),
        loadImage(resolveAsset(`./art/baked/pullout-${idx}-surface.webp`)).catch(() => null),
      ]);
      return {
        color: makeTexture(colImg, maxAnisotropy, true),
        normal: normImg ? makeTexture(normImg, maxAnisotropy, false) : null,
        surface: surfImg ? makeTexture(surfImg, maxAnisotropy, false) : null,
      };
    }),
  );

  cover.map = makeTexture(baseImg, maxAnisotropy);
  if (coverReliefImgs) {
    const s = surfaceTextures(coverReliefImgs.normal, coverReliefImgs.surface, maxAnisotropy);
    putSurface(cover, s);
    cover.envMap = envRT.texture;
    cover.envMapIntensity = 0.65;
  } else {
    cover.metalness = 0.02;
    cover.roughness = 0.84;
  }
  cover.needsUpdate = true;

  /* Inside pages + back motif */
  const motifImg = layout.motifs && layout.motifs[0]
    ? await loadImage(resolveAsset(layout.motifs[0].src)).catch(() => null)
    : null;
  const backLine = layout.backLine || 'Winter Origami Letter · Dec 2026';

  function refreshInsideLeft(recipientText) {
    const leftCanvas = createInsideLeftCanvas(null, null);
    drawInsideLeftDedication(leftCanvas, recipientText || '');
    if (insideLeft.map) insideLeft.map.dispose();
    insideLeft.map = makeTexture(leftCanvas, maxAnisotropy);
    insideLeft.needsUpdate = true;
  }
  refreshInsideLeft(options.recipient || '');

  const rightCanvas = drawInsideRightHeader(createInsideRightBaseCanvas());
  insideRightBase.map = makeTexture(rightCanvas, maxAnisotropy);
  insideRightBase.needsUpdate = true;

  back.map = makeTexture(
    createBackCanvas(
      motifImg ? baseImg : null,
      motifImg ? { at: [0.5, 0.56], width: 0.24, crop: motifImg } : null,
      backLine,
    ),
    maxAnisotropy,
  );
  back.needsUpdate = true;

  /* Raised paper-cut pieces on cover */
  const lifted = itemImages.map((item, idx) => {
    const f = layerFrame(item.spec.box, item.img.width, item.img.height);
    const geo = new THREE.PlaneGeometry(f.w, f.h, LIFT_SEGMENTS, 1);
    geo.translate(f.cx, f.cy, layerZ(item.spec.lift));
    const map = makeTexture(item.img, maxAnisotropy);
    let mat;
    if (item.reliefImgs) {
      const relief = surfaceTextures(item.reliefImgs.normal, item.reliefImgs.surface, maxAnisotropy);
      mat = new THREE.MeshStandardMaterial({
        map,
        normalMap: relief.normal,
        metalnessMap: relief.surface,
        roughnessMap: relief.surface,
        metalness: 1,
        roughness: 1,
        envMap: envRT.texture,
        envMapIntensity: 0.92,
        alphaTest: 0.45,
      });
    } else {
      mat = new THREE.MeshStandardMaterial({
        map,
        roughness: 0.78,
        metalness: 0.04,
        alphaTest: 0.45,
      });
    }
    lampGate.install(mat, 1);
    const backingMat = new THREE.MeshStandardMaterial({
      map,
      color: LAYER_BACKING_TONE,
      roughness: 0.9,
      alphaTest: 0.45,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const backing = new THREE.Mesh(geo, backingMat);
    backing.position.z = -LAYER_BACKING_DEPTH;
    backing.castShadow = true;
    mesh.add(backing);
    coverMesh.add(mesh);
    return {
      mesh,
      baseZ: item.spec.lift,
      bob: item.spec.bob || 0,
      phase: idx * 1.3,
      impulse: 0,
      geometry: geo,
      bend: captureBendBuffers(geo),
    };
  });

  /* Inside 3D Origami Spread + 3 Pull-Out Cards */
  const origami = createOrigamiSpread({
    frontPivot,
    center,
    paperNormalTex,
    envTexture: envRT.texture,
    lampGate,
    pulloutTextures,
  });

  /* Living movers + snowfall + warm cottage glow */
  const liveSpec = DEFAULT_WINTER_LIVE;
  const liveRt = createLiveRuntime(liveSpec);
  moverShader.setMovers(packMoverUniforms(liveSpec, liveRt));

  const area = DEFAULT_WINTER.particles.area;
  const particleBounds = {
    xMin: (area[0] / coverW) * CARD_W,
    xMax: ((area[0] + area[2]) / coverW) * CARD_W,
    yMax: (0.5 - area[1] / coverH) * CARD_H,
    yMin: (0.5 - (area[1] + area[3]) / coverH) * CARD_H,
  };
  const cardParticles = createCardParticles({
    kind: 'snow',
    count: DEFAULT_WINTER.particles.count,
    size: DEFAULT_WINTER.particles.size,
    z: CARD_THICKNESS + 0.04,
    bounds: particleBounds,
  });
  frontPivot.add(cardParticles.points);

  const snowfallTex = makeTexture(createSnowfallCanvas(), maxAnisotropy, false);
  snowfallTex.wrapS = THREE.RepeatWrapping;
  snowfallTex.wrapT = THREE.RepeatWrapping;
  const snowfallMat = new THREE.MeshBasicMaterial({
    map: snowfallTex,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const snowfallMesh = new THREE.Mesh(new THREE.PlaneGeometry(CARD_W, CARD_H), snowfallMat);
  snowfallMesh.position.set(CARD_W / 2, 0, CARD_THICKNESS + 0.003);
  frontPivot.add(snowfallMesh);
  try {
    const coverComposite = await loadImage(resolveAsset(layout.cover));
    snowfallMat.alphaMap = makeTexture(createSnowMaskCanvas(coverComposite, area), maxAnisotropy, false);
    snowfallMat.needsUpdate = true;
  } catch {
    // optional
  }

  const glowSpec = DEFAULT_WINTER.glow;
  const glowHex = new THREE.Color(glowSpec.color).getHex();
  const glowSpriteMat = new THREE.SpriteMaterial({
    map: makeTexture(makeGlowCanvas(), maxAnisotropy),
    color: glowHex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const glowSprite = new THREE.Sprite(glowSpriteMat);
  const gx = (glowSpec.at[0] / coverW) * CARD_W;
  const gy = (0.5 - glowSpec.at[1] / coverH) * CARD_H;
  glowSprite.position.set(gx, gy, CARD_THICKNESS + 0.045);
  glowSprite.scale.set(glowSpec.size * 1.05, glowSpec.size * 1.05, 1);
  frontPivot.add(glowSprite);
  const glowLight = new THREE.PointLight(glowHex, glowSpec.intensity, 1.45);
  glowLight.position.set(gx, gy, CARD_THICKNESS + 0.35);
  frontPivot.add(glowLight);

  /* Golden sparkle burst */
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const motion = reducedMotion ? 0 : 1;
  const hingeParams = reducedMotion ? HINGE_SPRING_REDUCED : undefined;

  const burstCount = reducedMotion ? 24 : 115;
  const burstPositions = new Float32Array(burstCount * 3);
  const burstVelocities = new Float32Array(burstCount * 3);
  const burstGeo = new THREE.BufferGeometry();
  burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPositions, 3));
  const burstMat = new THREE.PointsMaterial({
    size: 0.17,
    color: 0xe6b244,
    map: createSparkleTexture(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const burstParticles = new THREE.Points(burstGeo, burstMat);
  scene.add(burstParticles);

  let burstTimer = 0;
  function triggerBurst(origin) {
    if (reducedMotion) return;
    burstTimer = origin ? 1.05 : 1.55;
    const posAttr = burstGeo.getAttribute('position');
    const spread = origin ? 0.12 : 1;
    for (let i = 0; i < burstCount; i += 1) {
      posAttr.setXYZ(
        i,
        (origin ? origin.x : 0) + (Math.random() - 0.5) * 0.55 * spread,
        (origin ? origin.y : 0) + (Math.random() - 0.5) * 2.3 * spread,
        (origin ? origin.z : 0.4) + Math.random() * 0.3 * spread,
      );
      const angle = Math.random() * Math.PI * 2;
      const speed = (0.8 + Math.random() * 2.1) * (origin ? 0.45 : 1);
      burstVelocities[i * 3] = Math.cos(angle) * speed;
      burstVelocities[i * 3 + 1] = Math.sin(angle) * speed * 0.75 + 0.42;
      burstVelocities[i * 3 + 2] = (Math.random() - 0.15) * 1.4;
    }
    posAttr.needsUpdate = true;
  }

  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.1, 100);
  let stage = fitStage(CARD_W, CARD_H, CAMERA_FOV, 1);
  const raycaster = new THREE.Raycaster();
  const rayNdc = new THREE.Vector2();

  const bends = {
    cover: captureBendBuffers(frontGeo),
    right: captureBendBuffers(rightGeo),
  };

  let openTarget = 0;
  let hinge = { x: 0, v: 0 };
  let layoutSpring = { x: 0, v: 0 };
  let orbitX = 0;
  let orbitY = 0;
  let orbitVX = 0;
  let orbitVY = 0;
  let dragging = false;
  let hoverX = 0;
  let hoverY = 0;
  let pointerOver = false;
  let lampWanted = 0;
  let wind = 0;
  const sweepWind = { x: 0, y: 0 };
  let glowFlare = 0;
  let releasedImpulse = 0;
  let greeted = false;
  let paused = false;
  let disposed = false;
  let rafId = 0;
  let elapsed = 0;
  let lastT = performance.now();
  let lastAngle = Number.NaN;
  let lastBend = Number.NaN;

  function setRayFromClient(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    rayNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -(2 * ((clientY - rect.top) / rect.height)) + 1,
    );
    raycaster.setFromCamera(rayNdc, camera);
    return true;
  }

  function raycastPullout(clientX, clientY) {
    if (openTarget < 0.5 || hinge.x / OPEN_MAX < 0.45) return null;
    if (!setRayFromClient(clientX, clientY)) return null;
    const hits = raycaster.intersectObjects(origami.pulloutMeshes, false);
    if (!hits.length) return null;
    return {
      id: hits[0].object.userData.pulloutId,
      index: hits[0].object.userData.pulloutIndex,
      point: hits[0].point,
    };
  }

  function raycastCard(clientX, clientY) {
    if (!setRayFromClient(clientX, clientY)) return false;
    const targets = openTarget > 0.5
      ? [coverMesh, rightMesh, ...origami.pulloutMeshes]
      : [coverMesh, rightMesh];
    return raycaster.intersectObjects(targets, false).length > 0;
  }

  function raycastCover(clientX, clientY) {
    if (!setRayFromClient(clientX, clientY)) return null;
    const hits = raycaster.intersectObject(coverMesh, false);
    const hit = hits.find((h) => h.face);
    if (!hit) return null;
    return { point: hit.point, local: coverMesh.worldToLocal(hit.point.clone()) };
  }

  function resize() {
    const parent = canvas.parentElement;
    const w = Math.max(1, (parent ? parent.clientWidth : 0) || canvas.clientWidth || window.innerWidth);
    const h = Math.max(1, (parent ? parent.clientHeight : 0) || canvas.clientHeight || window.innerHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    stage = fitStage(CARD_W, CARD_H, CAMERA_FOV, w / h);
    camera.updateProjectionMatrix();
  }

  function layoutCard(dt) {
    const wasStill = hinge.v === 0 && layoutSpring.v === 0;
    hinge = stepHinge(hinge, openTarget * OPEN_MAX, dt, hingeParams);
    layoutSpring = stepSpring(layoutSpring, openTarget > 0.5 ? 1 : 0, LAYOUT_SPRING, dt);
    const angle = hinge.x;
    const progress = THREE.MathUtils.clamp(angle / OPEN_MAX, 0, 1);

    const bowMix = Math.sin(Math.min(Math.PI, angle / OPEN_MAX) * Math.PI);
    const bend = BOW_AMP * bowMix;
    if (wasStill && bend === 0 && lastBend === 0 && angle === lastAngle) return progress;
    lastBend = bend;
    lastAngle = angle;

    frontPivot.rotation.y = -angle;
    applyBow(frontGeo, CARD_W, bend, bends.cover);
    for (const lm of lifted) applyBow(lm.geometry, CARD_W, bend, lm.bend);
    applyBow(rightGeo, CARD_W, bend * 0.35, bends.right);

    const shade = 1 - 0.42 * bowMix;
    insideLeft.color.setRGB(1, 1, 1).multiplyScalar(shade);
    insideRightBase.color.setRGB(1, 1, 1).multiplyScalar(1 - 0.25 * (1 - shade));

    center.position.x = (-CARD_W / 2) * (1 - layoutSpring.x);

    const footLeft = Math.min(0, CARD_W * Math.cos(angle));
    const footW = CARD_W - footLeft;
    shadowPlane.position.x = center.position.x + (footLeft + CARD_W) / 2 + CARD_SHADOW_OFFSET.x;
    shadowPlane.scale.set(
      (footW + CARD_W * (CARD_SHADOW_PAD_X - 1)) / (CARD_W * CARD_SHADOW_PAD_X),
      1,
      1,
    );
    return progress;
  }

  function frame(now) {
    if (disposed) return;
    rafId = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    if (paused || document.hidden) return;
    elapsed += dt;

    if (!greeted && !reducedMotion && elapsed > 0.45) {
      greeted = true;
      if (liveSpec.greet && liveSpec.greet.length) kickMovers(liveRt, liveSpec.greet, 0.75);
    }

    const progress = layoutCard(dt);
    const openFade = 1 - Math.min(1, progress * 1.4);

    if (!dragging && (orbitVX !== 0 || orbitVY !== 0)) {
      const decay = Math.exp(-COAST_DAMPING * dt);
      const step = (1 - decay) / COAST_DAMPING;
      orbitY = THREE.MathUtils.clamp(orbitY + orbitVX * ORBIT_PER_PX.yaw * step, -ORBIT_LIMIT.yaw, ORBIT_LIMIT.yaw);
      orbitX = THREE.MathUtils.clamp(orbitX + orbitVY * ORBIT_PER_PX.pitch * step, -ORBIT_LIMIT.pitch, ORBIT_LIMIT.pitch);
      orbitVX *= decay;
      orbitVY *= decay;
      if (Math.hypot(orbitVX, orbitVY) < 5) {
        orbitVX = 0;
        orbitVY = 0;
      }
    }

    const windDecay = Math.exp(-dt * 4.5);
    wind *= windDecay;
    sweepWind.x *= windDecay;
    sweepWind.y *= windDecay;
    glowFlare = Math.max(0, glowFlare - dt * 1.25);

    const floatFactor = openFade * motion;
    const floatY = Math.sin(elapsed * 1.15) * 0.016 * floatFactor;
    const floatRotZ = Math.sin(elapsed * 0.8) * 0.004 * floatFactor;
    const baseRotX = 0.012 * openFade;
    const baseRotY = -0.035 * openFade;

    const hoverTiltFactor = openTarget > 0.5 ? 0.025 : 0.08;
    const targetRotX = baseRotX + orbitX + hoverY * (hoverTiltFactor * 0.75);
    const targetRotY = baseRotY + orbitY + hoverX * hoverTiltFactor;
    const ease = 1 - Math.exp(-dt * 8);
    outer.position.y += (floatY - outer.position.y) * ease;
    outer.rotation.x += (targetRotX - outer.rotation.x) * ease;
    outer.rotation.y += (targetRotY - outer.rotation.y) * ease;
    outer.rotation.z += (floatRotZ - outer.rotation.z) * ease;

    keyTarget.position.x = THREE.MathUtils.lerp(keyTarget.position.x, (hoverX + orbitY * 0.4) * 1.2, 1 - Math.exp(-dt * 4));
    keyTarget.position.y = THREE.MathUtils.lerp(keyTarget.position.y, (-hoverY - orbitX * 0.4) * 0.9, 1 - Math.exp(-dt * 4));

    const targetLamp = pointerOver ? lampWanted : 0;
    hoverLamp.intensity = THREE.MathUtils.lerp(hoverLamp.intensity, targetLamp, 1 - Math.exp(-dt * 8));

    const zTarget = THREE.MathUtils.lerp(stage.closedZ, stage.openZ, layoutSpring.x);
    camera.position.x = 0;
    camera.position.z += (zTarget - camera.position.z) * Math.min(1, dt * 8);
    camera.position.y = stage.camYPerZ * camera.position.z;

    if (!reducedMotion && progress < 0.95) {
      stepLive(liveRt, dt * motion, wind);
      moverShader.writePose(liveRt);
    }

    const flick = reducedMotion
      ? 1
      : 1 + Math.sin(elapsed * 5.2) * 0.07 + Math.sin(elapsed * 13.7) * 0.04 + Math.sin(elapsed * 1.9) * 0.05;
    const flare = 1 + glowFlare * 1.6;
    glowLight.intensity = glowSpec.intensity * flick * flare * (0.15 + 0.85 * openFade);
    glowSprite.visible = progress < 0.7;
    glowSpriteMat.opacity = Math.min(1, 0.68 * flick * flare * (0.2 + 0.8 * openFade));

    cardParticles.points.visible = progress < 0.9;
    cardParticles.points.material.opacity = 0.92 * openFade;
    cardParticles.update(dt, elapsed, particleBounds, sweepWind, motion);

    snowfallMat.opacity = 0.9 * openFade;
    snowfallMesh.visible = progress < 0.9;
    if (!reducedMotion) snowfallTex.offset.y = (snowfallTex.offset.y - dt * 0.02) % 1;

    // Update 3D origami pop-up crane, spine pleats, and 3 pull-out cards
    origami.update(dt, elapsed, progress);

    const impulse = releasedImpulse;
    releasedImpulse = Math.max(0, releasedImpulse - dt * 1.8);
    if (!reducedMotion) {
      for (const lm of lifted) {
        lm.impulse = Math.max(lm.impulse, impulse * 0.6);
        lm.mesh.position.z = Math.sin(elapsed * 2.1 + lm.phase) * (lm.bob + lm.impulse * 0.015);
        lm.impulse = Math.max(0, lm.impulse - dt * 2.4);
      }
    }

    if (burstTimer > 0) {
      burstTimer = Math.max(0, burstTimer - dt);
      const bAttr = burstGeo.getAttribute('position');
      for (let i = 0; i < burstCount; i += 1) {
        const bx = bAttr.getX(i) + burstVelocities[i * 3] * dt;
        const by = bAttr.getY(i) + burstVelocities[i * 3 + 1] * dt;
        const bz = bAttr.getZ(i) + burstVelocities[i * 3 + 2] * dt;
        burstVelocities[i * 3 + 1] -= 0.75 * dt;
        bAttr.setXYZ(i, bx, by, bz);
      }
      bAttr.needsUpdate = true;
      burstMat.opacity = Math.min(0.95, burstTimer / 1.05);
    } else {
      burstMat.opacity = 0;
    }

    lampGate.update(hoverLamp, camera);
    renderer.render(scene, camera);
  }

  resize();
  window.addEventListener('resize', resize);
  const resizeObserver = canvas.parentElement && typeof ResizeObserver !== 'undefined'
    ? new ResizeObserver(resize)
    : null;
  if (resizeObserver && canvas.parentElement) resizeObserver.observe(canvas.parentElement);

  camera.position.set(0, stage.camYPerZ * stage.closedZ, stage.closedZ);
  rafId = requestAnimationFrame((t) => {
    lastT = t;
    frame(t);
  });

  return {
    setOpen(open) {
      const next = open ? 1 : 0;
      if (next === 1 && openTarget === 0) {
        triggerBurst();
        orbitX = 0;
        orbitY = 0;
        orbitVX = 0;
        orbitVY = 0;
      }
      if (next === 0) {
        origami.setHovered(null);
        origami.setPulled(null);
      }
      openTarget = next;
    },
    isOpen() {
      return openTarget > 0.5;
    },
    setRecipient(name) {
      refreshInsideLeft(name);
    },
    setPaused(v) {
      paused = Boolean(v);
      if (!paused) {
        lastT = performance.now();
        resize();
      }
    },
    setHoveredPullout(id) {
      origami.setHovered(id);
    },
    setPulledCard(id, burstPoint = null) {
      origami.setPulled(id);
      if (id) triggerBurst(burstPoint || new THREE.Vector3(1.1, 0.4, 0.55));
    },
    hitPullout(clientX, clientY) {
      return raycastPullout(clientX, clientY);
    },
    setPointer(clientX, clientY, over, vxPx = 0, vyPx = 0) {
      pointerOver = Boolean(over);
      if (!pointerOver) {
        hoverX = 0;
        hoverY = 0;
        lampWanted = 0;
        origami.setHovered(null);
        return null;
      }
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        hoverX = THREE.MathUtils.clamp(((clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
        hoverY = THREE.MathUtils.clamp(((clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
      }
      if (Number.isFinite(vxPx)) {
        wind = THREE.MathUtils.clamp(wind + vxPx * 0.0011, -1, 1);
        sweepWind.x = THREE.MathUtils.clamp(sweepWind.x + vxPx * 0.005, -4, 4);
      }
      if (Number.isFinite(vyPx)) {
        sweepWind.y = THREE.MathUtils.clamp(sweepWind.y - vyPx * 0.005, -4, 4);
      }

      if (openTarget > 0.5) {
        const hitCard = raycastPullout(clientX, clientY);
        origami.setHovered(hitCard ? hitCard.id : null);
        if (hitCard) {
          const inCenter = center.worldToLocal(hitCard.point.clone());
          hoverLamp.position.set(inCenter.x, inCenter.y, CARD_THICKNESS + 0.65);
          lampWanted = 1.45;
        } else {
          lampWanted = 0.4;
        }
        return hitCard ? hitCard.id : null;
      }

      const hit = raycastCover(clientX, clientY);
      if (hit) {
        const inCenter = center.worldToLocal(hit.point.clone());
        hoverLamp.position.set(inCenter.x, inCenter.y, CARD_THICKNESS + 0.52);
        lampWanted = 1.65;
      } else {
        lampWanted = 0;
      }
      return null;
    },
    setOrbit(rotX, rotY, isDragging = true) {
      dragging = Boolean(isDragging);
      orbitX = THREE.MathUtils.clamp(Number.isFinite(rotX) ? rotX : 0, -ORBIT_LIMIT.pitch, ORBIT_LIMIT.pitch);
      orbitY = THREE.MathUtils.clamp(Number.isFinite(rotY) ? rotY : 0, -ORBIT_LIMIT.yaw, ORBIT_LIMIT.yaw);
      if (dragging) {
        orbitVX = 0;
        orbitVY = 0;
      }
    },
    getOrbit() {
      return { x: orbitX, y: orbitY };
    },
    releaseOrbit(vxPx = 0, vyPx = 0) {
      dragging = false;
      orbitVX = THREE.MathUtils.clamp(Number.isFinite(vxPx) ? vxPx : 0, -1800, 1800);
      orbitVY = THREE.MathUtils.clamp(Number.isFinite(vyPx) ? vyPx : 0, -1800, 1800);
      releasedImpulse = Math.max(releasedImpulse, THREE.MathUtils.clamp(Math.hypot(orbitVX, orbitVY) / 1400, 0, 0.7));
    },
    hitCard(clientX, clientY) {
      return raycastCard(clientX, clientY);
    },
    tapCoverHotspot(clientX, clientY) {
      if (openTarget > 0.5) return false;
      const hit = raycastCover(clientX, clientY);
      if (!hit) return false;
      const px = coverLocalToPx(hit.local, coverW, coverH);
      const res = resolveLiveTap(liveSpec, px.x, px.y);
      if (res.kind === 'glow') {
        glowFlare = 1;
        if (liveSpec.glowKick) kickMovers(liveRt, liveSpec.glowKick, 1.15);
        releasedImpulse = Math.max(releasedImpulse, 0.45);
        triggerBurst(hit.point);
        return true;
      }
      if (res.kind === 'tap') {
        if (res.tap.kick) kickMovers(liveRt, res.tap.kick, 1.1);
        if (res.tap.lift) releasedImpulse = Math.max(releasedImpulse, 0.55);
        if (res.tap.sparkle) {
          const loc = coverPxToLocal(res.tap.sparkle, coverW, coverH);
          triggerBurst(coverMesh.localToWorld(new THREE.Vector3(loc.x, loc.y, CARD_THICKNESS + 0.06)));
        } else {
          triggerBurst(hit.point);
        }
        return true;
      }
      return false;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      if (resizeObserver) resizeObserver.disconnect();
      origami.dispose();
      renderer.dispose();
    },
  };
}

function pixelsToCanvas(pixels) {
  const size = Math.round(Math.sqrt(pixels.length / 4));
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) ctx.putImageData(new ImageData(pixels, size, size), 0, 0);
  return canvas;
}

function makeGlowCanvas() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2 - 4);
    g.addColorStop(0, 'rgba(255, 245, 200, 0.95)');
    g.addColorStop(0.28, 'rgba(255, 208, 110, 0.55)');
    g.addColorStop(0.62, 'rgba(255, 180, 75, 0.16)');
    g.addColorStop(1, 'rgba(255, 180, 75, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  return canvas;
}

function createRoomEnvironment() {
  const envScene = new THREE.Scene();
  const geometry = new THREE.BoxGeometry();
  geometry.deleteAttribute('uv');
  const roomMaterial = new THREE.MeshStandardMaterial({ side: THREE.BackSide });
  const boxMaterial = new THREE.MeshStandardMaterial();
  const mainLight = new THREE.PointLight(0xffffff, 900, 28, 2);
  mainLight.position.set(0.418, 16.199, 0.3);
  envScene.add(mainLight);
  const room = new THREE.Mesh(geometry, roomMaterial);
  room.position.set(-0.757, 13.219, 0.717);
  room.scale.set(31.713, 28.305, 28.591);
  envScene.add(room);
  const lights = [
    [-16.116, 14.37, 8.208, 0.1, 2.428, 2.739, 50],
    [-16.109, 18.021, -8.207, 0.1, 2.425, 2.751, 50],
    [14.904, 12.198, -1.832, 0.15, 4.265, 6.331, 17],
    [-0.462, 8.89, 14.52, 4.38, 5.441, 0.088, 43],
    [0, 20, 0, 1, 0.1, 1, 100],
  ];
  for (const l of lights) {
    const light = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
    light.material.color.setScalar(l[6]);
    light.position.set(l[0], l[1], l[2]);
    light.scale.set(l[3], l[4], l[5]);
    envScene.add(light);
  }
  const softboxes = [
    [-4.2, 4.8, 13.8, 11.0, 8.0, 0.2, 0xfff8ec, 6.5],
    [3.8, 1.4, 14.2, 10.0, 7.5, 0.2, 0xfffaf2, 3.2],
  ];
  for (const s of softboxes) {
    const panel = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({ color: new THREE.Color(s[6]).multiplyScalar(s[7]) }),
    );
    panel.position.set(s[0], s[1], s[2]);
    panel.scale.set(s[3], s[4], s[5]);
    envScene.add(panel);
  }
  return envScene;
}
