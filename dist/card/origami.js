/**
 * 3D Origami Art & Interactive 3-Card Pull-Out Pocket for the inside spread.
 *
 * Adds tactile, hinge-coupled folded paper geometry to the opened greeting card:
 *  - Left inside page: 3D pop-up faceted origami paper crane + folded fan base
 *  - Center spine: V-fold origami accordion pleat bridge that unfolds as the cover opens
 *  - Right inside page: 3D origami diagonal pocket holding THREE interactive pull-out cards:
 *      0 -> Merry Christmas Card (User Image 2)
 *      1 -> Lake Fireworks Show (湖上花火大会)
 *      2 -> Polar Night Aurora Tree (极地极夜圣诞树)
 */
import * as THREE from './vendor/three.module.min.js';
import { CARD_W, CARD_H, CARD_THICKNESS } from './layout.js';

function makeFacetGeo(triangles) {
  const positions = [];
  for (const [a, b, c] of triangles) {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Create a 3D faceted origami paper crane whose wings gently flap and
 * whose entire assembly folds flat when the card is closed.
 */
function buildOrigamiCrane(paperMat, goldEdgeMat) {
  const root = new THREE.Group();

  // Body & faceted central pyramid
  const bodyGeo = makeFacetGeo([
    [[-0.22, 0.0, 0.0], [0.0, 0.14, 0.14], [0.22, 0.0, 0.0]],
    [[-0.22, 0.0, 0.0], [0.22, 0.0, 0.0], [0.0, -0.14, 0.14]],
    [[-0.22, 0.0, 0.0], [0.0, -0.14, 0.14], [0.0, 0.0, 0.02]],
    [[0.22, 0.0, 0.0], [0.0, 0.0, 0.02], [0.0, -0.14, 0.14]],
    // Neck (left-up)
    [[-0.14, 0.02, 0.05], [-0.36, 0.30, 0.24], [-0.06, 0.08, 0.11]],
    [[-0.14, 0.02, 0.05], [-0.26, 0.12, 0.08], [-0.36, 0.30, 0.24]],
    // Head / beak
    [[-0.36, 0.30, 0.24], [-0.46, 0.24, 0.22], [-0.32, 0.23, 0.18]],
    // Tail (right-up)
    [[0.14, 0.02, 0.05], [0.06, 0.08, 0.11], [0.42, 0.34, 0.26]],
    [[0.14, 0.02, 0.05], [0.42, 0.34, 0.26], [0.25, 0.10, 0.08]],
  ]);
  const bodyMesh = new THREE.Mesh(bodyGeo, paperMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  root.add(bodyMesh);

  // Gold crease wireframe on body
  const bodyEdges = new THREE.LineSegments(new THREE.EdgesGeometry(bodyGeo, 14), goldEdgeMat);
  bodyMesh.add(bodyEdges);

  // Left & Right articulated origami wings
  const wingGeoL = makeFacetGeo([
    [[0.0, 0.0, 0.0], [-0.14, 0.36, 0.28], [0.16, 0.26, 0.20]],
    [[0.0, 0.0, 0.0], [0.16, 0.26, 0.20], [0.14, -0.02, 0.04]],
    [[0.0, 0.0, 0.0], [-0.16, -0.02, 0.04], [-0.14, 0.36, 0.28]],
  ]);
  const leftWing = new THREE.Mesh(wingGeoL, paperMat);
  leftWing.position.set(0.0, 0.08, 0.12);
  leftWing.castShadow = true;
  leftWing.receiveShadow = true;
  leftWing.add(new THREE.LineSegments(new THREE.EdgesGeometry(wingGeoL, 12), goldEdgeMat));
  root.add(leftWing);

  const wingGeoR = makeFacetGeo([
    [[0.0, 0.0, 0.0], [0.18, -0.34, 0.28], [-0.14, -0.24, 0.20]],
    [[0.0, 0.0, 0.0], [-0.14, -0.24, 0.20], [-0.14, 0.02, 0.04]],
    [[0.0, 0.0, 0.0], [0.16, 0.02, 0.04], [0.18, -0.34, 0.28]],
  ]);
  const rightWing = new THREE.Mesh(wingGeoR, paperMat);
  rightWing.position.set(0.0, -0.08, 0.12);
  rightWing.castShadow = true;
  rightWing.receiveShadow = true;
  rightWing.add(new THREE.LineSegments(new THREE.EdgesGeometry(wingGeoR, 12), goldEdgeMat));
  root.add(rightWing);

  // Delicate folded origami fan pedestal beneath the crane
  const fanGroup = new THREE.Group();
  const pleats = 7;
  const fanRadius = 0.56;
  const fanShapeVerts = [];
  for (let i = 0; i < pleats; i++) {
    const a0 = -Math.PI * 0.85 + (i / pleats) * Math.PI * 0.7;
    const a1 = -Math.PI * 0.85 + ((i + 1) / pleats) * Math.PI * 0.7;
    const z0 = i % 2 === 0 ? 0.03 : 0.12;
    const z1 = (i + 1) % 2 === 0 ? 0.03 : 0.12;
    fanShapeVerts.push([
      [0, 0, 0.02],
      [Math.cos(a0) * fanRadius, Math.sin(a0) * fanRadius, z0],
      [Math.cos(a1) * fanRadius, Math.sin(a1) * fanRadius, z1],
    ]);
  }
  const fanGeo = makeFacetGeo(fanShapeVerts);
  const fanMesh = new THREE.Mesh(fanGeo, paperMat);
  fanMesh.castShadow = true;
  fanMesh.receiveShadow = true;
  fanMesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(fanGeo, 10), goldEdgeMat));
  fanGroup.position.set(0, -0.05, 0);
  fanGroup.rotation.z = Math.PI * 0.5;
  fanGroup.add(fanMesh);

  const container = new THREE.Group();
  container.add(fanGroup);
  container.add(root);
  root.position.set(0.02, 0.06, 0.10);

  return { container, craneRoot: root, leftWing, rightWing, fanGroup };
}

/**
 * Create a folded origami star medallion (8-facet star relief).
 */
function buildOrigamiStarMesh(paperMat, goldMat, radius = 0.15) {
  const tris = [];
  const inner = radius * 0.42;
  const apexZ = radius * 0.36;
  for (let i = 0; i < 8; i++) {
    const a0 = (i * Math.PI) / 4;
    const al = a0 - Math.PI / 8;
    const ar = a0 + Math.PI / 8;
    const tip = [Math.cos(a0) * radius, Math.sin(a0) * radius, 0.01];
    const left = [Math.cos(al) * inner, Math.sin(al) * inner, 0.02];
    const right = [Math.cos(ar) * inner, Math.sin(ar) * inner, 0.02];
    const peak = [0, 0, apexZ];
    tris.push([peak, left, tip]);
    tris.push([peak, tip, right]);
  }
  const geo = makeFacetGeo(tris);
  const mesh = new THREE.Mesh(geo, paperMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 12), goldMat));
  return mesh;
}

/**
 * Create a 3D folded origami envelope pocket mounted on the inside right page.
 * Holds 3 staggered pull-out cards cleanly inside.
 */
function buildOrigamiPocket(pocketMat, accentMat, goldEdgeMat, goldFoilMat) {
  const group = new THREE.Group();
  const pw = CARD_W * 0.86;
  const ph = CARD_H * 0.46;
  const hw = pw / 2;
  const hh = ph / 2;

  // Back wall of pocket (sits flush above the right page)
  const backGeo = new THREE.BoxGeometry(pw, ph, 0.008);
  const backMesh = new THREE.Mesh(backGeo, accentMat);
  backMesh.position.set(0, 0, 0.004);
  backMesh.receiveShadow = true;
  group.add(backMesh);

  // Left folded diagonal origami flap (folded forward in front of the 3 cards)
  const frontZ = 0.105;
  const leftFlapGeo = makeFacetGeo([
    [[-hw, -hh, frontZ], [hw * 0.52, -hh, frontZ], [-hw, hh * 0.86, frontZ + 0.012]],
    [[-hw, hh * 0.86, frontZ + 0.012], [hw * 0.52, -hh, frontZ], [0.08, -hh * 0.08, frontZ + 0.028]],
  ]);
  const leftFlap = new THREE.Mesh(leftFlapGeo, pocketMat);
  leftFlap.castShadow = true;
  leftFlap.receiveShadow = true;
  leftFlap.add(new THREE.LineSegments(new THREE.EdgesGeometry(leftFlapGeo, 8), goldEdgeMat));
  group.add(leftFlap);

  // Right folded diagonal origami flap overlapping the left flap
  const rightFlapGeo = makeFacetGeo([
    [[-hw * 0.52, -hh, frontZ + 0.014], [hw, -hh, frontZ + 0.014], [hw, hh * 0.86, frontZ + 0.026]],
    [[-hw * 0.52, -hh, frontZ + 0.014], [hw, hh * 0.86, frontZ + 0.026], [-0.08, -hh * 0.06, frontZ + 0.036]],
  ]);
  const rightFlap = new THREE.Mesh(rightFlapGeo, accentMat);
  rightFlap.castShadow = true;
  rightFlap.receiveShadow = true;
  rightFlap.add(new THREE.LineSegments(new THREE.EdgesGeometry(rightFlapGeo, 8), goldEdgeMat));
  group.add(rightFlap);

  // Bottom origami origami-pleat cuff locking the two flaps together
  const cuffGeo = makeFacetGeo([
    [[-hw, -hh, frontZ + 0.03], [hw, -hh, frontZ + 0.03], [0, -hh * 0.24, frontZ + 0.052]],
  ]);
  const cuffMesh = new THREE.Mesh(cuffGeo, pocketMat);
  cuffMesh.castShadow = true;
  cuffMesh.receiveShadow = true;
  cuffMesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(cuffGeo, 6), goldEdgeMat));
  group.add(cuffMesh);

  // Folded gold origami diamond clasp at the pocket center
  const clasp = buildOrigamiStarMesh(goldFoilMat, goldEdgeMat, 0.145);
  clasp.position.set(0, -hh * 0.24, frontZ + 0.056);
  group.add(clasp);

  // Gold filigree trim bar along pocket bottom edge
  const barGeo = new THREE.BoxGeometry(pw * 0.96, 0.014, 0.008);
  const barMesh = new THREE.Mesh(barGeo, goldFoilMat);
  barMesh.position.set(0, -hh + 0.02, frontZ + 0.036);
  group.add(barMesh);

  return { group, clasp };
}

/**
 * Create the complete origami spread & 3 interactive pull-out cards.
 */
export function createOrigamiSpread({
  frontPivot,
  center,
  paperNormalTex,
  envTexture,
  lampGate,
  pulloutTextures,
}) {
  const origamiPaper = new THREE.MeshStandardMaterial({
    color: 0xf7f1e5,
    roughness: 0.84,
    metalness: 0.02,
    normalMap: paperNormalTex,
    normalScale: new THREE.Vector2(0.75, 0.75),
    side: THREE.DoubleSide,
  });

  const pocketCream = new THREE.MeshStandardMaterial({
    color: 0xf1e8d8,
    roughness: 0.86,
    metalness: 0.03,
    normalMap: paperNormalTex,
    normalScale: new THREE.Vector2(0.85, 0.85),
    side: THREE.DoubleSide,
  });

  const pocketBlush = new THREE.MeshStandardMaterial({
    color: 0xebe0ce,
    roughness: 0.84,
    metalness: 0.04,
    normalMap: paperNormalTex,
    normalScale: new THREE.Vector2(0.85, 0.85),
    side: THREE.DoubleSide,
  });

  const goldFoil = new THREE.MeshStandardMaterial({
    color: 0xdcb460,
    roughness: 0.34,
    metalness: 0.76,
    envMap: envTexture,
    envMapIntensity: 0.9,
    side: THREE.DoubleSide,
  });

  const goldEdgeMat = new THREE.LineBasicMaterial({
    color: 0xc99f4c,
    transparent: true,
    opacity: 0.78,
  });

  const cardEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xe6dac6,
    roughness: 0.88,
    metalness: 0.04,
    normalMap: paperNormalTex,
  });

  const cardBackMat = new THREE.MeshStandardMaterial({
    color: 0xf5efe3,
    roughness: 0.86,
    metalness: 0.02,
    normalMap: paperNormalTex,
  });

  for (const m of [origamiPaper, pocketCream, pocketBlush, goldFoil, cardEdgeMat, cardBackMat]) {
    lampGate.install(m, 0.5);
  }

  /* ── 1. Left Inside Page: 3D Pop-Up Origami Crane + Folding Stars ── */
  // Mounted on frontPivot's inner (-Z) side so it travels with the cover and unfolds as the cover opens!
  const leftPopGroup = new THREE.Group();
  leftPopGroup.position.set(CARD_W * 0.5, 0.16, -0.004);
  leftPopGroup.rotation.y = Math.PI; // Faces outward toward viewer when cover is opened
  frontPivot.add(leftPopGroup);

  const crane = buildOrigamiCrane(origamiPaper, goldEdgeMat);
  crane.container.scale.set(1.18, 1.18, 0.001);
  leftPopGroup.add(crane.container);

  const leftStarA = buildOrigamiStarMesh(goldFoil, goldEdgeMat, 0.13);
  leftStarA.position.set(-0.68, 0.92, 0.01);
  leftPopGroup.add(leftStarA);

  const leftStarB = buildOrigamiStarMesh(origamiPaper, goldEdgeMat, 0.11);
  leftStarB.position.set(0.68, -0.82, 0.01);
  leftPopGroup.add(leftStarB);

  /* ── 2. Center Spine Accordion V-Fold Pop-Up ── */
  const spineGroup = new THREE.Group();
  spineGroup.position.set(0.02, 0, CARD_THICKNESS * 0.5 + 0.02);
  center.add(spineGroup);

  const ribCount = 5;
  const spineRibs = [];
  for (let i = 0; i < ribCount; i++) {
    const y = -1.1 + (i / (ribCount - 1)) * 2.2;
    const ribGeo = makeFacetGeo([
      [[-0.22, -0.14, 0], [0.0, 0.0, 0.18], [-0.22, 0.14, 0]],
      [[0.22, -0.14, 0], [0.22, 0.14, 0], [0.0, 0.0, 0.18]],
    ]);
    const rib = new THREE.Mesh(ribGeo, i % 2 === 0 ? origamiPaper : pocketCream);
    rib.position.set(0, y, 0);
    rib.castShadow = true;
    rib.add(new THREE.LineSegments(new THREE.EdgesGeometry(ribGeo, 10), goldEdgeMat));
    spineGroup.add(rib);
    spineRibs.push(rib);
  }

  /* ── 3. Right Inside Page: 3D Origami Pocket + 3 Pull-Out Cards ── */
  const rightSpread = new THREE.Group();
  rightSpread.position.set(CARD_W * 0.5, 0, CARD_THICKNESS * 0.5 + 0.018);
  center.add(rightSpread);

  const pocket = buildOrigamiPocket(pocketCream, pocketBlush, goldEdgeMat, goldFoil);
  pocket.group.position.set(0, -CARD_H * 0.24, 0);
  rightSpread.add(pocket.group);

  // Three staggered pull-out cards fanned clearly inside the origami pocket
  const cardSpecs = [
    {
      id: 'card1',
      index: 0,
      label: '圣诞贺卡',
      baseX: -0.54,
      baseY: 0.24,
      baseZ: 0.042,
      baseRotZ: 0.16,
      hoverY: 0.62,
      hoverZ: 0.22,
      pullY: 0.96,
      pullZ: 0.42,
    },
    {
      id: 'card2',
      index: 1,
      label: '湖上花火大会',
      baseX: 0.0,
      baseY: 0.48,
      baseZ: 0.064,
      baseRotZ: 0.0,
      hoverY: 0.80,
      hoverZ: 0.26,
      pullY: 1.08,
      pullZ: 0.46,
    },
    {
      id: 'card3',
      index: 2,
      label: '极地极夜圣诞树',
      baseX: 0.54,
      baseY: 0.24,
      baseZ: 0.086,
      baseRotZ: -0.16,
      hoverY: 0.62,
      hoverZ: 0.22,
      pullY: 0.96,
      pullZ: 0.42,
    },
  ];

  const miniW = 1.06;
  const miniH = 1.44;
  const miniD = 0.014;
  const pulloutMeshes = [];
  const pulloutStates = [];

  for (let i = 0; i < cardSpecs.length; i++) {
    const spec = cardSpecs[i];
    const texPack = pulloutTextures[i];
    const frontMat = new THREE.MeshStandardMaterial({
      map: texPack.color,
      normalMap: texPack.normal || paperNormalTex,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: texPack.surface || null,
      metalnessMap: texPack.surface || null,
      roughness: texPack.surface ? 1.0 : 0.72,
      metalness: texPack.surface ? 1.0 : 0.08,
      envMap: envTexture,
      envMapIntensity: 0.72,
    });
    lampGate.install(frontMat, 1.0);

    const geo = new THREE.BoxGeometry(miniW, miniH, miniD);
    const mesh = new THREE.Mesh(geo, [
      cardEdgeMat,
      cardEdgeMat,
      cardEdgeMat,
      cardEdgeMat,
      frontMat,
      cardBackMat,
    ]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { pulloutId: spec.id, pulloutIndex: i };
    mesh.position.set(spec.baseX, spec.baseY - 0.35, spec.baseZ);
    mesh.rotation.z = spec.baseRotZ;
    rightSpread.add(mesh);

    pulloutMeshes.push(mesh);
    pulloutStates.push({
      spec,
      mesh,
      geo,
      frontMat,
      hover: 0,
      pull: 0,
    });
  }

  let hoveredId = null;
  let pulledId = null;

  function setHovered(id) {
    hoveredId = id;
  }

  function setPulled(id) {
    pulledId = id;
  }

  function update(dt, elapsed, openProgress) {
    // Smooth visibility & fold-out coupled to the card opening hinge!
    const unfold = THREE.MathUtils.smoothstep(openProgress, 0.22, 0.96);
    const showInside = openProgress > 0.14;

    leftPopGroup.visible = showInside;
    spineGroup.visible = showInside;
    rightSpread.visible = showInside;
    if (!showInside) return;

    // 1. Left origami crane pops out in Z and gently breathes its wings
    const zScale = Math.max(0.01, unfold * 1.15);
    crane.container.scale.set(1.18, 1.18, zScale);
    const flap = Math.sin(elapsed * 2.0) * 0.09 * unfold;
    crane.leftWing.rotation.x = -0.15 + flap;
    crane.rightWing.rotation.x = 0.15 - flap;
    crane.craneRoot.position.z = 0.08 + Math.sin(elapsed * 1.4) * 0.018 * unfold;
    leftStarA.scale.setScalar(0.2 + 0.8 * unfold);
    leftStarB.scale.setScalar(0.2 + 0.8 * unfold);
    leftStarA.rotation.z = elapsed * 0.18;
    leftStarB.rotation.z = -elapsed * 0.15;

    // 2. Center spine origami ribs expand into crisp 3D pleats
    for (let i = 0; i < spineRibs.length; i++) {
      spineRibs[i].scale.set(unfold, 1, Math.max(0.01, unfold));
    }

    // 3. Origami pocket scales smoothly in Z so it stays paper-flat when closed
    pocket.group.scale.set(1, 1, Math.max(0.02, unfold));
    pocket.clasp.rotation.z = Math.sin(elapsed * 0.9) * 0.06;

    // 4. Three staggered pull-out cards rise gently from the pocket when opened,
    //    and glide forward/upward when hovered or pulled out!
    const ease = 1 - Math.exp(-dt * 11);
    for (const st of pulloutStates) {
      const isHovered = hoveredId === st.spec.id;
      const isPulled = pulledId === st.spec.id;
      st.hover += ((isHovered ? 1 : 0) - st.hover) * ease;
      st.pull += ((isPulled ? 1 : 0) - st.pull) * (1 - Math.exp(-dt * 8.5));

      const emerge = THREE.MathUtils.smoothstep(openProgress, 0.35 + st.spec.index * 0.08, 0.98);
      const restY = THREE.MathUtils.lerp(st.spec.baseY - 0.42, st.spec.baseY, emerge);
      const targetY =
        restY +
        (st.spec.hoverY - st.spec.baseY) * st.hover * (1 - st.pull) +
        (st.spec.pullY - st.spec.baseY) * st.pull;
      const targetZ =
        st.spec.baseZ * unfold +
        (st.spec.hoverZ - st.spec.baseZ) * st.hover * (1 - st.pull) +
        (st.spec.pullZ - st.spec.baseZ) * st.pull;
      const targetX = THREE.MathUtils.lerp(st.spec.baseX, st.spec.baseX * 0.45, st.pull);
      const targetRotZ = st.spec.baseRotZ * (1 - st.hover * 0.55) * (1 - st.pull * 0.92);
      const targetRotX = -0.05 * st.hover - 0.08 * st.pull;
      const subtleBob = Math.sin(elapsed * 1.8 + st.spec.index * 1.4) * 0.008 * emerge;

      st.mesh.position.set(targetX, targetY + subtleBob, targetZ);
      st.mesh.rotation.set(targetRotX, 0, targetRotZ);
      const s = 1 + st.hover * 0.045 + st.pull * 0.14;
      st.mesh.scale.set(s, s, Math.max(0.05, unfold));
    }
  }

  function dispose() {
    for (const st of pulloutStates) {
      st.geo.dispose();
      st.frontMat.dispose();
    }
    for (const m of [origamiPaper, pocketCream, pocketBlush, goldFoil, goldEdgeMat, cardEdgeMat, cardBackMat]) {
      m.dispose();
    }
  }

  return {
    pulloutMeshes,
    setHovered,
    setPulled,
    update,
    dispose,
  };
}
