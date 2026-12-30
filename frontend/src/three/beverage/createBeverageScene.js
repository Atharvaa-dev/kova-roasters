import { visibleFrames } from '../visibleFrames';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { createTabletop, createShadowMap } from './cafeSurfaces';
import { buildDrinkModel } from './buildDrinkModel';
import { resolveLabelCollisions } from './ingredientProjection';
import { resolveQualityPreset } from './quality';

/**
 * Single reusable Three.js beverage scene controller.
 * - Reuses ONE WebGLRenderer, RoomEnvironment, lights, shadow & camera across drink switches.
 * - Computes dynamic THREE.Box3 camera bounds for Complete / Exploded / Inspect / Customized modes.
 * - Supports full interactive reduced-motion render-on-demand updates (never freezes permanently!).
 * - Runs authentic drink-specific Brew My Coffee GSAP sequences (no espresso poured into Matcha!).
 */
export function createBeverageScene({
  container,
  initialDrink,
  initialOptions,
  isDark = false,
  qualityPref = 'AUTO',
  onSelectLayer,
  onLabelsUpdate,
  onBrewStateChange,
  onSoundCue,
}) {
  const quality = resolveQualityPreset(qualityPref);
  const prefersReduced =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  const renderer = new THREE.WebGLRenderer({
    antialias: quality.antialias,
    alpha: true,
    powerPreference: quality.id === 'HIGH' ? 'high-performance' : 'default',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.pixelRatioCap));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, quality.envResolution);
  room.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.38;

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);

  // Studio 3-point warm lighting
  const keyLight = new THREE.DirectionalLight(initialDrink.lightWarmth || 0xfff3e0, 3.2);
  keyLight.position.set(-4.5, 6.2, 2.8);
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xffebdc, 0.68);
  fillLight.position.set(4.6, 2.4, 2.5);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xffe2bf, 2.35);
  rimLight.position.set(-2.0, 4.0, -5.0);
  scene.add(rimLight);

  const rootGroup = new THREE.Group();
  scene.add(rootGroup);

  const floor = createTabletop(quality.id === 'LOW');
  scene.add(floor);
  const shadowTex = createShadowMap();
  const shadowGeo = new THREE.PlaneGeometry(3.2, 3.2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: isDark ? 0.56 : 0.34,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.renderOrder = -4;
  scene.add(shadowMesh);

  // Controller state
  let currentDrink = initialDrink;
  let currentOptions = initialOptions || initialDrink.defaultOptions;
  let currentDark = isDark;
  let currentQuality = quality;
  let currentMode = 'COMPLETE'; // COMPLETE | EXPLODED | INSPECT | CUSTOMIZED
  let selectedKey = null;
  let disposed = false;
  let brewTl = null;
  let switchTl = null;
  let isBrewing = false;
  let dragging = false;
  let lastPointerInteraction = 0;
  let zoomFactor = 1.0;

  let drinkModel = null;

  const rotationTarget = { x: 0.11, y: -0.24 };
  const camState = { dist: 5.8, lookY: 1.05, lookX: 0 };
  const camTarget = { dist: 5.8, lookY: 1.05, lookX: 0 };

  // Scratch vectors (zero per-frame allocation!)
  const tmpBox = new THREE.Box3();
  const tmpSize = new THREE.Vector3();
  const tmpCenter = new THREE.Vector3();
  const tmpVec = new THREE.Vector3();

  function mountDrinkModel(drink, options, darkFlag, qual) {
    if (drinkModel) {
      rootGroup.remove(drinkModel.drinkGroup);
      drinkModel.dispose();
    }
    drinkModel = buildDrinkModel({ drink, options, isDark: darkFlag, quality: qual });
    keyLight.color.setHex(drink.lightWarmth || 0xfff3e0);
    const hot = drinkModel.hot;
    floor.position.y = hot ? -0.244 : -0.123;
    shadowMesh.position.set(hot ? 0.22 : 0.18, floor.position.y + 0.002, 0.09);
    shadowMesh.scale.setScalar((hot ? 1.56 : 0.84) * (options.size === 'LARGE' ? 1.05 : 1));
    rootGroup.add(drinkModel.drinkGroup);
    applyModePositionsInstant(currentMode === 'EXPLODED' || (currentMode === 'INSPECT' && selectedKey));
    applyLayerHighlight();
  }

  function applyModePositionsInstant(isExploded) {
    if (!drinkModel) return;
    drinkModel.glassGroup.position.y = isExploded ? -0.45 : 0;
    const [body, base, rim] = drinkModel.restingOpacity;
    drinkModel.glassMat.opacity = isExploded ? 0.065 : body;
    drinkModel.baseMat.opacity = isExploded ? 0.08 : base;
    drinkModel.rimMat.opacity = isExploded ? 0.15 : rim;
    if (drinkModel.condensationMesh) {
      drinkModel.condensationMesh.visible = !isExploded;
    }
    drinkModel.layerEntries.forEach((le) => {
      le.group.visible = !le.isEmptyIce;
      le.group.position.y = isExploded ? le.explodedY : le.assembledY;
      le.group.scale.setScalar(1);
    });
  }

  function computeCameraFraming(mode, layerKey) {
    if (!drinkModel) return { dist: 5.8, lookY: 1.05, lookX: 0 };
    const w = container.clientWidth || 500;
    const h = container.clientHeight || 460;
    const aspect = w / h;
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);

    // Inspect mode focuses smoothly on the selected layer
    if (mode === 'INSPECT' && layerKey) {
      const target = drinkModel.layerEntries.find((l) => l.key === layerKey && !l.isEmptyIce);
      if (target) {
        tmpBox.setFromObject(target.group);
        tmpBox.getSize(tmpSize);
        tmpBox.getCenter(tmpCenter);
        const spanY = Math.max(tmpSize.y, 0.72);
        const spanX = Math.max(tmpSize.x, 1.3);
        const dV = ((spanY * 2.05) / 2) / Math.tan(vFov / 2);
        const dH = ((spanX * 1.95) / 2) / Math.tan(hFov / 2);
        return {
          dist: Math.max(dV, dH, 3.6) * zoomFactor,
          lookY: target.group.position.y + target.centerOffsetY,
          lookX: 0,
        };
      }
    }

    // Frame the vessel, excluding the invisible pour stream and the rising steam.
    if (mode !== 'EXPLODED') {
      const hot = drinkModel.hot;
      const distV = (hot ? 3.9 : 3.62) / (2 * Math.tan(vFov / 2));
      const distH = (hot ? 4.25 : 2.8) / (2 * Math.tan(hFov / 2));
      const lookY = hot ? (w < 440 ? 0.36 : 0.46) : 1.04;
      return { dist: Math.max(distV, distH) * zoomFactor, lookY, lookX: 0 };
    }

    // Real THREE.Box3 computed over target positions (never hardcoded magic heights!)
    const prevY = drinkModel.layerEntries.map((le) => le.group.position.y);
    const prevGlassY = drinkModel.glassGroup.position.y;
    drinkModel.glassGroup.position.y = -0.45;
    drinkModel.layerEntries.forEach((le) => {
      if (!le.isEmptyIce) le.group.position.y = le.explodedY;
    });
    drinkModel.drinkGroup.updateMatrixWorld(true);

    tmpBox.setFromObject(drinkModel.drinkGroup);
    if (tmpBox.isEmpty()) {
      tmpBox.set(new THREE.Vector3(-0.9, -0.2, -0.9), new THREE.Vector3(0.9, 2.4, 0.9));
    }
    tmpBox.getSize(tmpSize);
    tmpBox.getCenter(tmpCenter);

    // Restore live positions
    drinkModel.glassGroup.position.y = prevGlassY;
    drinkModel.layerEntries.forEach((le, i) => {
      le.group.position.y = prevY[i];
    });
    drinkModel.drinkGroup.updateMatrixWorld(true);

    const padV = 1.24;
    const padH = w >= 720 ? 1.82 : 1.38;
    const distV = ((tmpSize.y * padV) / 2) / Math.tan(vFov / 2);
    const distH = ((Math.max(tmpSize.x, tmpSize.z) * padH) / 2) / Math.tan(hFov / 2);

    // Slight horizontal offset on desktop exploded mode so glass clears right callout badges
    const lookX = w >= 720 ? 0.34 : 0;

    return {
      dist: Math.max(distV, distH, 3.8) * zoomFactor + 0.35,
      lookY: tmpCenter.y,
      lookX,
    };
  }

  function applyLayerHighlight() {
    if (!drinkModel) return;
    const hasSelection = Boolean(selectedKey);
    drinkModel.layerEntries.forEach((le) => {
      const isSel = selectedKey === le.key;
      le.mats.forEach((m, mi) => {
        const baseOp = le.baseOpacityByMat[mi] ?? 1;
        if (hasSelection && !isSel) {
          m.transparent = true;
          m.opacity = Math.max(0.26, baseOp * 0.36);
        } else {
          m.transparent = baseOp < 0.999;
          m.opacity = baseOp;
        }
        if (m.emissive) {
          m.emissive.set(isSel ? '#c49a6c' : '#000000');
          m.emissiveIntensity = isSel ? 0.24 : 0;
        }
      });
    });
  }

  function pushProjectedLabels(force = false) {
    if (!onLabelsUpdate || !drinkModel) return;
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    const show = currentMode === 'EXPLODED' || (currentMode === 'INSPECT' && selectedKey);
    if (!show) {
      if (force) onLabelsUpdate([]);
      return;
    }

    rootGroup.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    const raw = drinkModel.layerEntries
      .filter((le) => !le.isEmptyIce)
      .map((le) => {
        tmpVec.set(0.58, le.group.position.y + le.centerOffsetY, 0);
        tmpVec.applyMatrix4(rootGroup.matrixWorld);
        tmpVec.project(camera);
        return {
          key: le.key,
          label: le.label,
          color: le.color,
          anchorX: (tmpVec.x * 0.5 + 0.5) * w,
          anchorY: (-tmpVec.y * 0.5 + 0.5) * h,
        };
      });
    onLabelsUpdate(resolveLabelCollisions(raw, w, h));
  }

  let elevation = 0.5;
  let pitch = rotationTarget.x;
  function renderFrame(nowMs = performance.now()) {
    if (disposed || !drinkModel) return;
    const t = nowMs * 0.001;

    // Gentle idle sway only when not dragging, not brewing, and motion allowed
    const idleReady = !dragging && !isBrewing && !prefersReduced && nowMs - lastPointerInteraction > 1800;
    const sway = idleReady ? Math.sin(t * 0.35) * 0.09 : 0;

    if (prefersReduced) {
      rootGroup.rotation.y = rotationTarget.y;
      pitch = rotationTarget.x;
      camState.dist = camTarget.dist;
      camState.lookY = camTarget.lookY;
      camState.lookX = camTarget.lookX;
    } else {
      rootGroup.rotation.y += (rotationTarget.y + sway - rootGroup.rotation.y) * 0.1;
      pitch += (rotationTarget.x - pitch) * 0.1;
      camState.dist += (camTarget.dist - camState.dist) * 0.12;
      camState.lookY += (camTarget.lookY - camState.lookY) * 0.12;
      camState.lookX += (camTarget.lookX - camState.lookX) * 0.12;
    }

    const exploded = currentMode === 'EXPLODED' || (currentMode === 'INSPECT' && selectedKey);
    const target = exploded ? 0.1 : drinkModel.hot ? 0.5 : 0.23;
    elevation += (target - elevation) * (prefersReduced ? 1 : 0.12);
    const angle = Math.max(0.09, elevation + pitch);
    camera.position.set(camState.lookX, camState.lookY + camState.dist * Math.sin(angle), camState.dist * Math.cos(angle));
    const fade = prefersReduced ? 1 : 0.18;
    floor.material.opacity += ((exploded ? 0 : 1) - floor.material.opacity) * fade;
    shadowMat.opacity = floor.material.opacity * 0.93;
    floor.visible = shadowMesh.visible = floor.material.opacity > 0.01;
    if (drinkModel.steamMesh) {
      drinkModel.steamMesh.visible = !exploded && !isBrewing;
      drinkModel.steamMesh.rotation.y = -rootGroup.rotation.y;
    }
    camera.lookAt(camState.lookX, camState.lookY, 0);

    // Subtle floating motion on ice cubes
    if (!prefersReduced && drinkModel.floatingIce.length > 0 && currentMode !== 'EXPLODED' && !isBrewing) {
      drinkModel.floatingIce.forEach((f) => {
        f.mesh.position.y = f.baseY + Math.sin(t * 1.15 + f.phase) * 0.014;
      });
    }

    // Update hot steam shader uniform
    if (drinkModel.steamMat) {
      drinkModel.steamMat.uniforms.uTime.value = prefersReduced ? 1.2 : t;
    }

    // Scroll pouring stream streak texture downward while pouring
    if (drinkModel.streamMesh.visible && drinkModel.streamTex) {
      drinkModel.streamTex.offset.y -= 0.06;
    }

    renderer.render(scene, camera);
  }

  function renderOnce() {
    if (disposed) return;
    renderFrame(performance.now());
    pushProjectedLabels(true);
  }

  // Mount initial drink
  mountDrinkModel(currentDrink, currentOptions, currentDark, currentQuality);

  const resize = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (w <= 0 || h <= 0) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    const fit = computeCameraFraming(currentMode, selectedKey);
    camTarget.dist = fit.dist;
    camTarget.lookY = fit.lookY;
    camTarget.lookX = fit.lookX;
    camState.dist = fit.dist;
    camState.lookY = fit.lookY;
    camState.lookX = fit.lookX;
    renderOnce();
  };

  resize();
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  ro?.observe(container);

  // Pointer drag-to-rotate + click raycast to inspect layer
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let moved = false;
  let lastX = 0;
  let lastY = 0;

  const onDown = (e) => {
    dragging = true;
    moved = false;
    lastX = e.clientX;
    lastY = e.clientY;
    lastPointerInteraction = performance.now();
    try { container.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  };
  const onMove = (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    if (Math.hypot(dx, dy) > 2) moved = true;
    rotationTarget.y += dx * 0.011;
    rotationTarget.x = THREE.MathUtils.clamp(rotationTarget.x + dy * 0.005, -0.18, 0.42);
    lastX = e.clientX;
    lastY = e.clientY;
    lastPointerInteraction = performance.now();
    if (prefersReduced) renderOnce();
  };
  const onUp = (e) => {
    dragging = false;
    lastPointerInteraction = performance.now();
    if (!moved && e.target === renderer.domElement && drinkModel && !isBrewing) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const meshes = [];
      drinkModel.layerEntries.forEach((le) => {
        if (!le.isEmptyIce) {
          le.group.traverse((o) => {
            if (o.isMesh && o.userData.layerKey) meshes.push(o);
          });
        }
      });
      const hits = raycaster.intersectObjects(meshes);
      if (hits.length > 0) {
        onSelectLayer?.(hits[0].object.userData.layerKey);
      }
    }
  };
  const onWheel = (e) => {
    // Only allow controlled zoom if user holds Ctrl/Alt or clicks buttons, never hijack normal scrolling
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    zoomFactor = THREE.MathUtils.clamp(zoomFactor + (e.deltaY > 0 ? 0.08 : -0.08), 0.78, 1.32);
    const fit = computeCameraFraming(currentMode, selectedKey);
    camTarget.dist = fit.dist;
    if (prefersReduced) renderOnce();
  };

  container.addEventListener('pointerdown', onDown);
  container.addEventListener('pointermove', onMove);
  container.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);

  let lastLabelPush = 0;
  const frames = visibleFrames(container, (now) => {
    renderFrame(now);
    if ((currentMode === 'EXPLODED' || (currentMode === 'INSPECT' && selectedKey)) && now - lastLabelPush > 55) {
      lastLabelPush = now;
      pushProjectedLabels(false);
    }
  }, {
    reduced: prefersReduced,
    fps: () => currentQuality.id === 'LOW' ? 30 : 60,
  });

  function transitionToMode(nextMode, nextLayerKey = selectedKey) {
    if (disposed || !drinkModel) return;
    currentMode = nextMode;
    selectedKey = nextLayerKey;
    const isExploded = nextMode === 'EXPLODED';
    const fit = computeCameraFraming(nextMode, nextLayerKey);
    applyLayerHighlight();

    if (prefersReduced) {
      applyModePositionsInstant(isExploded);
      camTarget.dist = fit.dist;
      camTarget.lookY = fit.lookY;
      camTarget.lookX = fit.lookX;
      camState.dist = fit.dist;
      camState.lookY = fit.lookY;
      camState.lookX = fit.lookX;
      renderOnce();
      return;
    }

    gsap.killTweensOf(camTarget);
    gsap.killTweensOf(drinkModel.glassGroup.position);
    gsap.killTweensOf(drinkModel.glassMat);
    gsap.killTweensOf(drinkModel.baseMat);
    gsap.killTweensOf(drinkModel.rimMat);
    drinkModel.layerEntries.forEach((le) => gsap.killTweensOf(le.group.position));

    gsap.to(camTarget, {
      dist: fit.dist,
      lookY: fit.lookY,
      lookX: fit.lookX,
      duration: 0.72,
      ease: 'power3.inOut',
    });
    gsap.to(drinkModel.glassGroup.position, {
      y: isExploded ? -0.45 : 0,
      duration: 0.75,
      ease: 'power3.inOut',
    });
    const [body, base, rim] = drinkModel.restingOpacity;
    gsap.to(drinkModel.glassMat, { opacity: isExploded ? 0.065 : body, duration: 0.55 });
    gsap.to(drinkModel.baseMat, { opacity: isExploded ? 0.08 : base, duration: 0.55 });
    gsap.to(drinkModel.rimMat, { opacity: isExploded ? 0.16 : rim, duration: 0.55 });
    if (drinkModel.condensationMesh) {
      drinkModel.condensationMesh.visible = !isExploded;
    }

    drinkModel.layerEntries.forEach((le, idx) => {
      if (le.isEmptyIce) return;
      gsap.to(le.group.position, {
        y: isExploded ? le.explodedY : le.assembledY,
        duration: 0.78,
        delay: isExploded ? idx * 0.04 : (drinkModel.layerEntries.length - 1 - idx) * 0.03,
        ease: 'power3.inOut',
      });
    });

    if (!isExploded && nextMode !== 'INSPECT') {
      onLabelsUpdate?.([]);
    } else {
      window.setTimeout(() => pushProjectedLabels(true), 80);
    }
  }

  function finishBrewInstant() {
    if (brewTl) {
      brewTl.kill();
      brewTl = null;
    }
    isBrewing = false;
    onBrewStateChange?.({ playing: false, stage: 'done', progress: 1 });
    if (!drinkModel) return;
    if (drinkModel.hot) drinkModel.glassMat.opacity = 1;
    drinkModel.streamMesh.visible = false;
    drinkModel.rippleMesh.visible = false;
    drinkModel.layerEntries.forEach((le) => {
      le.group.visible = !le.isEmptyIce;
      le.group.scale.set(1, 1, 1);
      le.group.position.y = currentMode === 'EXPLODED' ? le.explodedY : le.assembledY;
    });
    if (drinkModel.steamMesh) drinkModel.steamMesh.visible = true;
    const fit = computeCameraFraming(currentMode, selectedKey);
    camTarget.dist = fit.dist;
    camTarget.lookY = fit.lookY;
    camTarget.lookX = fit.lookX;
    if (prefersReduced) renderOnce();
  }

  function playBrew() {
    if (disposed || !drinkModel) return;
    if (prefersReduced) {
      onBrewStateChange?.({ playing: false, stage: 'done', progress: 1 });
      transitionToMode('COMPLETE', null);
      return;
    }
    if (brewTl) {
      brewTl.kill();
      brewTl = null;
    }

    // Move to assembled view first
    currentMode = 'COMPLETE';
    selectedKey = null;
    applyLayerHighlight();
    onLabelsUpdate?.([]);
    applyModePositionsInstant(false);

    const dm = drinkModel;
    isBrewing = true;
    gsap.killTweensOf([dm.glassMat, dm.baseMat, dm.rimMat, dm.glassGroup.position, camTarget]);
    dm.layerEntries.forEach(le => gsap.killTweensOf(le.group.position));
    if (dm.hot) dm.glassMat.opacity = 0.21;
    onBrewStateChange?.({ playing: true, stage: dm.hot ? 'cup' : 'glass', progress: 0.08 });

    // Hide layers & steam initially for empty glass opening scene
    dm.layerEntries.forEach((le) => {
      if (le.isEmptyIce) return;
      le.group.visible = false;
      le.group.scale.set(1, 0.01, 1);
    });
    if (dm.steamMesh) dm.steamMesh.visible = false;
    dm.streamMesh.visible = false;
    dm.rippleMesh.visible = false;

    const tl = gsap.timeline({
      onComplete: () => {
        dm.streamMesh.visible = false;
        dm.rippleMesh.visible = false;
        if (dm.steamMesh) dm.steamMesh.visible = true;
        isBrewing = false;
        brewTl = null;
        onBrewStateChange?.({ playing: false, stage: 'done', progress: 1 });
      },
    });
    brewTl = tl;

    // Scene 1: Empty glass framing (0 -> 0.45s)
    const baseFit = computeCameraFraming('COMPLETE', null);
    tl.call(() => {
      onSoundCue?.('cup');
      onBrewStateChange?.({ playing: true, stage: dm.hot ? 'cup' : 'glass', progress: 0.12 });
    }, null, 0);
    tl.to(camTarget, { dist: baseFit.dist * 0.9, lookY: baseFit.lookY, lookX: 0, duration: 0.45, ease: 'power2.out' }, 0);

    // Build sequential beverage-specific stages (zero espresso poured into Matcha!)
    let cursorT = 0.45;
    let streamTopY = dm.glassTopY + 0.55;
    // Float the ice on the completed liquid blend, then place the garnish.
    const steps = dm.layerEntries.filter(l => !l.isEmptyIce);
    const order = { ice: 1, zest: 2, cream: 3 };
    steps.sort((a, b) => (order[a.kind] || 0) - (order[b.kind] || 0));
    const totalLayers = steps.length;
    steps.forEach((le, idx) => {
      const isSolid = le.kind === 'cream' || le.kind === 'ice' || le.kind === 'zest';
      const dur = isSolid ? 0.62 : 0.85;
      const stageColor = le.color || '#4b2914';
      const stageName =
        le.kind === 'espresso'
          ? 'espresso'
          : le.kind === 'matcha'
          ? 'matcha'
          : le.kind === 'milk'
          ? 'milk'
          : le.kind === 'ice'
          ? 'ice'
          : le.kind === 'cream' || le.kind === 'zest'
          ? 'topping'
          : 'base';

      const pct = Math.min(0.95, 0.2 + ((idx + 1) / Math.max(1, totalLayers)) * 0.72);

      tl.call(() => {
        onBrewStateChange?.({ playing: true, stage: stageName, progress: pct });
        le.group.visible = true;
        if (isSolid) {
          onSoundCue?.(le.kind === 'ice' ? 'ice' : 'cup');
          dm.streamMesh.visible = false;
          dm.rippleMesh.visible = false;
          le.group.position.y = le.assembledY + 0.52;
          le.group.scale.set(0.85, 0.85, 0.85);
        } else {
          onSoundCue?.(le.kind === 'espresso' ? 'espresso' : 'pour');
          dm.streamMat.color.set(stageColor);
          const liquidTargetY = le.assembledY + le.h;
          const streamH = Math.max(0.6, streamTopY - le.assembledY);
          dm.streamMesh.scale.set(1, streamH / 1.9, 1);
          dm.streamMesh.position.set(0, le.assembledY + streamH / 2, 0);
          dm.streamMesh.visible = true;

          dm.rippleMesh.position.set(0, liquidTargetY * 0.92, 0);
          dm.rippleMesh.visible = true;
          dm.rippleMat.opacity = 0.55;
        }
      }, null, cursorT);

      if (isSolid) {
        tl.to(le.group.position, { y: le.assembledY, duration: dur, ease: 'bounce.out' }, cursorT);
        tl.to(le.group.scale, { x: 1, y: 1, z: 1, duration: dur * 0.75, ease: 'power2.out' }, cursorT);
      } else {
        tl.to(le.group.scale, { y: 1, x: 1, z: 1, duration: dur, ease: 'power2.inOut' }, cursorT);
        tl.to(dm.rippleMesh.scale, { x: 1.9, y: 1.9, duration: dur, ease: 'power1.out' }, cursorT);
        tl.to(dm.rippleMat, { opacity: 0, duration: dur * 0.85, ease: 'power1.out' }, cursorT + 0.12);
        tl.call(() => {
          dm.streamMesh.visible = false;
          dm.rippleMesh.visible = false;
          dm.rippleMesh.scale.set(1, 1, 1);
        }, null, cursorT + dur - 0.04);
      }
      cursorT += dur * 0.88;
    });

    if (dm.hot) tl.to(dm.glassMat, { opacity: 1, duration: 0.6 }, cursorT);
    // Final settle framing + steam reveal
    tl.to(camTarget, { dist: baseFit.dist, lookY: baseFit.lookY, lookX: 0, duration: 0.65, ease: 'power3.out' }, cursorT);
    tl.to(rotationTarget, { y: -0.24, x: 0.11, duration: 0.65, ease: 'power3.out' }, cursorT);
  }

  return {
    setDrink(nextDrink, nextOptions) {
      if (disposed) return;
      if (brewTl) finishBrewInstant();
      currentDrink = nextDrink;
      currentOptions = nextOptions || nextDrink.defaultOptions;
      selectedKey = null;

      if (prefersReduced || !drinkModel) {
        mountDrinkModel(currentDrink, currentOptions, currentDark, currentQuality);
        const fit = computeCameraFraming(currentMode, null);
        camTarget.dist = fit.dist;
        camTarget.lookY = fit.lookY;
        camTarget.lookX = fit.lookX;
        camState.dist = fit.dist;
        camState.lookY = fit.lookY;
        camState.lookX = fit.lookX;
        renderOnce();
        return;
      }

      if (switchTl) switchTl.kill();
      const outgoing = drinkModel.drinkGroup;
      switchTl = gsap.timeline({
        onComplete: () => { switchTl = null; },
      });
      switchTl
        .to(outgoing.position, { z: -0.55, y: -0.08, duration: 0.28, ease: 'power2.in' })
        .to(outgoing.scale, { x: 0.84, y: 0.84, z: 0.84, duration: 0.28, ease: 'power2.in' }, 0)
        .call(() => {
          if (disposed) return;
          mountDrinkModel(currentDrink, currentOptions, currentDark, currentQuality);
          drinkModel.drinkGroup.position.set(0, -0.08, 0.22);
          drinkModel.drinkGroup.scale.setScalar(0.86);
          const fit = computeCameraFraming(currentMode, null);
          gsap.to(camTarget, { dist: fit.dist, lookY: fit.lookY, lookX: fit.lookX, duration: 0.55, ease: 'power3.out' });
          gsap.to(drinkModel.drinkGroup.position, { y: 0, z: 0, duration: 0.52, ease: 'power3.out' });
          gsap.to(drinkModel.drinkGroup.scale, { x: 1, y: 1, z: 1, duration: 0.52, ease: 'power3.out' });
          window.setTimeout(() => pushProjectedLabels(true), 140);
        });
    },

    updateOptions(nextOptions) {
      if (disposed) return;
      currentOptions = nextOptions;
      if (isBrewing) finishBrewInstant();
      mountDrinkModel(currentDrink, currentOptions, currentDark, currentQuality);
      const fit = computeCameraFraming(currentMode, selectedKey);
      camTarget.dist = fit.dist;
      camTarget.lookY = fit.lookY;
      camTarget.lookX = fit.lookX;
      if (prefersReduced) {
        camState.dist = fit.dist;
        camState.lookY = fit.lookY;
        camState.lookX = fit.lookX;
        renderOnce();
      } else {
        window.setTimeout(() => pushProjectedLabels(true), 80);
      }
    },

    setMode(mode, layerKey = null) {
      if (isBrewing && mode !== 'COMPLETE') finishBrewInstant();
      transitionToMode(mode, layerKey);
    },

    setSelectedLayer(layerKey) {
      selectedKey = layerKey;
      applyLayerHighlight();
      if (layerKey && currentMode === 'EXPLODED') {
        const fit = computeCameraFraming('INSPECT', layerKey);
        if (prefersReduced) {
          camTarget.dist = fit.dist;
          camTarget.lookY = fit.lookY;
          camState.dist = fit.dist;
          camState.lookY = fit.lookY;
          renderOnce();
        } else {
          gsap.to(camTarget, { dist: fit.dist, lookY: fit.lookY, duration: 0.6, ease: 'power2.out' });
        }
      } else if (prefersReduced) {
        renderOnce();
      }
    },

    setTheme(darkFlag) {
      currentDark = darkFlag;
      if (drinkModel?.glassMat && !drinkModel.hot) {
        drinkModel.glassMat.color.set(darkFlag ? '#e6dfd5' : '#f4f7f8');
      }
      if (drinkModel?.steamMat) {
        drinkModel.steamMat.uniforms.uColor.value.set(darkFlag ? '#f5ebdd' : '#e0cfb7');
        drinkModel.steamMat.uniforms.uOpacity.value = darkFlag ? 0.36 : 0.28;
      }
      if (prefersReduced) renderOnce();
    },

    setQuality(pref) {
      const next = resolveQualityPreset(pref);
      if (next === currentQuality) return;
      if (isBrewing) finishBrewInstant();
      currentQuality = next;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, currentQuality.pixelRatioCap));
      mountDrinkModel(currentDrink, currentOptions, currentDark, currentQuality);
      if (prefersReduced) renderOnce();
    },

    zoomBy(delta) {
      zoomFactor = THREE.MathUtils.clamp(zoomFactor + delta, 0.78, 1.32);
      const fit = computeCameraFraming(currentMode, selectedKey);
      camTarget.dist = fit.dist;
      if (prefersReduced) {
        camState.dist = fit.dist;
        renderOnce();
      }
    },

    resetView() {
      zoomFactor = 1.0;
      const fit = computeCameraFraming(currentMode === 'INSPECT' ? 'EXPLODED' : currentMode, null);
      if (prefersReduced) {
        rotationTarget.y = -0.24;
        rotationTarget.x = 0.11;
        camTarget.dist = fit.dist;
        camTarget.lookY = fit.lookY;
        camTarget.lookX = fit.lookX;
        renderOnce();
        return;
      }
      gsap.to(rotationTarget, { y: -0.24, x: 0.11, duration: 0.65, ease: 'power3.out' });
      gsap.to(camTarget, { dist: fit.dist, lookY: fit.lookY, lookX: fit.lookX, duration: 0.65, ease: 'power3.out' });
    },

    playBrew,
    skipBrew: finishBrewInstant,
    getLayerMeta() {
      if (!drinkModel) return currentDrink.layers;
      return drinkModel.layerEntries
        .filter((l) => !l.isEmptyIce)
        .map((l) => ({
          key: l.key,
          label: l.label,
          color: l.color,
          note: l.note,
          originNote: l.originNote,
        }))
        .reverse();
    },
    isReducedMotion: prefersReduced,

    dispose() {
      disposed = true;
      frames.dispose();
      brewTl?.kill();
      switchTl?.kill();
      ro?.disconnect();
      container.removeEventListener('pointerdown', onDown);
      container.removeEventListener('pointermove', onMove);
      container.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      gsap.killTweensOf(camTarget);
      gsap.killTweensOf(rotationTarget);
      if (drinkModel) {
        drinkModel.dispose();
        drinkModel = null;
      }
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
      floor.geometry.dispose();
      floor.material.map.dispose();
      floor.material.dispose();
      environment.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
