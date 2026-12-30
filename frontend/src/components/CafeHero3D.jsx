import { visibleFrames } from '../three/visibleFrames';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { useTheme } from '../context/ThemeContext';
import CafeImage from './CafeImage';
import {
  createLatteArtTexture,
  createCeramicBumpTexture,
  createBeanTextures,
  createSteamShaderMaterial,
  createContactShadowTexture,
} from './three/textures';

function createSculptedBeanGeometry() {
  const geo = new THREE.SphereGeometry(0.115, 22, 16);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    // Elongate along Z and flatten Y slightly like a real Arabica bean
    x *= 0.84;
    z *= 1.32;
    if (y < 0) {
      // Flatter belly with natural S-curve longitudinal cleft groove
      y *= 0.42;
      const curve = Math.sin(z * 14) * 0.012;
      const distFromSeam = Math.abs(x - curve);
      const groove = Math.exp(-Math.pow(distFromSeam / 0.022, 2)) * 0.036;
      y += groove;
    } else {
      y *= 0.68;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

export default function CafeHero3D() {
  const mountRef = useRef(null);
  const { isDark } = useTheme();
  const [webglFailed, setWebglFailed] = useState(false);

  const themeRef = useRef(isDark);
  themeRef.current = isDark;
  const refs = useRef(null);

  useEffect(() => {
    const r = refs.current;
    if (!r) return;
    r.frames?.request();
    if (isDark) {
      r.cupMat.color.set('#271e18');
      r.cupMat.roughness = 0.28;
      r.saucerMat.color.set('#1e1712');
      r.rimMat.color.set('#dfb98a');
      r.steamMat.uniforms.uColor.value.set('#f5ebdd');
      r.steamMat.uniforms.uOpacity.value = 0.34;
      r.keyLight.color.set('#ffe4be');
      r.keyLight.intensity = 2.6;
      r.fillLight.color.set('#a88766');
      r.fillLight.intensity = 1.1;
      r.rimLight.color.set('#f5ebdd');
      r.rimLight.intensity = 1.0;
      r.shadowMat.opacity = 0.62;
    } else {
      r.cupMat.color.set('#f9f4ec');
      r.cupMat.roughness = 0.34;
      r.saucerMat.color.set('#efe6d9');
      r.rimMat.color.set('#b88b59');
      r.steamMat.uniforms.uColor.value.set('#9c7a58');
      r.steamMat.uniforms.uOpacity.value = 0.22;
      r.keyLight.color.set('#fff8ee');
      r.keyLight.intensity = 2.2;
      r.fillLight.color.set('#e6dfd5');
      r.fillLight.intensity = 1.0;
      r.rimLight.color.set('#fff1db');
      r.rimLight.intensity = 0.85;
      r.shadowMat.opacity = 0.38;
    }
  }, [isDark]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const isNarrow = typeof window !== 'undefined' && window.innerWidth <= 640;
    const isLowPerf =
      typeof navigator !== 'undefined' &&
      (navigator.hardwareConcurrency ? navigator.hardwareConcurrency <= 2 : false);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isLowPerf,
        alpha: true,
        powerPreference: 'default',
      });
    } catch {
      setWebglFailed(true);
      return undefined;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isLowPerf ? 1 : isNarrow ? 1.5 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Subtle PBR studio reflections via RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const fovDeg = 32;
    const camera = new THREE.PerspectiveCamera(fovDeg, 1, 0.1, 50);

    // Warm studio lighting rig: soft key + gentle fill + rim light
    const keyLight = new THREE.DirectionalLight(
      themeRef.current ? 0xffe4be : 0xfff8ee,
      themeRef.current ? 2.6 : 2.2
    );
    keyLight.position.set(4.2, 6.4, 4.4);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(
      themeRef.current ? 0xa88766 : 0xe6dfd5,
      themeRef.current ? 1.1 : 1.0
    );
    fillLight.position.set(-4.8, 2.2, 2.6);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(
      themeRef.current ? 0xf5ebdd : 0xfff1db,
      themeRef.current ? 1.0 : 0.85
    );
    rimLight.position.set(-2.5, 4.2, -5.0);
    scene.add(rimLight);

    const heroGroup = new THREE.Group();
    scene.add(heroGroup);

    const cupGroup = new THREE.Group();
    heroGroup.add(cupGroup);

    // Procedural PBR textures
    const ceramicBump = createCeramicBumpTexture();
    const latteTex = createLatteArtTexture('latte');
    const beanMap = createBeanTextures();
    const shadowTex = createContactShadowTexture();

    // Grounded soft contact shadow below saucer
    const shadowGeo = new THREE.PlaneGeometry(4.0, 4.0);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: themeRef.current ? 0.62 : 0.38,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = -0.1;
    cupGroup.add(shadowMesh);

    // Sculpted ceramic stoneware cup with thicker rolled rim
    const cupPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.76, 0.0),
      new THREE.Vector2(0.86, 0.14),
      new THREE.Vector2(1.06, 0.78),
      new THREE.Vector2(1.16, 1.34),
      new THREE.Vector2(1.16, 1.44),
      new THREE.Vector2(1.10, 1.46),
      new THREE.Vector2(1.04, 1.42),
      new THREE.Vector2(0.95, 0.78),
      new THREE.Vector2(0.76, 0.18),
      new THREE.Vector2(0.0, 0.18),
    ];
    const cupGeo = new THREE.LatheGeometry(cupPts, isLowPerf ? 36 : 64);
    const cupMat = new THREE.MeshPhysicalMaterial({
      color: themeRef.current ? '#271e18' : '#f9f4ec',
      roughness: themeRef.current ? 0.28 : 0.34,
      metalness: 0.02,
      clearcoat: 0.42,
      clearcoatRoughness: 0.32,
      bumpMap: ceramicBump,
      bumpScale: 0.008,
    });
    cupGroup.add(new THREE.Mesh(cupGeo, cupMat));

    // Refined brushed caramel-gold lip & saucer trim
    const rimGeo = new THREE.TorusGeometry(1.10, 0.02, 14, 72);
    const rimMat = new THREE.MeshStandardMaterial({
      color: themeRef.current ? '#dfb98a' : '#b88b59',
      metalness: 0.88,
      roughness: 0.28,
    });
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    rimMesh.rotation.x = Math.PI / 2;
    rimMesh.position.y = 1.44;
    cupGroup.add(rimMesh);

    // Ergonomic sculpted handle
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.07, 1.18, 0),
      new THREE.Vector3(1.54, 1.12, 0),
      new THREE.Vector3(1.56, 0.62, 0),
      new THREE.Vector3(0.96, 0.42, 0),
    ]);
    const handleGeo = new THREE.TubeGeometry(handleCurve, 32, 0.088, 16, false);
    cupGroup.add(new THREE.Mesh(handleGeo, cupMat));

    // Proportionate ceramic saucer
    const saucerPts = [
      new THREE.Vector2(0.0, -0.06),
      new THREE.Vector2(0.98, -0.06),
      new THREE.Vector2(1.58, 0.05),
      new THREE.Vector2(1.72, 0.13),
      new THREE.Vector2(1.68, 0.17),
      new THREE.Vector2(1.52, 0.1),
      new THREE.Vector2(0.92, 0.01),
      new THREE.Vector2(0.0, 0.01),
    ];
    const saucerGeo = new THREE.LatheGeometry(saucerPts, isLowPerf ? 36 : 64);
    const saucerMat = new THREE.MeshPhysicalMaterial({
      color: themeRef.current ? '#1e1712' : '#efe6d9',
      roughness: 0.34,
      metalness: 0.02,
      clearcoat: 0.36,
      clearcoatRoughness: 0.36,
      bumpMap: ceramicBump,
      bumpScale: 0.007,
    });
    const saucerMesh = new THREE.Mesh(saucerGeo, saucerMat);
    saucerMesh.position.y = -0.02;
    cupGroup.add(saucerMesh);

    const saucerRimGeo = new THREE.TorusGeometry(1.69, 0.015, 12, 72);
    const saucerRim = new THREE.Mesh(saucerRimGeo, rimMat);
    saucerRim.rotation.x = Math.PI / 2;
    saucerRim.position.y = 0.14;
    cupGroup.add(saucerRim);

    // Rich glossy latte-art crema surface
    const coffeeGeo = new THREE.CircleGeometry(1.045, 64);
    const coffeeMat = new THREE.MeshPhysicalMaterial({
      map: latteTex,
      roughness: 0.18,
      metalness: 0.01,
      clearcoat: 0.62,
      clearcoatRoughness: 0.22,
    });
    const coffeeMesh = new THREE.Mesh(coffeeGeo, coffeeMat);
    coffeeMesh.rotation.x = -Math.PI / 2;
    coffeeMesh.position.y = 1.35;
    cupGroup.add(coffeeMesh);

    // Sculpted roasted coffee beans — restrained count & tighter orbit inside frame
    const beanGeo = createSculptedBeanGeometry();
    const beanMat = new THREE.MeshStandardMaterial({
      map: beanMap,
      roughness: 0.42,
      metalness: 0.05,
    });
    const beanSpecs = (isLowPerf || isNarrow)
      ? [
          { angle: 0.5, radius: 1.72, yBase: 0.42, scale: 0.96, speed: 0.14, phase: 0.3 },
          { angle: 2.55, radius: 1.8, yBase: 0.86, scale: 0.9, speed: 0.12, phase: 1.9 },
          { angle: 4.5, radius: 1.66, yBase: 0.28, scale: 1.04, speed: 0.13, phase: 3.4 },
        ]
      : [
          { angle: 0.35, radius: 1.74, yBase: 0.34, scale: 1.0, speed: 0.12, phase: 0.2 },
          { angle: 1.55, radius: 1.86, yBase: 0.98, scale: 0.88, speed: 0.1, phase: 1.4 },
          { angle: 2.75, radius: 1.78, yBase: 0.52, scale: 1.06, speed: 0.11, phase: 2.6 },
          { angle: 4.05, radius: 1.84, yBase: 0.82, scale: 0.92, speed: 0.095, phase: 3.9 },
          { angle: 5.25, radius: 1.7, yBase: 0.24, scale: 0.95, speed: 0.13, phase: 5.1 },
        ];
    const beans = beanSpecs.map((spec) => {
      const m = new THREE.Mesh(beanGeo, beanMat);
      m.scale.setScalar(spec.scale);
      heroGroup.add(m);
      return { mesh: m, ...spec };
    });

    // Soft organic GLSL steam rising directly out of coffee surface (no rings, no dots!)
    const steamMat = createSteamShaderMaterial(themeRef.current ? '#f5ebdd' : '#9c7a58');
    steamMat.uniforms.uOpacity.value = themeRef.current ? 0.34 : 0.22;
    const steamGeo = new THREE.PlaneGeometry(1.18, 1.7, 12, 20);
    [0, Math.PI / 3, (2 * Math.PI) / 3].forEach((rot) => {
      const p = new THREE.Mesh(steamGeo, steamMat);
      p.position.y = 2.18;
      p.rotation.y = rot;
      cupGroup.add(p);
    });

    refs.current = { cupMat, saucerMat, rimMat, steamMat, keyLight, fillLight, rimLight, shadowMat };

    const updateBeans = (t) => {
      for (const b of beans) {
        const a = b.angle + t * b.speed;
        b.mesh.position.set(
          Math.cos(a) * b.radius,
          b.yBase + Math.sin(t * 0.9 + b.phase) * 0.09,
          Math.sin(a) * b.radius
        );
        b.mesh.rotation.set(
          0.35 + Math.sin(t * 0.55 + b.phase) * 0.35,
          -a + Math.PI / 2,
          0.18 + Math.cos(t * 0.48 + b.phase) * 0.22
        );
      }
    };
    updateBeans(0);

    // Compute canonical bounding box encompassing cup + handle + saucer + full bean orbit + steam clearance
    const bounds = new THREE.Box3(
      new THREE.Vector3(-1.98, -0.14, -1.98),
      new THREE.Vector3(1.98, 2.75, 1.98)
    );
    const boxSize = new THREE.Vector3();
    const boxCenter = new THREE.Vector3();
    bounds.getSize(boxSize);
    bounds.getCenter(boxCenter);

    // Dynamic responsive auto-framing using vertical & horizontal FOV + safe 14% padding
    let lastW = 0;
    let lastH = 0;
    let frames;
    const fitCameraToContainer = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0 || (w === lastW && h === lastH)) return;
      lastW = w;
      lastH = h;

      const aspect = w / h;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';

      const vFov = THREE.MathUtils.degToRad(camera.fov);
      const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
      const marginFactor = 1.2;
      const maxDimX = Math.max(boxSize.x, boxSize.z) * marginFactor;
      const maxDimY = boxSize.y * marginFactor;
      const distV = (maxDimY / 2) / Math.tan(vFov / 2);
      const distH = (maxDimX / 2) / Math.tan(hFov / 2);
      const dist = Math.max(distV, distH) + boxSize.z * 0.22;

      // Slight elevated three-quarter studio angle framing latte art + silhouette + saucer
      const elev = 0.42;
      camera.position.set(
        0,
        boxCenter.y + Math.sin(elev) * dist * 0.85,
        Math.cos(elev) * dist
      );
      // Center the solid cup and saucer below the translucent steam.
      camera.lookAt(0, 0.77, 0);
      frames?.request();
    };

    fitCameraToContainer();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fitCameraToContainer) : null;
    ro?.observe(container);

    // Gentle parallax + pointer drag with smooth return & pointercancel handling
    const baseRx = 0.08;
    const baseRy = -0.32;
    let targetRx = baseRx;
    let targetRy = baseRy;
    let manualSpin = 0;
    let dragging = false;
    let activePointerId = null;
    let lastX = 0;
    let idleReturnTimer = 0;

    const onPointerMove = (e) => {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
      if (prefersReduced && !dragging) return;
      frames.request();
      if (!dragging) {
        targetRy = baseRy + nx * 0.22;
        targetRx = baseRx + ny * 0.09;
      } else if (activePointerId === e.pointerId) {
        manualSpin += (e.clientX - lastX) * 0.011;
        lastX = e.clientX;
      }
    };
    const onPointerDown = (e) => {
      dragging = true;
      activePointerId = e.pointerId;
      lastX = e.clientX;
      clearTimeout(idleReturnTimer);
      try { container.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    };
    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      try { if (activePointerId != null) container.releasePointerCapture(activePointerId); } catch { /* ignore */ }
      activePointerId = null;
      if (e && !prefersReduced) {
        clearTimeout(idleReturnTimer);
        idleReturnTimer = window.setTimeout(() => {
          manualSpin = 0;
        }, 1600);
      }
    };
    const onPointerLeave = () => {
      if (!dragging) {
        targetRx = baseRx;
        targetRy = baseRy;
      }
    };

    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerdown', onPointerDown);
    container.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    frames = visibleFrames(container, (now) => {
      const t = prefersReduced ? 0 : now * 0.001;
      const idleSway = dragging ? 0 : Math.sin(t * 0.42) * 0.2;
      const ease = prefersReduced ? 1 : 0.09;
      heroGroup.rotation.x += (targetRx - heroGroup.rotation.x) * ease;
      heroGroup.rotation.y += (targetRy + manualSpin + idleSway - heroGroup.rotation.y) * ease;
      cupGroup.position.y = Math.sin(t * 0.85) * 0.04;
      steamMat.uniforms.uTime.value = t;
      updateBeans(t);
      renderer.render(scene, camera);
    }, { reduced: prefersReduced, fps: () => dragging && !isLowPerf ? 60 : 30 });
    refs.current.frames = frames;

    return () => {
      frames.dispose();
      clearTimeout(idleReturnTimer);
      ro?.disconnect();
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerdown', onPointerDown);
      container.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
      [cupGeo, rimGeo, handleGeo, saucerGeo, saucerRimGeo, coffeeGeo, beanGeo, steamGeo, shadowGeo].forEach((g) => g.dispose());
      [cupMat, rimMat, saucerMat, coffeeMat, beanMat, steamMat, shadowMat].forEach((m) => m.dispose());
      [ceramicBump, latteTex, beanMap, shadowTex, envTex].forEach((t) => t.dispose());
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
      refs.current = null;
    };
  }, []);

  if (webglFailed) {
    return (
      <div className="hero-photo-frame">
        <CafeImage
          src="/images/flat-white.webp"
          alt="Kova Roasters signature flat white with latte art"
          categoryName="Espresso & Classics"
          eager
        />
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className="hero-3d-canvas"
      aria-label="Interactive 3D stoneware latte cup with latte art, subtle steam, and roasted coffee beans"
      title="Move pointer or drag to inspect"
    />
  );
}
