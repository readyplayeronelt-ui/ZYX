import * as THREE from 'three';
import { createTreeFallback } from './tree-fallback.js';

/*
 * A transparent, self-contained adaptation of the supplied Christmas Tree.
 * The interface owns no page UI, uploads, audio, modal, or stored personal data.
 * Soft bloom is drawn in particle/sprite shaders so the background stays alpha.
 */
export function createTreeScene(container, options = {}) {
  let mode = 'welcome', expanded = false, paused = false, destroyed = false;
  let failure = null;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      alpha: true, antialias: false, powerPreference: 'high-performance',
      premultipliedAlpha: true,
    });
  } catch (error) {
    return createTreeFallback(container, options);
  }

  const canvas = renderer.domElement;
  canvas.className = 'tree-webgl-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, { width: '100%', height: '100%', display: 'block', touchAction: 'none' });
  container.appendChild(canvas);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 400);
  camera.position.set(0, 0, 115);
  const layout = new THREE.Group();
  const tree = new THREE.Group();
  const photoGroup = new THREE.Group();
  layout.add(tree, photoGroup);
  scene.add(layout);scene.add(new THREE.HemisphereLight(0xc9f4ff,0x233553,2.2));const gl=new THREE.DirectionalLight(0xffdfad,3);gl.position.set(15,40,60);scene.add(gl);

  let seed = 734219;
  const random = () => {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
  const mobile = () => (container.clientWidth || window.innerWidth) < 700;
  const count = mobile() ? 20000 : 30000;
  const positions = new Float32Array(count * 3);
  const scatter = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const seeds = new Float32Array(count);
  const palette = [new THREE.Color('#edfaff'), new THREE.Color('#a9e5ff'), new THREE.Color('#66cfff'), new THREE.Color('#6af0ed')];
  const height = 63, bottom = -31, radius = 24;

  for (let i = 0; i < count; i++) {
    let h, r, theta;
    const part = i / count;
    if (part < 0.47) {
      // Several fine luminous spirals keep a recognisable tree silhouette.
      h = random();
      const ribbon = i % 3;
      theta = h * Math.PI * 2 * 5.25 + ribbon * Math.PI * 2 / 3 + (random() - 0.5) * 0.085;
      r = radius * Math.pow(1 - h, 0.86) + (random() - 0.5) * 0.7;
    } else if (part < 0.77) {
      // Broken, tiered branch edges: open, airy, not a solid cone.
      const level = Math.floor(random() * 10);
      const local = random();
      h = (level + local * 0.82) / 10;
      theta = random() * Math.PI * 2;
      r = radius * Math.pow(1 - h, 0.86) * (0.47 + 0.53 * Math.pow(1 - local, 0.55));
      r *= 0.85 + 0.15 * Math.sin(theta * 6 + level * 0.8);
    } else {
      h = random();
      theta = random() * Math.PI * 2;
      r = radius * Math.pow(1 - h, 0.9) * Math.sqrt(random()) * 0.94;
    }
    positions[i * 3] = r * Math.cos(theta);
    positions[i * 3 + 1] = bottom + h * height;
    positions[i * 3 + 2] = r * Math.sin(theta);
    const az = random() * Math.PI * 2;
    const elevation = Math.acos(2 * random() - 1);
    const shell = 0.32 + Math.pow(random(), 0.28) * 0.68;
    scatter[i * 3] = Math.sin(elevation) * Math.cos(az) * shell * 52;
    scatter[i * 3 + 1] = Math.cos(elevation) * shell * 36 + 1;
    scatter[i * 3 + 2] = Math.sin(elevation) * Math.sin(az) * shell * 26;
    const color = palette[Math.floor(random() * palette.length)];
    colors.set([color.r, color.g, color.b], i * 3);
    sizes[i] = random() < 0.025 ? 3.8 + random() * 3.0 : 0.53 + random() * 1.6;
    seeds[i] = random();
  }

  const uniforms = {
    uTime: { value: 0 }, uExpanded: { value: 0 }, uFormation: { value: 1 },
    uPixelRatio: { value: renderer.getPixelRatio() }, uWidthFactor: { value: 1 },
    uOpacity: { value: 1 },
  };
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aScatter', new THREE.BufferAttribute(scatter, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms,
    vertexShader: `
      attribute vec3 aScatter; attribute vec3 aColor;
      attribute float aSize; attribute float aSeed;
      uniform float uTime, uExpanded, uFormation, uPixelRatio, uWidthFactor, uOpacity;
      varying vec3 vColor; varying float vAlpha;
      void main() {
        float level = clamp((position.y + 31.0) / 63.0, 0.0, 1.0);
        float birth = clamp((uFormation - level * 0.64 - aSeed * 0.06) / 0.30, 0.0, 1.0);
        float easeBirth = 1.0 - pow(1.0 - birth, 3.0);
        float angle = aSeed * 6.2831853 + (1.0 - easeBirth) * 2.8;
        vec3 startPos = vec3(cos(angle) * (18.0 + aSeed * 10.0), -33.0, sin(angle) * 22.0);
        vec3 target = position;
        target.x += sin(uTime * 0.5 + aSeed * 50.0) * 0.13;
        target.z += cos(uTime * 0.6 + aSeed * 50.0) * 0.13;
        vec3 gathered = mix(startPos, target, easeBirth);
        vec3 cloud = aScatter;
        cloud.x *= uWidthFactor;
        cloud.y += sin(uTime * 0.42 + aSeed * 12.0) * 1.0;
        cloud.x += cos(uTime * 0.27 + aSeed * 15.0) * 0.55;
        vec3 p = mix(gathered, cloud, uExpanded);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float twinkle = 0.70 + 0.30 * sin(uTime * (1.0 + aSeed * 2.0) + aSeed * 40.0);
        gl_PointSize = clamp(aSize * 0.80 * uPixelRatio * (135.0 / -mv.z) * (1.0 + twinkle * 0.20), 0.8, 12.0);
        vColor = aColor;
        vAlpha = (0.16 + 0.84 * smoothstep(0.0, 0.16, birth)) * twinkle * uOpacity;
      }
    `,
    fragmentShader: `
      varying vec3 vColor; varying float vAlpha;
      void main() {
        vec2 p = (gl_PointCoord - 0.5) * 2.0;
        float d = dot(p,p);
        if (d > 1.0) discard;
        float glow = exp(-4.2 * d) * 0.53;
        float core = exp(-22.0 * d) * 0.75;
        gl_FragColor = vec4(vColor, (glow + core) * vAlpha);
      }
    `,
  });
  const dust = new THREE.Points(geometry, material);
  dust.frustumCulled = false;
  tree.add(dust);

  function canvasTexture(draw, size = 256) {
    const image = document.createElement('canvas'); image.width = image.height = size;
    draw(image.getContext('2d'), size);
    const texture = new THREE.CanvasTexture(image);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  const glowTexture = canvasTexture((ctx, size) => {
    const center = size / 2;
    const gradient = ctx.createRadialGradient(center, center, 0, center, center, center);
    gradient.addColorStop(0, 'rgba(233,252,255,1)');
    gradient.addColorStop(0.10, 'rgba(190,239,255,.85)');
    gradient.addColorStop(0.28, 'rgba(90,199,255,.30)');
    gradient.addColorStop(0.62, 'rgba(46,140,255,.08)');
    gradient.addColorStop(1, 'rgba(20,100,255,0)');
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, size, size);
  });
  const starTexture = canvasTexture((ctx, size) => {
    const c = size / 2;
    const glow = ctx.createRadialGradient(c, c, 0, c, c, size * 0.5);
    glow.addColorStop(0, 'rgba(255,255,255,1)');
    glow.addColorStop(0.055, 'rgba(229,252,255,1)');
    glow.addColorStop(0.14, 'rgba(126,218,255,.55)');
    glow.addColorStop(0.42, 'rgba(87,191,255,.14)');
    glow.addColorStop(1, 'rgba(60,150,255,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, size, size);
    ctx.translate(c, c);
    for (let i = 0; i < 12; i++) {
      ctx.save(); ctx.rotate(i * Math.PI / 6 + 0.13);
      const len = i % 3 === 0 ? c * 0.94 : c * 0.55;
      const gradient = ctx.createLinearGradient(0, 0, 0, -len);
      gradient.addColorStop(0, 'rgba(235,255,255,.94)');
      gradient.addColorStop(0.35, 'rgba(170,230,255,.45)');
      gradient.addColorStop(1, 'rgba(170,230,255,0)');
      ctx.fillStyle = gradient;
      ctx.beginPath(); ctx.moveTo(-1.6, 0); ctx.lineTo(0, -len); ctx.lineTo(1.6, 0); ctx.fill(); ctx.restore();
    }
    ctx.fillStyle = '#f8ffff'; ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 - Math.PI / 2;
      const r = i % 2 ? 7 : 17;
      i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill();
  }, 512);
  const spriteMaterial = map => new THREE.SpriteMaterial({
    map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
  });
  const starMaterial = spriteMaterial(starTexture);
  const star = new THREE.Sprite(starMaterial); star.position.y = 35; star.scale.set(24, 24, 1);
  layout.add(star);
  const starHaloMaterial = spriteMaterial(glowTexture);
  const starHalo = new THREE.Sprite(starHaloMaterial); starHalo.position.y = 35; starHalo.scale.set(18, 18, 1);
  starHaloMaterial.opacity = 0.45; layout.add(starHalo);

  const bodyGlows = [];
  for (const [y, w, h, level] of [[-20, 48, 29, 0.15], [0, 33, 28, 0.48], [19, 21, 23, 0.78]]) {
    const mat = spriteMaterial(glowTexture); mat.opacity = 0.11;
    const sprite = new THREE.Sprite(mat); sprite.position.y = y; sprite.scale.set(w, h, 1);
    layout.add(sprite); bodyGlows.push({ sprite, mat, level });
  }
  const baseGlowMaterial = spriteMaterial(glowTexture); baseGlowMaterial.opacity = 0.20;
  const baseGlow = new THREE.Sprite(baseGlowMaterial); baseGlow.position.y = -32; baseGlow.scale.set(60, 9.6, 1); layout.add(baseGlow);
  const cloudGlowMaterial = spriteMaterial(glowTexture); cloudGlowMaterial.opacity = 0;
  const cloudGlow = new THREE.Sprite(cloudGlowMaterial); cloudGlow.scale.set(100, 68, 1); layout.add(cloudGlow);
  const ribbons = [];
  for (let ribbon = 0; ribbon < 3; ribbon++) {
    const points = [];
    for (let i = 0; i <= 480; i++) {
      const h = i / 480, a = h * Math.PI * 2 * 5.25 + ribbon * Math.PI * 2 / 3;
      const r = 24 * Math.pow(1 - h, 0.86);
      points.push(new THREE.Vector3(Math.cos(a) * r, -31 + h * 63, Math.sin(a) * r));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.LineBasicMaterial({ color: '#a9eeff', transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false });
    const line = new THREE.Line(geo, mat); tree.add(line); ribbons.push({ geo, mat });
  }

  // A low, horizontal ring reflects the light without making a solid platform.
  const ringGeometry = new THREE.BufferGeometry();
  const ringPoints = new Float32Array(1900 * 3);
  for (let i = 0; i < 1900; i++) {
    const a = random() * Math.PI * 2, r = 25.0 + random() * 2.5;
    ringPoints[i * 3] = Math.cos(a) * r;
    ringPoints[i * 3 + 1] = -32 + random() * 0.55;
    ringPoints[i * 3 + 2] = Math.sin(a) * r;
  }
  ringGeometry.setAttribute('position', new THREE.BufferAttribute(ringPoints, 3));
  const ringMaterial = new THREE.PointsMaterial({
    color: '#a6edff', size: 0.22, transparent: true, opacity: 0.90,
    map: glowTexture, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const ring = new THREE.Points(ringGeometry, ringMaterial); tree.add(ring);

  // Small crystalline ornaments add depth among the fine points.
  const gemCount = 105;
  const gemGeometry = new THREE.OctahedronGeometry(0.40);
  const gemMaterial = new THREE.MeshBasicMaterial({ color: '#b5edff', transparent: true, opacity: 0.88 });
  const gems = new THREE.InstancedMesh(gemGeometry, gemMaterial, gemCount);
  const gemData = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < gemCount; i++) {
    const h = 0.07 + random() * 0.84, a = random() * Math.PI * 2;
    const r = radius * Math.pow(1 - h, 0.86) * (0.83 + random() * 0.13);
    gemData.push({ h, a, r, s: 0.55 + random() * 0.6, scatter: new THREE.Vector3((random() - 0.5) * 75, (random() - 0.5) * 57, (random() - 0.5) * 35) });
  }
  gems.frustumCulled = false; tree.add(gems);

  let width = 1, viewportHeight = 1, viewWidth = 1, viewHeight = 1;
  let formation = 1, expansion = 0, elapsed = 0, frame = 0, lastTime = 0;
  let formationClock = performance.now();
  let photos = [], photoGeneration = 0;
  let rotation = 0, tilt = 0, velocity = 0;
  const layoutTarget = new THREE.Vector3();
  let targetScale = 0.86;
  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
  const pointers = new Map();
  let moved = false, pinchStart = null, lastWheelTime = 0;
  const inverseRotation = new THREE.Quaternion();
  const photoFacing = new THREE.Quaternion();
  const worldCameraQuaternion = new THREE.Quaternion();

  function recalculateLayout() {
    const isMobile = width < 700;
    if (mode === 'welcome') {
      targetScale = isMobile ? 0.40 : 0.55;
      layoutTarget.set(viewWidth * (isMobile ? 0.205 : 0.245), -viewHeight * (isMobile ? 0.10 : 0.08), 0);
    } else if (mode === 'forming') {
      targetScale = Math.min(isMobile ? 0.59 : 0.625, viewWidth / 58);
      layoutTarget.set(0, -viewHeight * (isMobile ? 0.03 : 0.04), 0);
    } else {
      targetScale = Math.min(isMobile ? 0.65 : 0.88, viewWidth / 58);
      layoutTarget.set(isMobile ? 0 : viewWidth*.08, -viewHeight*.035, 0);
    }
    uniforms.uWidthFactor.value = Math.min(1.38, Math.max(0.55, (viewWidth * 0.36) / (46 * targetScale)));
  }

  function resize() {
    if (destroyed) return;
    width = Math.max(1, container.clientWidth || window.innerWidth);
    viewportHeight = Math.max(1, container.clientHeight || window.innerHeight);
    camera.aspect = width / viewportHeight; camera.updateProjectionMatrix();
    renderer.setSize(width, viewportHeight, false);
    viewHeight = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * camera.position.z;
    viewWidth = viewHeight * camera.aspect;
    recalculateLayout();
  }

  function setMode(nextMode, { animate = true } = {}) {
    if (!['welcome', 'forming', 'gallery'].includes(nextMode) || destroyed) return;
    const changed = mode !== nextMode;
    mode = nextMode;
    if (mode === 'forming' && (changed || animate)) { formation = animate ? 0 : 1; formationClock = performance.now(); }
    if (mode === 'welcome' || (mode === 'gallery' && changed)) formation = 1;
    if (mode !== 'gallery') setExpanded(false);
    if (!animate) {
      expansion = expanded ? 1 : 0;
      recalculateLayout(); layout.position.copy(layoutTarget); layout.scale.setScalar(targetScale);
    }
    pointers.clear(); pinchStart = null;
    recalculateLayout();
    canvas.style.cursor = mode === 'gallery' ? 'grab' : 'default';
  }

  function setExpanded(value) {
    value = mode === 'gallery' && Boolean(value);
    if (expanded === value) return;
    expanded = value;
    options.onExpandedChange?.(expanded);
  }

  function disposePhoto(item) {
    photoGroup.remove(item.group);
    item.group.traverse(object => {
      if (object.geometry) object.geometry.dispose();
      if (object.material) {
        object.material.map?.dispose();
        object.material.dispose();
      }
    });
  }

  function setPhotos(items = []) {
    const generation = ++photoGeneration;
    photos.forEach(disposePhoto); photos = [];
    const valid = items.filter(item => item && typeof item.src === 'string');
    valid.forEach((photo, index) => {
      const group = new THREE.Group();
      group.userData.photo = photo;
      group.visible = false;
      photoGroup.add(group);
      const item = { group, photo, index, loaded: false, aspect: 1 };
      photos.push(item);
      new THREE.TextureLoader().load(photo.src, texture => {
        if (destroyed || generation !== photoGeneration) { texture.dispose(); return; }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        const image = texture.image;
        item.aspect = (image.width || 1) / (image.height || 1);
        const photoWidth = item.aspect >= 1 ? 5.8 : 5.8 * item.aspect;
        const photoHeight = item.aspect >= 1 ? 5.8 / item.aspect : 5.8;
        const cardWidth = photoWidth + 0.48, cardHeight = photoHeight + 1.05;
        const frame = new THREE.Mesh(new THREE.PlaneGeometry(cardWidth, cardHeight),
          new THREE.MeshBasicMaterial({ color: '#e7f3f6', side: THREE.DoubleSide, transparent: true }));
        frame.position.y = -0.22; frame.position.z = -0.035;
        frame.userData.photo = photo; group.add(frame);
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(photoWidth, photoHeight),
          new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, toneMapped: false, transparent: true }));
        plane.userData.photo = photo; group.add(plane);
        // A slim icy line at the bottom gives the frames a handmade keepsake feel.
        const stripe = new THREE.Mesh(new THREE.PlaneGeometry(cardWidth * 0.24, 0.055),
          new THREE.MeshBasicMaterial({ color: '#7cb1c5', transparent: true }));
        stripe.position.set(0, -photoHeight / 2 - 0.43, 0.01); group.add(stripe);
        item.cardChildren = [...group.children];
        const gift = new THREE.Group();
        const cube = new THREE.Mesh(new THREE.BoxGeometry(3.4,3.2,3), new THREE.MeshStandardMaterial({color:['#286f86','#758bc5','#467e76'][index%3],metalness:.55,roughness:.28}));
        gift.add(cube);
        const ribbonMaterial=new THREE.MeshBasicMaterial({color:'#f2dca6'});
        for(const size of [[.38,3.3,3.1],[3.5,.38,3.1]])gift.add(new THREE.Mesh(new THREE.BoxGeometry(...size),ribbonMaterial.clone()));
        const bow=new THREE.Mesh(new THREE.TorusGeometry(.7,.13,5,18),ribbonMaterial.clone());bow.position.y=1.9;gift.add(bow);
        gift.userData.photo=photo;cube.userData.photo=photo;group.add(gift);item.gift=gift;
        item.loaded = true;
      }, undefined, () => {
        if (generation === photoGeneration && !destroyed) options.onPhotoError?.(photo);
      });
    });
  }

  function updatePhotos(delta) {
    const total = photos.length;
    camera.getWorldQuaternion(worldCameraQuaternion);
    layout.getWorldQuaternion(inverseRotation).invert();
    photoFacing.copy(inverseRotation).multiply(worldCameraQuaternion);
    const smooth = 1 - Math.exp(-delta * 4.0);
    photos.forEach((item, index) => {
      if (!item.loaded) return;
      const group = item.group;
      group.visible = mode === 'gallery';
      if (!group.visible) return;
      const normalized = total <= 1 ? 0.43 : (index + 0.5) / total;
      const h = 0.13 + normalized * 0.62;
      const a = index * 2.399963;
      const r = radius * Math.pow(1 - h, 0.86) * 0.98;
      const closed = new THREE.Vector3(Math.cos(a) * r, bottom + height * h, Math.sin(a) * r + 3).applyEuler(tree.rotation);
      // Golden-angle distribution gives each uploaded frame its own resting place.
      const angle = index * 2.399963 + 0.9;
      const spreadRadius = Math.sqrt((index + 0.9) / (total + 0.6));
      const spread = new THREE.Vector3(
        Math.cos(angle) * spreadRadius * 43 * uniforms.uWidthFactor.value,
        Math.sin(angle) * spreadRadius * 26 + 1,
        12 + Math.sin(index * 3.8) * 7,
      ).applyEuler(tree.rotation);
      const target = new THREE.Vector3(
        THREE.MathUtils.lerp(closed.x, spread.x, expansion),
        THREE.MathUtils.lerp(closed.y, spread.y, expansion) + Math.sin(elapsed * 0.7 + index) * expansion * 0.5,
        THREE.MathUtils.lerp(closed.z, spread.z, expansion),
      );
      if (!group.userData.positioned) { group.position.copy(target); group.userData.positioned = true; }
      group.position.lerp(target, smooth);
      group.quaternion.copy(photoFacing);
      group.rotateZ(Math.sin(index * 2.73) * 0.08);
      if(item.gift){item.gift.scale.setScalar(Math.max(.001,1-expansion));item.gift.visible=expansion<.98;for(const part of item.cardChildren){part.visible=expansion>.02;part.scale.setScalar(Math.max(.001,expansion));}}
      const targetPhotoScale = THREE.MathUtils.lerp(0.82, width < 700 ? 1.06 : 1.25, expansion);
      group.scale.lerp(new THREE.Vector3(targetPhotoScale, targetPhotoScale, targetPhotoScale), smooth);
    });
  }

  function getPhotoAt(event) {
    if (mode !== 'gallery') return null;
    const rect = canvas.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(photoGroup.children, true).find(item => item.object.userData.photo && item.object.parent.visible);
    return hit?.object.userData.photo || null;
  }

  function onPointerDown(event) {
    if (mode !== 'gallery') return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY });
    moved = false; velocity = 0;
    if (pointers.size > 1) moved = true;
    canvas.setPointerCapture?.(event.pointerId);
    canvas.style.cursor = 'grabbing';
  }
  function onPointerMove(event) {
    const previous = pointers.get(event.pointerId);
    if (!previous || mode !== 'gallery') {
      if (mode === 'gallery') canvas.style.cursor = getPhotoAt(event) ? 'pointer' : 'grab';
      return;
    }
    const dx = event.clientX - previous.x, dy = event.clientY - previous.y;
    if (Math.hypot(event.clientX - previous.startX, event.clientY - previous.startY) > 5) moved = true;
    previous.x = event.clientX; previous.y = event.clientY;
    if (pointers.size === 1) {
      velocity = dx * 0.0045;
      rotation += dx * 0.008;
      tilt = THREE.MathUtils.clamp(tilt + dy * 0.0015, -0.15, 0.15);
    } else if (pointers.size === 2) {
      const [one, two] = Array.from(pointers.values());
      const distance = Math.hypot(one.x - two.x, one.y - two.y);
      if (pinchStart === null) pinchStart = distance;
      if (distance - pinchStart > 16) { setExpanded(true); pinchStart = distance; }
      if (distance - pinchStart < -16) { setExpanded(false); pinchStart = distance; }
      moved = true;
    }
  }
  function onPointerUp(event) {
    if (!pointers.has(event.pointerId)) return;
    const canTap = !moved && pointers.size === 1;
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinchStart = null;
    if (canTap) { const photo = getPhotoAt(event); if (photo) options.onPhotoClick?.(photo); }
    canvas.style.cursor = 'grab';
  }
  function onPointerCancel(event) { pointers.delete(event.pointerId); pinchStart = null; moved = true; canvas.style.cursor = 'grab'; }
  function onWheel(event) {
    if (mode !== 'gallery' || Math.abs(event.deltaY) < 2) return;
    event.preventDefault();
    const now = performance.now();
    if (now - lastWheelTime < 280) return;
    lastWheelTime = now; setExpanded(event.deltaY > 0);
  }
  const listeners = [['pointerdown', onPointerDown], ['pointermove', onPointerMove], ['pointerup', onPointerUp], ['pointercancel', onPointerCancel], ['wheel', onWheel, { passive: false }]];
  listeners.forEach(([type, handler, args]) => canvas.addEventListener(type, handler, args));

  function render(timestamp) {
    if (destroyed) return;
    frame = requestAnimationFrame(render);
    const formationDelta = Math.max(0, (timestamp - formationClock) / 1000);
    formationClock = timestamp;
    const delta = Math.min(0.05, Math.max(0, (timestamp - (lastTime || timestamp)) / 1000));
    lastTime = timestamp;
    if (paused || document.hidden) return;
    elapsed += delta;
    // Keep the 5.2-second assembly independent of frame rate and capped physics.
    if (mode === 'forming') formation = Math.min(1, formation + formationDelta / 5.2);
    expansion = THREE.MathUtils.damp(expansion, expanded ? 1 : 0, 2.8, delta);
    const smoothing = 1 - Math.exp(-delta * 3.4);
    layout.position.lerp(layoutTarget, smoothing);
    const scale = THREE.MathUtils.lerp(layout.scale.x, targetScale, smoothing);
    layout.scale.setScalar(scale);
    if (!pointers.size) {
      rotation += (mode === 'gallery' ? 0.035 : 0.055) * delta + velocity;
      velocity *= Math.exp(-delta * 6.5); tilt *= Math.exp(-delta * 1.8);
    }
    tree.rotation.set(tilt, rotation, 0);
    uniforms.uTime.value = elapsed;
    uniforms.uExpanded.value = expansion;
    uniforms.uFormation.value = formation;
    uniforms.uOpacity.value = mode === 'welcome' ? 0.88 : 1;
    ringMaterial.opacity = (0.76 + Math.sin(elapsed * 0.7) * 0.08) * (1 - expansion * 0.16);
    for (const item of bodyGlows) item.mat.opacity = 0.11 * Math.pow(1 - expansion, 2) * THREE.MathUtils.clamp((formation - item.level * 0.64) / 0.30, 0, 1);
    cloudGlowMaterial.opacity = 0.12 * expansion;
    cloudGlow.scale.x = 100 * uniforms.uWidthFactor.value;
    for (const item of ribbons) {
      item.mat.opacity = 0.24 * Math.pow(1 - expansion, 2) * THREE.MathUtils.clamp(formation * 3, 0, 1);
      item.geo.setDrawRange(0, Math.max(0, Math.floor(481 * THREE.MathUtils.clamp(formation / 0.97, 0, 1))));
    }
    const starPulse = 1 + Math.sin(elapsed * 1.55) * 0.035;
    const starHeight = mode === 'forming' ? 18 : width < 700 ? 14 : 26;
    star.scale.set(30 * starPulse, starHeight * starPulse, 1);
    starHalo.scale.set(34 * starPulse, starHeight * starPulse, 1);
    starMaterial.opacity = 0.93 + Math.sin(elapsed * 1.3) * 0.07;
    starHaloMaterial.opacity = 0.34 + Math.sin(elapsed * 1.1) * 0.06;
    star.position.y = 35 + expansion * 4;
    starHalo.position.copy(star.position);
    for (let i = 0; i < gemCount; i++) {
      const item = gemData[i];
      const birth = THREE.MathUtils.clamp((formation - item.h * 0.64 - 0.03) / 0.30, 0, 1);
      const ease = 1 - Math.pow(1 - birth, 3);
      dummy.position.set(
        THREE.MathUtils.lerp(Math.cos(item.a) * item.r, item.scatter.x * uniforms.uWidthFactor.value, expansion),
        THREE.MathUtils.lerp(-33 + (2 + item.h * height) * ease, item.scatter.y, expansion),
        THREE.MathUtils.lerp(Math.sin(item.a) * item.r, item.scatter.z, expansion),
      );
      dummy.rotation.set(elapsed * 0.18 + i, elapsed * 0.28 + i * 1.23, i);
      dummy.scale.setScalar(item.s * Math.max(0.01, ease)); dummy.updateMatrix();
      gems.setMatrixAt(i, dummy.matrix);
    }
    gems.instanceMatrix.needsUpdate = true;
    updatePhotos(delta);
    renderer.render(scene, camera);
  }

  resize(); layout.position.copy(layoutTarget); layout.scale.setScalar(targetScale);
  const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  resizeObserver?.observe(container);
  window.addEventListener('resize', resize);
  const onVisibilityChange = () => { formationClock = performance.now(); };
  document.addEventListener('visibilitychange', onVisibilityChange);
  frame = requestAnimationFrame(render);

  return {
    setMode, setExpanded, toggleExpanded: () => setExpanded(!expanded), setPhotos, resize,
    setPaused: value => { paused = Boolean(value); lastTime = 0; formationClock = performance.now(); },
    getState: () => ({
      mode, expanded, paused, formation: Number(formation.toFixed(3)),
      expansion: Number(expansion.toFixed(3)), photoCount: photos.length,
      loadedPhotoCount: photos.filter(item => item.loaded).length,
      particleCount: count, webgl: true, error: failure,
    }),
    destroy() {
      if (destroyed) return;
      destroyed = true; photoGeneration++; cancelAnimationFrame(frame);
      resizeObserver?.disconnect(); window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      listeners.forEach(([type, handler, args]) => canvas.removeEventListener(type, handler, args));
      photos.forEach(disposePhoto); photos = [];
      geometry.dispose(); material.dispose(); ringGeometry.dispose(); ringMaterial.dispose();
      gemGeometry.dispose(); gemMaterial.dispose(); starMaterial.dispose(); starHaloMaterial.dispose();
      bodyGlows.forEach(item => item.mat.dispose()); baseGlowMaterial.dispose(); cloudGlowMaterial.dispose();
      ribbons.forEach(item => { item.geo.dispose(); item.mat.dispose(); });
      glowTexture.dispose(); starTexture.dispose(); renderer.dispose(); canvas.remove();
    },
  };
}
