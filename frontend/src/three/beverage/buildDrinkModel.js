import { createIcedBlend, icedSurfaceMap, orangeSliceMap } from './cafeSurfaces';
import { makeCup, makeFoam, whippedCream } from './mochaCup';
import * as THREE from 'three';
import { createSteamShaderMaterial } from '../../components/three/textures';
import { ICE_COUNTS, MILK_APPEARANCE } from './drinkConfigs';

function createRoundedCubeGeometry(size = 0.24) {
  const geo = new THREE.BoxGeometry(size, size, size, 4, 4, 4);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const r = size * 0.5;
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    const len = v.length();
    if (len > 0) {
      const rounded = v.clone().normalize().multiplyScalar(r * 0.94);
      v.lerp(rounded, 0.58);
      // Slight organic asymmetry so ice cubes don't look machined
      v.y *= 0.94 + ((i * 13) % 7) * 0.015;
      pos.setXYZ(i, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function createLiquidStreakTexture(baseHex, highlightHex) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 16; i += 1) {
    ctx.fillStyle = highlightHex;
    ctx.globalAlpha = 0.28 + (i % 3) * 0.14;
    ctx.fillRect((i * 19) % 60, (i * 31) % 220, 4 + (i % 4), 48 + (i % 3) * 20);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildDrizzleMesh(colorHex, radius = 0.62, yOffset = 0.02) {
  const pts = [];
  for (let i = 0; i <= 24; i += 1) {
    const t = i / 24;
    const angle = t * Math.PI * 4.4;
    const r = radius * (0.14 + 0.72 * Math.sin(t * Math.PI * 0.92));
    pts.push(new THREE.Vector3(Math.cos(angle) * r, yOffset + Math.sin(t * Math.PI * 2) * 0.006, Math.sin(angle) * r));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, 56, 0.022, 8, false);
  const mat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.18,
    metalness: 0.02,
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
  });
  return { mesh: new THREE.Mesh(geo, mat), geo, mat };
}

/**
 * Builds an entire modular, customizable 3D drink assembly (glass, layers, toppings,
 * cold-only condensation droplets, hot-only GLSL steam, tapered pouring stream + ripple ring).
 */
export function buildDrinkModel({ drink, options = {}, isDark = false, quality }) {
  const disposables = { geos: [], mats: [], texs: [] };
  const segs = quality?.latheSegments || 48;
  const drinkGroup = new THREE.Group();
  const glassGroup = new THREE.Group();
  drinkGroup.add(glassGroup);

  const isLarge = options?.size === 'LARGE';
  const glassHeightScale = isLarge ? 1.14 : 1.0;
  const glassRadiusScale = isLarge ? 1.05 : 1.0;

  const hot = drink.key === 'mocha';
  const glassTopY = (hot ? 1.18 : 2.12) * glassHeightScale;
  let glassMat, baseMat, rimMat;
  if (hot) {
    ({ glassMat, baseMat, rimMat } = makeCup(glassGroup, {
      height: glassTopY, radius: glassRadiusScale, segments: segs, disposables,
    }));
  } else {
    const glassPts = [
      new THREE.Vector2(0.0, -0.12),
      new THREE.Vector2(0.62 * glassRadiusScale, -0.12),
      new THREE.Vector2(0.68 * glassRadiusScale, -0.02),
      new THREE.Vector2(0.76 * glassRadiusScale, glassTopY),
      new THREE.Vector2(0.72 * glassRadiusScale, glassTopY + 0.03),
      new THREE.Vector2(0.70 * glassRadiusScale, glassTopY - 0.02),
      new THREE.Vector2(0.63 * glassRadiusScale, 0.08),
      new THREE.Vector2(0.0, 0.08),
    ];
    const glassGeo = new THREE.LatheGeometry(glassPts, segs);
    glassMat = new THREE.MeshPhysicalMaterial({
      color: isDark ? '#e6dfd5' : '#f4f7f8',
      transparent: true,
      opacity: 0.085,
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    // Keep the center clear and concentrate reflected window light on grazing edges.
    glassMat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        float edge = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.4);
        float strip = smoothstep(0.955, 0.995, dot(normal.xz, vec2(-0.69, 0.724)));
        diffuseColor.a *= 0.22 + 4.4 * edge + 1.6 * strip;
        #include <opaque_fragment>
      `);
    };
    const glassShell = new THREE.Mesh(glassGeo, glassMat);
    glassShell.renderOrder = 22;
    glassGroup.add(glassShell);

    const baseGeo = new THREE.CylinderGeometry(0.64 * glassRadiusScale, 0.61 * glassRadiusScale, 0.18, segs);
    baseMat = new THREE.MeshPhysicalMaterial({
      color: '#dce2e4',
      transparent: true,
      opacity: 0.17,
      roughness: 0.12,
      clearcoat: 0.9,
      depthWrite: false,
    });
    const baseDisc = new THREE.Mesh(baseGeo, baseMat);
    baseDisc.position.y = -0.02;
    baseDisc.renderOrder = 19;
    glassGroup.add(baseDisc);

    const rimGeo = new THREE.TorusGeometry(0.735 * glassRadiusScale, 0.015, 12, segs);
    rimMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.38,
      roughness: 0.12,
      metalness: 0.2,
    });
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    rimMesh.rotation.x = Math.PI / 2;
    rimMesh.position.y = glassTopY + 0.01;
    rimMesh.renderOrder = 24;
    glassGroup.add(rimMesh);

    disposables.geos.push(glassGeo, baseGeo, rimGeo);
    disposables.mats.push(glassMat, baseMat, rimMat);
  }

  // Cold-drink-ONLY instanced condensation droplets on outer glass wall
  let condensationMesh = null;
  const dropletCount = drink.supportsCondensation ? (quality?.condensationCount || 0) : 0;
  if (dropletCount > 0) {
    const dropGeo = new THREE.SphereGeometry(0.012, 6, 6);
    dropGeo.scale(0.95, 1.35, 0.52);
    const dropMat = new THREE.MeshPhysicalMaterial({
      color: '#eaf4f8',
      transparent: true,
      opacity: 0.29,
      roughness: 0.05,
      metalness: 0.1,
      clearcoat: 1.0,
      depthWrite: false,
    });
    condensationMesh = new THREE.InstancedMesh(dropGeo, dropMat, dropletCount);
    condensationMesh.renderOrder = 25;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < dropletCount; i += 1) {
      const ang = (i * 2.39996) % (Math.PI * 2);
      const t = 0.12 + ((i * 37) % 100) / 130;
      const y = t * (glassTopY - 0.16);
      const r = (0.685 + t * 0.078) * glassRadiusScale;
      dummy.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
      dummy.lookAt(0, y, 0);
      const s = 0.3 + ((i * 17) % 10) * 0.117;
      dummy.scale.set(s, s * (1 + (i % 3) * 0.28), s);
      dummy.updateMatrix();
      condensationMesh.setMatrixAt(i, dummy.matrix);
    }
    condensationMesh.instanceMatrix.needsUpdate = true;
    glassGroup.add(condensationMesh);
    disposables.geos.push(dropGeo);
    disposables.mats.push(dropMat);
  }

  // Customization options state
  const extras = Array.isArray(options?.extras) ? options.extras : [];
  const hasExtraShot = extras.includes('EXTRA_SHOT');
  const hasVanilla = extras.includes('VANILLA_SYRUP');
  const hasCaramel = extras.includes('CARAMEL_SYRUP');
  const hasChocDrizzle = extras.includes('CHOCOLATE_DRIZZLE');
  const hasWhipped = extras.includes('WHIPPED_CREAM');
  const hasSeaSaltCream = extras.includes('SEA_SALT_CREAM');
  const milkSpec = MILK_APPEARANCE[options?.milk] || MILK_APPEARANCE[drink.defaultOptions?.milk] || MILK_APPEARANCE.WHOLE;

  // Build effective layers list dynamically based on real customization
  const baseLayersBottomUp = [...drink.layers].reverse();
  const effectiveLayers = baseLayersBottomUp.map((l) => {
    let h = l.h * (isLarge ? 1.09 : 1.0);
    let color = l.color;
    let opacity = l.kind === 'tonic' ? 0.66 : 1.0;
    let roughness = l.kind === 'tonic' ? 0.12 : 0.22;

    if (l.kind === 'milk') {
      color = milkSpec.color;
      opacity = milkSpec.opacity;
      roughness = milkSpec.roughness;
    }
    if (l.kind === 'espresso' && hasExtraShot) {
      h += 0.22;
      color = '#3b2112';
    }
    if (l.kind === 'cream' && (hasWhipped || hasSeaSaltCream)) {
      h += 0.08;
    }
    return { ...l, h, color, opacity, roughness };
  });

  // Add caramel syrup ribbon layer if selected (visible real change!)
  if (hasCaramel) {
    effectiveLayers.splice(1, 0, {
      key: 'caramel-syrup',
      label: 'Caramel Syrup',
      color: '#b8762c',
      note: 'Warm toasted amber caramel ribbon.',
      originNote: 'House-simmered muscovado caramel',
      kind: 'syrup',
      h: 0.14,
      opacity: 0.94,
      roughness: 0.14,
    });
  }

  // Add vanilla syrup glint layer only subtly when selected
  if (hasVanilla) {
    effectiveLayers.splice(1, 0, {
      key: 'vanilla-syrup',
      label: 'Vanilla Syrup',
      color: '#e6c88a',
      note: 'House-steeped Madagascar vanilla infusion.',
      originNote: 'Added subtly beneath the body layer',
      kind: 'syrup',
      h: 0.09,
      opacity: 0.88,
      roughness: 0.16,
    });
  }

  // If user adds Extra Shot to Cold Brew or Matcha, inject visible espresso float
  if (hasExtraShot && drink.brewSequence !== 'espresso') {
    const insertIdx = effectiveLayers.findIndex((l) => l.kind === 'ice');
    const shotLayer = {
      key: 'extra-espresso-shot',
      label: 'Extra Espresso Shot',
      color: '#3f2213',
      note: 'Single shot floated fresh for deeper roast punch.',
      originNote: 'Kova House Blend · 9-bar extraction',
      kind: 'espresso',
      h: 0.22,
      opacity: 1.0,
      roughness: 0.2,
    };
    if (insertIdx >= 0) effectiveLayers.splice(insertIdx + 1, 0, shotLayer);
    else effectiveLayers.push(shotLayer);
  }

  // If user adds Whipped Cream or Sea Salt Cream to a drink that doesn't already have a cream top
  const alreadyHasCream = effectiveLayers.some((l) => l.kind === 'cream');
  if (!alreadyHasCream && (hasWhipped || hasSeaSaltCream)) {
    effectiveLayers.push({
      key: hasWhipped ? 'whipped-cream-top' : 'sea-salt-cream-top',
      label: hasWhipped ? 'Whipped Cream' : 'Sea Salt Cream',
      color: '#f7eee0',
      note: hasWhipped ? 'Airy freshly piped cream dome.' : 'Lightly salted vanilla cream cloud.',
      originNote: 'Custom topping added fresh to order',
      kind: 'cream',
      h: 0.34,
      opacity: 1.0,
      roughness: 0.6,
    });
  }

  const roundedIceGeo = drink.supportsIce ? createRoundedCubeGeometry(0.40 * glassRadiusScale) : null;
  if (roundedIceGeo) disposables.geos.push(roundedIceGeo);

  // Keep the surface at the lip even with syrup, a second shot or a size change.
  const liquids = effectiveLayers.filter(l => !['ice', 'zest', 'cream'].includes(l.kind));
  const fill = hot ? effectiveLayers : liquids;
  const total = fill.reduce((sum, layer) => sum + layer.h, 0);
  const fillHeight = glassTopY - (hot ? 0.159 : (hasWhipped || hasSeaSaltCream ? 0.29 : 0.23));
  for (const layer of fill) layer.h *= fillHeight / total;
  const blend = hot ? null : createIcedBlend(liquids, fillHeight, segs <= 24);
  if (blend) disposables.texs.push(blend);
  const surfaceY = 0.09 + fillHeight;
  const lastLiquid = liquids[liquids.length - 1];

  const iceLevelKey = options?.iceLevel || drink.defaultOptions?.iceLevel || 'REGULAR_ICE';
  const targetIceCount = drink.supportsIce ? (ICE_COUNTS[iceLevelKey] ?? 4) : 0;

  const layerEntries = [];
  const floatingIce = [];
  let yCursor = 0.09;
  const totalCount = effectiveLayers.length;

  effectiveLayers.forEach((layer, idx) => {
    const group = new THREE.Group();
    const baseR = (hot ? 0.72 + 0.18 * idx / totalCount : 0.646 + 0.073 * yCursor / glassTopY) * glassRadiusScale;
    const topR = baseR + (hot ? 0.016 : 0.073 * layer.h / glassTopY) * glassRadiusScale;
    const pickMeshes = [];
    const mats = [];

    if (layer.kind === 'cream') {
      const radius = (hot ? 0.932 : 0.69) * glassRadiusScale;
      const foamHeight = hot ? layer.h : 0.1;
      if (hot) {
        const foam = makeFoam(group, {
          radius, height: foamHeight, segments: segs, milk: milkSpec.color, strong: hasExtraShot,
          vanilla: hasVanilla, salted: hasSeaSaltCream, disposables,
        });
        mats.push(foam.material);
        pickMeshes.push(foam);
      } else {
        const capGeo = new THREE.CylinderGeometry(radius, radius, foamHeight, segs);
        const capMat = new THREE.MeshStandardMaterial({ color: layer.color, roughness: 0.65 });
        const cap = new THREE.Mesh(capGeo, capMat);
        cap.position.y = foamHeight / 2;
        group.add(cap);
        mats.push(capMat);
        pickMeshes.push(cap);
        disposables.geos.push(capGeo);
        disposables.mats.push(capMat);
      }
      if (hasWhipped || !hot) {
        const geo = whippedCream(radius * 0.9, segs);
        const mat = new THREE.MeshStandardMaterial({ color: '#fff2df', roughness: 0.78, vertexColors: true });
        const cream = new THREE.Mesh(geo, mat);
        cream.position.y = foamHeight;
        group.add(cream);
        mats.push(mat);
        pickMeshes.push(cream);
        disposables.geos.push(geo);
        disposables.mats.push(mat);
      }
      for (const [active, color, angle] of [[hasChocDrizzle, '#261108', 0], [hasCaramel, '#b8742a', 1.1]]) {
        if (!active) continue;
        const dr = buildDrizzleMesh(color, radius, foamHeight + 0.013);
        dr.mesh.rotation.y = angle;
        group.add(dr.mesh);
        mats.push(dr.mat);
        disposables.geos.push(dr.geo);
        disposables.mats.push(dr.mat);
      }
    } else if (layer.kind === 'ice') {
      if (targetIceCount > 0) {
        const iceMat = new THREE.MeshPhysicalMaterial({
          color: '#dcebf0',
          transparent: true,
          opacity: 0.3,
          roughness: 0.12,
          metalness: 0.04,
          clearcoat: 0.92,
          clearcoatRoughness: 0.06,
        });
        mats.push(iceMat);
        disposables.mats.push(iceMat);
        // Collision-aware positions strictly inside inner glass radius
        const coords = [
          [-0.32, 0.07, -0.18, 0.3],
          [0.22, 0.08, 0.22, -0.4],
          [-0.23, 0.1, 0.24, 0.55],
          [0.13, 0.08, -0.26, -0.28],
          [0.38, 0.13, -0.045, 0.42],
          [-0.07, 0.22, -0.02, -0.52],
        ];
        coords.slice(0, targetIceCount).forEach(([x, y, z, rot], ci) => {
          const c = new THREE.Mesh(roundedIceGeo, iceMat);
          c.position.set(x * glassRadiusScale, y, z * glassRadiusScale);
          c.rotation.set(rot, rot * 1.4, rot * 0.6);
          c.renderOrder = 12;
          group.add(c);
          pickMeshes.push(c);
          floatingIce.push({ mesh: c, baseY: y, phase: ci * 1.3 });
        });
      }
    } else if (layer.kind === 'zest') {
      const slice = orangeSliceMap();
      disposables.texs.push(slice);
      const zestGeo = new THREE.CylinderGeometry(0.39, 0.39, 0.082, segs * 2);
      const zestMat = new THREE.MeshPhysicalMaterial({
        map: slice,
        roughness: 0.48,
        clearcoat: 0.28,
      });
      const mesh = new THREE.Mesh(zestGeo, zestMat);
      mesh.rotation.set(1.27, -0.27, -0.37);
      mesh.position.set(0.29, 0.02, -0.32);
      group.add(mesh);
      pickMeshes.push(mesh);
      mats.push(zestMat);
      disposables.geos.push(zestGeo);
      disposables.mats.push(zestMat);
    } else {
      const cylGeo = new THREE.CylinderGeometry(topR, baseR, layer.h, segs);
      const mat = new THREE.MeshPhysicalMaterial({
        color: layer.kind === 'tonic' ? '#903400' : layer.color,
        roughness: layer.roughness,
        metalness: 0.01,
        transparent: hot && layer.opacity < 0.999,
        opacity: hot ? layer.opacity : 1,
        clearcoat: 0.18,
        clearcoatRoughness: 0.16,
      });
      let materials = mat;
      if (blend) {
        const side = new THREE.MeshStandardMaterial({ map: blend, roughness: 0.43 });
        const uv = cylGeo.attributes.uv;
        for (let i = 0; i < (segs + 1) * 2; i++) {
          uv.setY(i, (yCursor - 0.09 + uv.getY(i) * layer.h) / fillHeight);
        }
        mats.push(side);
        disposables.mats.push(side);
        materials = [side, mat, mat];
      }
      const mesh = new THREE.Mesh(cylGeo, materials);
      mesh.position.y = layer.h / 2;
      mesh.renderOrder = 4 + idx;
      group.add(mesh);
      pickMeshes.push(mesh);
      mats.push(mat);
      disposables.geos.push(cylGeo);
      disposables.mats.push(mat);

      // Soft meniscus around the surface of each pour.
      const capPivot = new THREE.Group();
      capPivot.position.y = layer.h - 0.004;
      const capGeo = new THREE.TorusGeometry(topR - 0.02, 0.012, 10, segs);
      const capMat = new THREE.MeshStandardMaterial({
        color: layer.kind === 'tonic' ? '#ffffff' : '#dfd2c0',
        transparent: true,
        opacity: layer.kind === 'tonic' ? 0.24 : 0.15,
        roughness: 0.16,
      });
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.rotation.x = Math.PI / 2;
      capPivot.add(cap);
      capPivot.visible = hot || layer === lastLiquid;
      group.add(capPivot);
      disposables.geos.push(capGeo);
      disposables.mats.push(capMat);

      if (!hot && layer === lastLiquid) {
        const bubbles = icedSurfaceMap(quality?.bubbleCount || 10);
        mat.map = bubbles;
        mat.roughness = 0.53;
        mat.clearcoat = 0.04;
        disposables.texs.push(bubbles);
      }
    }

    // Add chocolate drizzle over top liquid if no cream dome is present
    if (!alreadyHasCream && !hasWhipped && !hasSeaSaltCream && hasChocDrizzle && layer === lastLiquid) {
      const dr = buildDrizzleMesh('#261108', 0.48 * glassRadiusScale, Math.max(0.12, layer.h));
      group.add(dr.mesh);
      mats.push(dr.mat);
      disposables.geos.push(dr.geo);
      disposables.mats.push(dr.mat);
    }

    const isEmptyIce = layer.kind === 'ice' && targetIceCount === 0;
    const assembledY = layer.kind === 'ice' ? surfaceY - 0.15 : layer.kind === 'zest' ? surfaceY : yCursor;
    group.userData.layerKey = layer.key;
    group.visible = !isEmptyIce;
    drinkGroup.add(group);

    pickMeshes.forEach((pm) => {
      pm.userData.layerKey = layer.key;
    });

    const baseOpacityByMat = mats.map((m) => m.opacity);

    layerEntries.push({
      key: layer.key,
      label: layer.label,
      note: layer.note,
      originNote: layer.originNote || '',
      color: layer.color,
      kind: layer.kind,
      h: layer.h,
      group,
      mats,
      baseOpacityByMat,
      assembledY,
      explodedY: -0.28 + idx * (isLarge ? 0.94 : 0.88),
      centerOffsetY: Math.max(0.16, layer.h / 2),
      isEmptyIce,
    });

    if (fill.includes(layer)) yCursor += layer.h;
  });

  // Top surface height for steam & pouring stream alignment
  const topSurfaceY = Math.max(yCursor, 0.8);

  // Hot-drink-ONLY GLSL steam shader rising strictly from live top surface Y
  let steamMesh = null;
  let steamMat = null;
  if (drink.supportsSteam && quality?.steamEnabled !== false) {
    steamMat = createSteamShaderMaterial(isDark ? '#f5ebdd' : '#e0cfb7');
    steamMat.uniforms.uOpacity.value = isDark ? 0.36 : 0.28;
    const steamGeo = new THREE.PlaneGeometry(1.18 * glassRadiusScale, 1.55, 10, 14);
    steamMesh = new THREE.Mesh(steamGeo, steamMat);
    steamMesh.position.y = topSurfaceY + 0.56;
    steamMesh.renderOrder = 26;
    drinkGroup.add(steamMesh);
    disposables.geos.push(steamGeo);
    disposables.mats.push(steamMat);
  }

  // Tapered animated pouring stream mesh + impact ripple ring (neutral white streak texture so streamMat.color tints accurately for milk, matcha, espresso & berry!)
  const streamTex = createLiquidStreakTexture('#e6e6e6', '#ffffff');
  const streamGeo = new THREE.CylinderGeometry(0.055, 0.028, 1.9, 16, 8, true);
  const streamMat = new THREE.MeshPhysicalMaterial({
    map: streamTex,
    color: '#ffffff',
    roughness: 0.14,
    metalness: 0.05,
    clearcoat: 0.9,
    transparent: true,
    opacity: 0.94,
    side: THREE.DoubleSide,
  });
  const streamMesh = new THREE.Mesh(streamGeo, streamMat);
  streamMesh.visible = false;
  streamMesh.renderOrder = 23;
  drinkGroup.add(streamMesh);

  const rippleGeo = new THREE.RingGeometry(0.06, 0.28, 32);
  const rippleMat = new THREE.MeshBasicMaterial({
    color: '#efe0ca',
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rippleMesh = new THREE.Mesh(rippleGeo, rippleMat);
  rippleMesh.rotation.x = -Math.PI / 2;
  rippleMesh.visible = false;
  rippleMesh.renderOrder = 23;
  drinkGroup.add(rippleMesh);

  disposables.texs.push(streamTex);
  disposables.geos.push(streamGeo, rippleGeo);
  disposables.mats.push(streamMat, rippleMat);

  return {
    drinkGroup,
    glassGroup,
    glassMat,
    baseMat,
    rimMat,
    condensationMesh,
    steamMesh,
    steamMat,
    streamMesh,
    streamMat,
    streamTex,
    rippleMesh,
    rippleMat,
    layerEntries,
    floatingIce,
    topSurfaceY,
    glassTopY,
    hot,
    restingOpacity: hot ? [1, 1, 1] : [0.085, 0.17, 0.38],
    dispose() {
      drinkGroup.traverse((node) => { if (node.isInstancedMesh) node.dispose(); });
      disposables.geos.forEach((g) => g.dispose());
      disposables.mats.forEach((m) => m.dispose());
      disposables.texs.forEach((tx) => tx.dispose());
    },
  };
}
