(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const defaults = window.WINTER_CONFIG;
  let config = normalizeConfig(defaults);
  let stage = 'seal', expanded = false, photoIndex = 0;
  let musicOn = false, musicEnabled = false, musicPreference = null, fadeFrame = 0, fadeResolve, toastTimer, sceneTimers = [];
  let activeTrackKey = '', activeTrackSrc = '', musicTransition = 0, musicChanging = false, musicStarting = false, importTrackKey = 'seal';
  let db, storageReady, importBusy = false, musicImportBusy = false;

  // Stage 1: 3D Origami Greeting Card
  let cardScene = null;
  let cardOpen = false;
  let cardSelecting = false;

  // Stage 3: Upgraded Aurora Violet Sky + Helical Snowfall Christmas Tree + Golden Gravity Core
  let auroraSky = null;
  let tree = {
    setMode() {},
    setExpanded() {},
    toggleExpanded() {},
    replayEntrance() {},
    setPhotos() {},
    setPaused() {},
  };

  // Stage 2: Lakeside couple rim-light & dialogue
  let dialogueHidden = false;
  let rimSampleTimer = 0;
  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = 4;
  sampleCanvas.height = 4;
  const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

  const audio = new Audio();
  audio.loop = true;
  audio.preload = 'metadata';
  const trackNames = { seal: '折纸贺卡', castle: '湖上花火', tree: '极光圣诞树' };

  function normalizeConfig(value) {
    const result = structuredClone(value);
    result.musicTracks = {};
    for (const key of ['seal', 'castle', 'tree']) {
      result.musicTracks[key] = { ...defaults.musicTracks[key], ...(value.musicTracks?.[key] || {}) };
    }
    const oldCastle = value.musicTracks?.castle;
    const ownRecording = oldCastle?.src?.startsWith('data:audio/') && /another[\s_-]*day/i.test(oldCastle.title || '');
    result.musicTracks.castle = ownRecording ? { title: oldCastle.title, src: oldCastle.src } : { ...defaults.musicTracks.castle };
    if (!Array.isArray(result.photos)) result.photos = structuredClone(defaults.photos || []);
    delete result.musicSrc;
    delete result.musicTitle;
    return result;
  }

  const sky = window.createNightSky($('sky-canvas'), {
    onShowPhase(phase) {
      const note = phase.error ? '烟花动作暂时未载入' : phase.ready ? '' : '正在载入烟花轨迹…';
      if ($('live-status').textContent !== note) $('live-status').textContent = note;
      $('retry-show').hidden = !phase.error;
      $('enable-motion').hidden = phase.playing || !phase.ready || !matchMedia('(prefers-reduced-motion: reduce)').matches;
      $('guide-legend').hidden = !phase.guides;
      if (phase.name && $('hanabi-act-name').textContent !== phase.name) {
        $('hanabi-act-name').textContent = phase.name;
      }
    },
  });
  window.hanabiPlayer = sky.player;

  /* ── Build Van Cleef & Arpels Vintage Perlée Alhambra Gemstone Bezel SVG ── */
  function renderVcaBezelSVG(gemIndex = 0) {
    const svg = $('vca-bezel-svg');
    if (!svg) return;
    const ns = 'http://www.w3.org/2000/svg';
    svg.replaceChildren();

    const gemThemes = [
      { hi: '#c9ffe6', mid: '#179c63', lo: '#063b24' }, // Vintage Emerald
      { hi: '#cdeaff', mid: '#236ee0', lo: '#091f59' }, // Royal Sapphire
      { hi: '#f4d1ff', mid: '#9847e8', lo: '#381063' }, // Aurora Amethyst
      { hi: '#ffd4e3', mid: '#cf3467', lo: '#540a24' }, // Pigeon Ruby
    ];
    const gem = gemThemes[gemIndex % gemThemes.length];

    // Quatrefoil radial helper matching clip-path
    const quatR = (a, base) =>
      base * (0.825 + 0.175 * Math.pow(Math.abs(Math.cos(2 * a)), 0.72) + 0.075 * Math.cos(4 * a));

    function buildCloverPath(base) {
      const pts = [];
      const steps = 128;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const r = quatR(a, base);
        const x = (200 + Math.cos(a) * r).toFixed(2);
        const y = (200 + Math.sin(a) * r).toFixed(2);
        pts.push((i === 0 ? 'M' : 'L') + x + ' ' + y);
      }
      return pts.join(' ') + ' Z';
    }

    const defs = document.createElementNS(ns, 'defs');
    defs.innerHTML = `
      <linearGradient id="vca-gold-frame" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#fff8dc"/>
        <stop offset="22%" stop-color="#ecc56d"/>
        <stop offset="50%" stop-color="#b4832c"/>
        <stop offset="78%" stop-color="#f5d585"/>
        <stop offset="100%" stop-color="#875d18"/>
      </linearGradient>
      <radialGradient id="vca-bead-grad" cx="32%" cy="28%" r="70%">
        <stop offset="0%" stop-color="#fffdf0"/>
        <stop offset="42%" stop-color="#ecc267"/>
        <stop offset="100%" stop-color="#7c5416"/>
      </radialGradient>
      <radialGradient id="vca-gem-grad" cx="32%" cy="28%" r="72%">
        <stop offset="0%" stop-color="${gem.hi}"/>
        <stop offset="44%" stop-color="${gem.mid}"/>
        <stop offset="100%" stop-color="${gem.lo}"/>
      </radialGradient>
      <radialGradient id="vca-diamond-grad" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stop-color="#ffffff"/>
        <stop offset="55%" stop-color="#dff2ff"/>
        <stop offset="100%" stop-color="#89a9c9"/>
      </radialGradient>
    `;
    svg.appendChild(defs);

    // Outer metallic antique gold sculpted collar (hollow ring using evenodd)
    const ring = document.createElementNS(ns, 'path');
    ring.setAttribute('d', `${buildCloverPath(180)} ${buildCloverPath(148)}`);
    ring.setAttribute('fill', 'url(#vca-gold-frame)');
    ring.setAttribute('fill-rule', 'evenodd');
    ring.setAttribute('stroke', '#fff2c4');
    ring.setAttribute('stroke-width', '1.1');
    svg.appendChild(ring);

    // Inner filigree stepped gold rim
    const innerRim = document.createElementNS(ns, 'path');
    innerRim.setAttribute('d', buildCloverPath(149));
    innerRim.setAttribute('fill', 'none');
    innerRim.setAttribute('stroke', '#f8df9c');
    innerRim.setAttribute('stroke-width', '3.2');
    svg.appendChild(innerRim);

    const microRim = document.createElementNS(ns, 'path');
    microRim.setAttribute('d', buildCloverPath(156));
    microRim.setAttribute('fill', 'none');
    microRim.setAttribute('stroke', 'rgba(110, 72, 18, 0.55)');
    microRim.setAttribute('stroke-width', '1.4');
    svg.appendChild(microRim);

    // 48 signature Van Cleef Perlée gold beads around the outer scalloped contour
    const beads = 48;
    for (let i = 0; i < beads; i++) {
      const a = (i / beads) * Math.PI * 2;
      const r = quatR(a, 180);
      const c = document.createElementNS(ns, 'circle');
      c.setAttribute('cx', (200 + Math.cos(a) * r).toFixed(2));
      c.setAttribute('cy', (200 + Math.sin(a) * r).toFixed(2));
      c.setAttribute('r', '7.2');
      c.setAttribute('fill', 'url(#vca-bead-grad)');
      c.setAttribute('stroke', 'rgba(92, 60, 14, 0.45)');
      c.setAttribute('stroke-width', '0.7');
      svg.appendChild(c);
    }

    // 4 cardinal vintage cabochon gemstones nestled at the four clover cusps + diamond sparks
    for (let k = 0; k < 4; k++) {
      const a = k * (Math.PI / 2) + Math.PI / 4;
      const gx = 200 + Math.cos(a) * 144;
      const gy = 200 + Math.sin(a) * 144;

      // Ornate gold prong bezel
      const collet = document.createElementNS(ns, 'circle');
      collet.setAttribute('cx', gx.toFixed(2));
      collet.setAttribute('cy', gy.toFixed(2));
      collet.setAttribute('r', '13.2');
      collet.setAttribute('fill', 'url(#vca-gold-frame)');
      collet.setAttribute('stroke', '#fff4cc');
      collet.setAttribute('stroke-width', '1');
      svg.appendChild(collet);

      // Faceted vintage gemstone
      const stone = document.createElementNS(ns, 'circle');
      stone.setAttribute('cx', gx.toFixed(2));
      stone.setAttribute('cy', gy.toFixed(2));
      stone.setAttribute('r', '9.6');
      stone.setAttribute('fill', 'url(#vca-gem-grad)');
      svg.appendChild(stone);

      // Specular diamond glint inside gemstone
      const glint = document.createElementNS(ns, 'circle');
      glint.setAttribute('cx', (gx - 3.0).toFixed(2));
      glint.setAttribute('cy', (gy - 3.0).toFixed(2));
      glint.setAttribute('r', '2.5');
      glint.setAttribute('fill', 'rgba(255,255,255,0.85)');
      svg.appendChild(glint);
    }

    // 4 subtle micro-pavé diamond accents at N/S/E/W clover crests
    for (let k = 0; k < 4; k++) {
      const a = k * (Math.PI / 2);
      const dx = 200 + Math.cos(a) * 165;
      const dy = 200 + Math.sin(a) * 165;
      const diamond = document.createElementNS(ns, 'polygon');
      diamond.setAttribute(
        'points',
        `${dx},${dy - 6.5} ${dx + 4.8},${dy} ${dx},${dy + 6.5} ${dx - 4.8},${dy}`,
      );
      diamond.setAttribute('fill', 'url(#vca-diamond-grad)');
      diamond.setAttribute('stroke', '#fff7dc');
      diamond.setAttribute('stroke-width', '0.9');
      svg.appendChild(diamond);
    }
  }

  /* ── Initialize Stage 3 Aurora Violet Sky + Upgraded Helical / Golden-Core Tree ── */
  async function initAuroraTreeStage() {
    try {
      const [skyMod, treeMod] = await Promise.all([
        import('./aurora-violet-sky.js'),
        import('./aurora-tree.js'),
      ]);
      auroraSky = skyMod.createAuroraVioletSky($('aurora-sky-canvas'));
      tree = treeMod.createAuroraTreeScene($('tree-scene'), {
        onPhotoClick(photo) {
          const index = config.photos.findIndex((p) => p.id === photo.id);
          if (index >= 0) showPhoto(index);
        },
        onExpandedChange(value) {
          expanded = value;
          $('expand-button').querySelector('span').textContent = value ? '凝聚成树' : '展开金核';
          $('expand-button').setAttribute('aria-pressed', String(value));
        },
        onError() {
          $('render-warning').hidden = false;
          $('render-warning').textContent = '此浏览器暂时无法显示 3D 圣诞树，请启用硬件加速或换用较新浏览器。';
        },
        onPhotoError() {
          toast('有一张照片未能显示，请在「写信」中重新选择。');
        },
      });
      window.auroraTreeEngine = tree;
      tree.setPhotos(config.photos);
      const inGallery = stage === 'gallery';
      auroraSky.setPaused(!inGallery);
      tree.setPaused(!inGallery);
      if (inGallery) tree.setMode('gallery', { animate: true });
    } catch (err) {
      console.error('Failed to init upgraded aurora tree:', err);
    }
  }

  function toast(message, duration = 3400) {
    clearTimeout(toastTimer);
    $('status-message').textContent = message;
    $('status-message').classList.add('show');
    toastTimer = setTimeout(() => $('status-message').classList.remove('show'), duration);
  }
  function later(fn, ms) {
    const id = setTimeout(fn, ms);
    sceneTimers.push(id);
  }
  function clearSceneTimers() {
    sceneTimers.forEach(clearTimeout);
    sceneTimers = [];
  }

  /* ── Stage 2: Lakeside Couple Rim-Light & Dialogue Pacing ── */
  function startFireworksRimSampler() {
    stopFireworksRimSampler();
    const coupleStage = $('lakeside-couple-stage');
    const fwCanvas = $('hanabi-screen');
    rimSampleTimer = setInterval(() => {
      if (stage !== 'castle' || document.hidden || !fwCanvas || !fwCanvas.width || !sampleCtx) return;
      try {
        const sx = Math.floor(fwCanvas.width * 0.15);
        const sy = Math.floor(fwCanvas.height * 0.12);
        const sw = Math.max(1, Math.floor(fwCanvas.width * 0.7));
        const sh = Math.max(1, Math.floor(fwCanvas.height * 0.48));
        sampleCtx.drawImage(fwCanvas, sx, sy, sw, sh, 0, 0, 4, 4);
        const data = sampleCtx.getImageData(0, 0, 4, 4).data;
        let r = 0, g = 0, b = 0, peak = 0;
        for (let i = 0; i < data.length; i += 4) {
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
          peak = Math.max(peak, data[i], data[i + 1], data[i + 2]);
        }
        const n = data.length / 4;
        const avgR = Math.min(255, Math.round((r / n) * 1.65 + 48));
        const avgG = Math.min(255, Math.round((g / n) * 1.6 + 52));
        const avgB = Math.min(255, Math.round((b / n) * 1.65 + 68));
        const alpha = Math.min(0.68, Math.max(0.18, (peak / 255) * 0.65)).toFixed(2);
        coupleStage.style.setProperty('--fw-glow-rgb', `${avgR}, ${avgG}, ${avgB}`);
        coupleStage.style.setProperty('--fw-glow-a', alpha);
      } catch {
        // ignore WebGL readback limits
      }
    }, 180);
  }
  function stopFireworksRimSampler() {
    if (rimSampleTimer) {
      clearInterval(rimSampleTimer);
      rimSampleTimer = 0;
    }
  }

  function scheduleCoupleDialogue() {
    const boy = $('bubble-boy');
    const girl = $('bubble-girl');
    boy.classList.remove('visible');
    girl.classList.remove('visible');
    later(() => { if (stage === 'castle') boy.classList.add('visible'); }, 1700);
    later(() => { if (stage === 'castle') girl.classList.add('visible'); }, 4300);
  }

  function toggleCoupleDialogue() {
    dialogueHidden = !dialogueHidden;
    $('lakeside-couple-stage').classList.toggle('dialogue-hidden', dialogueHidden);
    $('hanabi-toggle-dialogue').textContent = dialogueHidden ? '显示对白' : '对白';
  }
  $('hanabi-toggle-dialogue').addEventListener('click', toggleCoupleDialogue);
  $('couple-figure-wrap').addEventListener('click', toggleCoupleDialogue);
  $('hanabi-back-card').addEventListener('click', () => showStage('seal'));
  $('hanabi-next-act').addEventListener('click', () => {
    sky.player.next(1);
    const st = sky.player.getState();
    $('hanabi-act-name').textContent = st.name || '湖上花火';
  });

  /* ── Stage Switching ── */
  function showStage(next) {
    if (!['seal', 'castle', 'forming', 'gallery'].includes(next)) return;
    if (next === 'forming') next = 'gallery';
    clearSceneTimers();
    stopFireworksRimSampler();
    stage = next;
    document.body.dataset.stage = next;
    cardSelecting = false;

    for (const view of document.querySelectorAll('.view')) {
      const active = view.id === next + '-view';
      view.classList.toggle('active', active);
      view.inert = !active;
      view.setAttribute('aria-hidden', String(!active));
    }
    document.querySelectorAll('[data-go]').forEach((b) => {
      b.classList.toggle('active', b.dataset.go === next);
      if (b.dataset.go === next) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
    });

    if (next === 'seal') {
      sky.setMode('seal');
      auroraSky?.setPaused(true);
      tree.setPaused(true);
      cardScene?.setPaused(false);
      cardScene?.setPulledCard(null);
    }
    if (next === 'castle') {
      cardScene?.setPaused(true);
      auroraSky?.setPaused(true);
      tree.setPaused(true);
      sky.setMode('castle');
      if (musicPreference !== false) {
        musicEnabled = true;
        sky.player.armSound();
      }
      scheduleCoupleDialogue();
      startFireworksRimSampler();
    }
    if (next === 'gallery') {
      cardScene?.setPaused(true);
      sky.setMode('seal'); // Pause legacy teal sky canvas; use Aurora Violet Snowfall canvas instead!
      auroraSky?.setPaused(false);
      tree.setPaused(false);
      tree.setMode('gallery', { animate: true }); // Triggers helical light-particle contour entrance!
      tree.setPhotos(config.photos);
    }
    updateMusicSource();
    updateMusicButton();
  }

  /* ── Stage 1: 3D Origami Greeting Card Controls & 3 Pull-Out Cards ── */
  function setCardOpen(nextOpen) {
    cardOpen = Boolean(nextOpen);
    $('seal-view').dataset.cardOpen = String(cardOpen);
    $('toggle-card-btn').setAttribute('aria-expanded', String(cardOpen));
    $('toggle-card-label').textContent = cardOpen ? '合上折纸贺卡' : '翻开折纸贺卡';
    $('origami-subtitle').textContent = cardOpen
      ? '折纸千纸鹤已展开 · 点击右侧折纸信袋或下方按钮抽出三张立体卡片'
      : '拖拽可侧转欣赏棉纸烫金浮雕 · 轻触封面翻开折纸内页';
    cardScene?.setOpen(cardOpen);
    if (cardOpen && musicPreference !== false && !musicOn) {
      musicEnabled = true;
      updateMusicSource();
    }
  }

  function handlePulloutSelect(id, hitPoint = null) {
    if (cardSelecting) return;
    if (!cardOpen) {
      setCardOpen(true);
      return;
    }
    cardSelecting = true;
    cardScene?.setPulledCard(id, hitPoint);
    if (musicPreference !== false) musicEnabled = true;

    if (id === 'card1') {
      later(() => {
        cardSelecting = false;
        openChristmasCardShowcase();
      }, 480);
    } else if (id === 'card2') {
      toast('正在抽出湖上花火请柬…', 1800);
      later(() => showStage('castle'), 620);
    } else if (id === 'card3') {
      toast('正在进入极光紫飘雪圣诞树…', 1800);
      later(() => showStage('gallery'), 620);
    }
  }

  function openChristmasCardShowcase() {
    const letter = config.letters[0] || { title: '', body: '' };
    $('polaroid-letter-title').textContent = letter.title || '给你的圣诞悄悄话';
    $('polaroid-letter-body').textContent =
      letter.body || '愿今年冬天也被温柔照亮，\n所有的星光、烟火和极光，\n都替我留在你眼底。';
    $('polaroid-letter-sign').textContent = config.sender ? `— ${config.sender}` : '— Warm & Cozy, Dec 2026';
    $('polaroid-card-3d').classList.remove('flipped');
    $('flip-polaroid-btn').textContent = '翻看背面手写信 ↻';
    openDialog($('christmas-card-dialog'));
  }

  $('flip-polaroid-btn').addEventListener('click', () => {
    const flipped = $('polaroid-card-3d').classList.toggle('flipped');
    $('flip-polaroid-btn').textContent = flipped ? '翻回圣诞拍立得 ↻' : '翻看背面手写信 ↻';
  });
  $('polaroid-to-hanabi').addEventListener('click', () => {
    $('christmas-card-dialog').close();
    showStage('castle');
  });
  $('christmas-card-dialog').addEventListener('close', () => {
    cardScene?.setPulledCard(null);
  });
  $('toggle-card-btn').addEventListener('click', () => setCardOpen(!cardOpen));

  document.querySelectorAll('[data-pullout]').forEach((btn) => {
    const id = btn.dataset.pullout;
    btn.addEventListener('pointerenter', () => { if (cardOpen) cardScene?.setHoveredPullout(id); });
    btn.addEventListener('pointerleave', () => { if (cardOpen) cardScene?.setHoveredPullout(null); });
    btn.addEventListener('click', () => handlePulloutSelect(id));
  });

  async function initOrigamiCardStage() {
    const stageEl = $('origami-stage');
    const canvasEl = $('origami-canvas');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const ORBIT_PER_PX = { yaw: 0.0065, pitch: 0.005 };
    const TAP_MOVE_PX = 8;
    const TAP_MAX_MS = 550;

    try {
      const mod = await import('./card/scene.js');
      cardScene = await mod.createOrigamiCardScene(canvasEl, {
        basePath: './card',
        recipient: config.recipient,
      });
      window.origamiCardScene = cardScene;
      if (stage !== 'seal') cardScene.setPaused(true);
    } catch (err) {
      console.warn('3D origami card fallback:', err);
      stageEl.classList.add('is-flat');
      stageEl.querySelector('.origami-fallback').addEventListener('click', () => setCardOpen(!cardOpen));
      return;
    }

    let down = null, lastX = 0, lastY = 0, lastT = 0, vx = 0, vy = 0;

    function syncPillHighlight(hoveredId) {
      stageEl.classList.toggle('hover-card', Boolean(hoveredId));
      document.querySelectorAll('[data-pullout]').forEach((el) => {
        el.classList.toggle('is-hovered', el.dataset.pullout === hoveredId);
      });
    }

    stageEl.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0 || stage !== 'seal') return;
      const base = cardScene.getOrbit();
      down = { x0: e.clientX, y0: e.clientY, t0: performance.now(), moved: 0, baseX: base.x, baseY: base.y };
      lastX = e.clientX; lastY = e.clientY; lastT = down.t0; vx = 0; vy = 0;
      stageEl.setPointerCapture(e.pointerId);
    });

    stageEl.addEventListener('pointermove', (e) => {
      if (stage !== 'seal') return;
      const now = performance.now();
      const dt = Math.max(0.004, (now - lastT) / 1000);
      vx = vx * 0.4 + ((e.clientX - lastX) / dt) * 0.6;
      vy = vy * 0.4 + ((e.clientY - lastY) / dt) * 0.6;
      lastX = e.clientX; lastY = e.clientY; lastT = now;

      if (down) {
        down.moved = Math.max(down.moved, Math.hypot(e.clientX - down.x0, e.clientY - down.y0));
        if (!reduced.matches && down.moved >= TAP_MOVE_PX) {
          stageEl.classList.add('dragging');
          cardScene.setOrbit(
            down.baseX + (e.clientY - down.y0) * ORBIT_PER_PX.pitch,
            down.baseY + (e.clientX - down.x0) * ORBIT_PER_PX.yaw,
            true,
          );
        }
        return;
      }

      if (e.pointerType === 'mouse' && !reduced.matches) {
        const hoveredId = cardScene.setPointer(e.clientX, e.clientY, true, vx, vy);
        syncPillHighlight(hoveredId);
      }
    });

    stageEl.addEventListener('pointerup', (e) => {
      if (!down) return;
      const heldMs = performance.now() - down.t0;
      const isTap = down.moved < TAP_MOVE_PX && heldMs < TAP_MAX_MS;
      down = null;
      stageEl.classList.remove('dragging');

      if (isTap) {
        if (cardOpen) {
          const hitPull = cardScene.hitPullout(e.clientX, e.clientY);
          if (hitPull) { handlePulloutSelect(hitPull.id, hitPull.point); return; }
          if (cardScene.hitCard(e.clientX, e.clientY)) {
            const rect = stageEl.getBoundingClientRect();
            if (e.clientX < rect.left + rect.width * 0.42) setCardOpen(false);
          }
        } else if (cardScene.hitCard(e.clientX, e.clientY)) {
          setCardOpen(true);
        }
      } else if (!reduced.matches) {
        cardScene.releaseOrbit(vx, vy);
      }
    });

    stageEl.addEventListener('pointercancel', () => {
      down = null;
      stageEl.classList.remove('dragging');
      cardScene.releaseOrbit(0, 0);
      cardScene.setPointer(0, 0, false, 0, 0);
      syncPillHighlight(null);
    });

    stageEl.addEventListener('pointerleave', () => {
      if (!down) {
        cardScene.setPointer(0, 0, false, 0, 0);
        syncPillHighlight(null);
      }
    });
  }

  /* ── Global Navigation & Dialog Wiring ── */
  $('tree-invitation').addEventListener('click', () => { if (stage === 'castle') showStage('gallery'); });
  $('home-button').addEventListener('click', () => showStage('seal'));
  $('back-button').addEventListener('click', () => showStage(stage === 'gallery' ? 'castle' : 'seal'));
  $('retry-show').addEventListener('click', () => sky.player.toggle());
  $('enable-motion').addEventListener('click', () => { if (!sky.player.isPlaying()) sky.player.toggle(); });
  $('expand-button').addEventListener('click', () => tree.toggleExpanded());
  $('replay-tree-btn').addEventListener('click', () => tree.replayEntrance());
  document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => showStage(b.dataset.go)));

  function openDialog(dialog) {
    if (!dialog.open) dialog.showModal();
    document.body.classList.add('scene-dim');
    if (musicOn && !musicChanging) {
      fadeMusic(config.volume * 0.35, 650);
      updateMusicButton();
    }
  }
  function onDialogClose() {
    if (!document.querySelector('dialog[open]')) {
      document.body.classList.remove('scene-dim');
      if (musicOn && !musicChanging) {
        fadeMusic(config.volume, 850);
        updateMusicButton();
      }
    }
  }
  document.querySelectorAll('dialog').forEach((dialog) => {
    dialog.querySelector('.close-dialog')?.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', onDialogClose);
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) {
        const r = dialog.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
      }
    });
  });

  // Van Cleef Vintage Gemstone Locket: click anywhere on the edge/backdrop outside the pendant to close immediately!
  $('vca-backdrop-hit').addEventListener('click', (e) => {
    if (e.target === $('vca-backdrop-hit')) $('photo-dialog').close();
  });
  $('vca-pendant-stage').addEventListener('click', (e) => e.stopPropagation());

  function showPhoto(index) {
    if (!config.photos.length) return;
    photoIndex = (index + config.photos.length) % config.photos.length;
    const p = config.photos[photoIndex];
    $('large-photo').src = p.src;
    $('large-photo').alt = p.caption || '宝石相框中的回忆';
    renderVcaBezelSVG(photoIndex);
    const multi = config.photos.length > 1;
    $('previous-photo').hidden = !multi;
    $('next-photo').hidden = !multi;
    openDialog($('photo-dialog'));
  }
  $('previous-photo').addEventListener('click', (e) => { e.stopPropagation(); showPhoto(photoIndex - 1); });
  $('next-photo').addEventListener('click', (e) => { e.stopPropagation(); showPhoto(photoIndex + 1); });
  $('photo-dialog').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); showPhoto(photoIndex - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); showPhoto(photoIndex + 1); }
  });
  $('credits-button').addEventListener('click', () => openDialog($('credits-dialog')));

  /* ── IndexedDB Persistence, Photos & Music ── */
  storageReady = new Promise((resolve) => {
    if (!window.indexedDB) { resolve(false); return; }
    try {
      const request = indexedDB.open('winter-letter-local', 1);
      request.onupgradeneeded = () => { request.result.createObjectStore('letters'); };
      request.onsuccess = () => { db = request.result; resolve(true); };
      request.onerror = () => resolve(false);
      request.onblocked = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
  async function saveState() {
    await storageReady;
    if (!db) return false;
    return new Promise((resolve) => {
      const tx = db.transaction('letters', 'readwrite');
      tx.objectStore('letters').put(structuredClone(config), defaults.id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    });
  }
  async function restoreState() {
    await storageReady;
    if (!db) return;
    const saved = await new Promise((resolve) => {
      const req = db.transaction('letters', 'readonly').objectStore('letters').get(defaults.id);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
    if (saved?.id === defaults.id && Array.isArray(saved.letters) && saved.letters.length === 2 && Array.isArray(saved.photos)) {
      config = normalizeConfig(saved);
      applyConfig();
    }
  }

  function applyConfig() {
    $('recipient-label').textContent = config.recipient || '你';
    document.title = config.title || '冬日折纸贺卡 · 湖上花火与极光树';
    cardScene?.setRecipient(config.recipient);
    tree.setPhotos(config.photos);
    updateMusicSource();
    renderPhotoList();
  }
  function fillEditor() {
    $('edit-recipient').value = config.recipient;
    $('edit-sender').value = config.sender;
    for (let i = 0; i < 2; i++) {
      $('edit-title-' + i).value = config.letters[i].title;
      $('edit-body-' + i).value = config.letters[i].body;
    }
    $('music-volume').value = config.volume;
    renderPhotoList();
    updateMusicLabel();
  }
  function collectEditor() {
    config.recipient = $('edit-recipient').value.trim();
    config.sender = $('edit-sender').value.trim();
    for (let i = 0; i < 2; i++) {
      config.letters[i] = { title: $('edit-title-' + i).value.trim(), body: $('edit-body-' + i).value.trim() };
    }
    config.volume = Number($('music-volume').value);
  }
  $('edit-button').addEventListener('click', () => { fillEditor(); openDialog($('editor-dialog')); });
  $('letter-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    collectEditor();
    applyConfig();
    await saveState();
    toast('文字与照片已保存。');
    $('editor-dialog').close();
  });

  const choosePhotos = () => { if (!importBusy) $('photo-input').click(); };
  $('add-photos').addEventListener('click', choosePhotos);
  $('editor-add-photos').addEventListener('click', choosePhotos);
  function readDataURL(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('read'));
      reader.readAsDataURL(file);
    });
  }
  async function preparePhoto(file) {
    if (!file.type.startsWith('image/') || file.size > 35 * 1024 * 1024) throw new Error('format');
    const src = await readDataURL(file);
    const img = new Image();
    img.src = src;
    await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; });
    const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return { id: 'photo-' + cryptoId(), src: canvas.toDataURL('image/jpeg', 0.88), caption: file.name.replace(/\.[^.]+$/, '').slice(0, 70) };
  }
  function cryptoId() {
    return globalThis.crypto?.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
  }
  $('photo-input').addEventListener('change', async (e) => {
    const selected = [...e.target.files];
    e.target.value = '';
    if (!selected.length) return;
    if (config.photos.length >= 36) { toast('最多收藏 36 枚宝石吊坠。'); return; }
    importBusy = true;
    $('add-photos').disabled = true;
    $('editor-add-photos').disabled = true;
    const capacity = 36 - config.photos.length;
    const files = selected.slice(0, capacity);
    let failed = 0;
    toast('正在镶嵌宝石相框…', 8000);
    for (const file of files) {
      try { config.photos.push(await preparePhoto(file)); } catch { failed++; }
    }
    tree.setPhotos(config.photos);
    renderPhotoList();
    await saveState();
    importBusy = false;
    $('add-photos').disabled = false;
    $('editor-add-photos').disabled = false;
    toast(`已挂上 ${files.length - failed} 枚宝石相框。`, 4000);
  });
  function renderPhotoList() {
    $('photo-list').replaceChildren();
    config.photos.forEach((p) => {
      const div = document.createElement('div');
      div.className = 'photo-item';
      const img = document.createElement('img');
      img.src = p.src;
      img.alt = p.caption;
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = '×';
      button.setAttribute('aria-label', '移除照片 ' + p.caption);
      button.addEventListener('click', async () => {
        config.photos = config.photos.filter((photo) => photo.id !== p.id);
        tree.setPhotos(config.photos);
        renderPhotoList();
        await saveState();
      });
      const label = document.createElement('p');
      label.textContent = p.caption;
      div.append(img, button, label);
      $('photo-list').append(div);
    });
  }

  /* ── Audio Engine ── */
  function musicKey() { return stage === 'castle' ? 'castle' : stage === 'seal' ? 'seal' : 'tree'; }
  function listeningVolume() { return config.volume * (document.querySelector('dialog[open]') ? 0.35 : 1); }
  let requestedTrackKey = '', requestedTrackSrc = '';
  function updateMusicSource() { updateMusicLabel(); switchMusic(musicKey()); }
  function updateMusicLabel() {
    for (const key of ['seal', 'castle', 'tree']) {
      const track = config.musicTracks[key];
      $('music-file-name-' + key).textContent = track.src ? '已就绪：' + track.title : '待添加可播放音频';
    }
  }
  function updateMusicButton() {
    const key = musicKey(), track = config.musicTracks[key];
    sky.player.setSoundLevel(stage === 'castle' && musicOn && activeTrackKey === 'castle' && !document.hidden ? listeningVolume() : 0);
    $('music-button').querySelector('use').setAttribute('href', musicOn ? '#i-sound' : '#i-mute');
    $('music-button').title = `${trackNames[key]} · ${track.title}`;
    const coverPlaying = musicOn && activeTrackKey === 'seal';
    $('enable-music').querySelector('span').textContent = coverPlaying ? '暂停冬日旋律' : '开启冬日旋律';
    $('enable-music').setAttribute('aria-pressed', String(coverPlaying));
  }
  function fadeMusic(target, duration = 900) {
    cancelAnimationFrame(fadeFrame);
    if (fadeResolve) { fadeResolve(false); fadeResolve = null; }
    const from = audio.volume, start = performance.now();
    return new Promise((resolve) => {
      fadeResolve = resolve;
      const tick = (now) => {
        const t = Math.min(1, (now - start) / Math.max(1, duration));
        audio.volume = Math.min(1, Math.max(0, from + (target - from) * (t * t * (3 - 2 * t))));
        if (t < 1) fadeFrame = requestAnimationFrame(tick);
        else { fadeResolve = null; resolve(true); }
      };
      fadeFrame = requestAnimationFrame(tick);
    });
  }
  async function playCurrentMusic(ticket) {
    if (!musicEnabled || !activeTrackSrc || ticket !== musicTransition) return;
    musicStarting = true;
    try {
      audio.volume = 0.001;
      await audio.play();
      if (ticket !== musicTransition) return;
      musicOn = true;
      fadeMusic(listeningVolume(), 1200);
    } catch {
      if (ticket !== musicTransition) return;
      musicOn = false;
    } finally {
      if (ticket === musicTransition) musicStarting = false;
    }
    updateMusicButton();
  }
  async function switchMusic(key) {
    const track = config.musicTracks[key];
    if (musicChanging && requestedTrackKey === key && requestedTrackSrc === track.src) return;
    if (!musicChanging && activeTrackKey === key && activeTrackSrc === track.src) {
      updateMusicButton();
      if (musicEnabled && track.src && audio.paused && !musicStarting) playCurrentMusic(musicTransition);
      return;
    }
    requestedTrackKey = key; requestedTrackSrc = track.src;
    const ticket = ++musicTransition; musicChanging = true;
    if (!audio.paused && audio.volume > 0.001) await fadeMusic(0, 600);
    if (ticket !== musicTransition) return;
    audio.pause(); musicOn = false;
    activeTrackKey = key; activeTrackSrc = track.src;
    if (track.src) { audio.src = track.src; audio.load(); }
    else { audio.removeAttribute('src'); audio.load(); }
    musicChanging = false; updateMusicButton();
    if (musicEnabled && track.src) await playCurrentMusic(ticket);
  }
  function pauseMusic() {
    musicEnabled = false; musicPreference = false; musicOn = false;
    musicTransition++; musicChanging = false; musicStarting = false;
    requestedTrackKey = requestedTrackSrc = '';
    cancelAnimationFrame(fadeFrame);
    if (fadeResolve) { fadeResolve(false); fadeResolve = null; }
    audio.pause(); audio.volume = 0; updateMusicButton();
  }
  function chooseMusic(key) { if (!musicImportBusy) { importTrackKey = key; $('music-input').click(); } }
  function toggleMusic() {
    const key = musicKey();
    if (!config.musicTracks[key].src) { chooseMusic(key); return; }
    if (musicOn || ((musicChanging || musicStarting) && musicEnabled)) pauseMusic();
    else {
      musicPreference = true; musicEnabled = true;
      if (key === 'castle') sky.player.armSound();
      updateMusicSource();
    }
  }
  $('music-button').addEventListener('click', toggleMusic);
  $('enable-music').addEventListener('click', toggleMusic);
  for (const key of ['seal', 'tree']) $('editor-music-' + key).addEventListener('click', () => chooseMusic(key));

  $('music-input').addEventListener('change', async (e) => {
    const file = e.target.files[0], key = importTrackKey;
    e.target.value = '';
    if (!file) return;
    if ((!file.type.startsWith('audio/') && !/\.(mp3|m4a|ogg|wav|aac|flac)$/i.test(file.name)) || file.size > 40 * 1024 * 1024) {
      toast('请选择不超过 40 MB 的可播放音频文件。', 5000);
      return;
    }
    musicImportBusy = true;
    try {
      config.musicTracks[key] = { title: file.name.replace(/\.[^.]+$/, ''), src: await readDataURL(file) };
      updateMusicLabel();
      if (key === musicKey()) { musicPreference = true; musicEnabled = true; updateMusicSource(); }
      await saveState();
      toast(`${trackNames[key]}的音乐已保存。`, 4000);
    } catch {
      toast('音频读取失败，请换成 MP3 或 M4A。', 5000);
    } finally {
      musicImportBusy = false;
    }
  });

  document.addEventListener('visibilitychange', updateMusicButton);
  $('music-volume').addEventListener('input', (e) => {
    config.volume = Number(e.target.value);
    updateMusicButton();
    if (musicOn && !musicChanging) fadeMusic(listeningVolume(), 120);
  });
  $('fullscreen-button').addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
      else toast('此浏览器暂不支持全屏。');
    } catch {
      toast('此浏览器暂不支持全屏。');
    }
  });

  /* ── Boot ── */
  applyConfig();
  restoreState();
  initOrigamiCardStage();
  initAuroraTreeStage();
  const params = new URLSearchParams(location.search);
  const initialScene = params.get('scene') === 'hanabi' || location.hash === '#hanabi'
    ? 'castle'
    : params.get('scene') === 'aurora' || location.hash === '#aurora'
      ? 'gallery'
      : 'seal';
  showStage(initialScene);
})();
