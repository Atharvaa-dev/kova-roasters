import { visibleFrames } from '../../three/visibleFrames';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createLatteArtTexture, createCeramicBumpTexture, createSteamShaderMaterial } from './textures';

export default function ProductViewer3DModal({ item, onClose }) {
  const mountRef = useRef(null);
  const camRef = useRef(null);
  const frameRef = useRef(null);
  const [zoom, setZoom] = useState(5.2);

  useEffect(() => {
    if (!item) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  useEffect(() => {
    if (camRef.current) camRef.current.position.z = zoom;
    frameRef.current?.request();
  }, [zoom]);

  useEffect(() => {
    if (!item || !mountRef.current) return undefined;
    const container = mountRef.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return undefined;
    }
    const w = container.clientWidth || 540;
    const h = container.clientHeight || 380;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 50);
    camera.position.set(0, 2.0, zoom);
    camera.lookAt(0, 0.4, 0);
    camRef.current = camera;

    const key = new THREE.DirectionalLight(0xfff1dc, 2.6);
    key.position.set(4, 6, 4);
    scene.add(key);

    const group = new THREE.Group();
    scene.add(group);

    const variant = item.slug?.includes('matcha')
      ? 'matcha'
      : item.slug?.includes('mocha') || item.slug?.includes('espresso')
      ? 'mocha'
      : 'latte';

    const bump = createCeramicBumpTexture();
    const latteTex = createLatteArtTexture(variant);
    const cupGeo = new THREE.LatheGeometry([
      new THREE.Vector2(0, 0), new THREE.Vector2(0.75, 0), new THREE.Vector2(1.05, 0.8),
      new THREE.Vector2(1.12, 1.38), new THREE.Vector2(1.02, 1.38), new THREE.Vector2(0.92, 0.78),
      new THREE.Vector2(0.72, 0.18), new THREE.Vector2(0, 0.18),
    ], 56);
    const cupMat = new THREE.MeshPhysicalMaterial({
      color: variant === 'matcha' ? '#e8ede4' : '#241b16',
      roughness: 0.25, clearcoat: 0.65, bumpMap: bump, bumpScale: 0.012,
    });
    group.add(new THREE.Mesh(cupGeo, cupMat));

    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.05, 1.15, 0), new THREE.Vector3(1.55, 1.05, 0),
      new THREE.Vector3(1.56, 0.58, 0), new THREE.Vector3(0.94, 0.42, 0),
    ]);
    const handleGeo = new THREE.TubeGeometry(handleCurve, 28, 0.085, 14, false);
    group.add(new THREE.Mesh(handleGeo, cupMat));

    const rimGeo = new THREE.TorusGeometry(1.08, 0.025, 12, 64);
    const rimMat = new THREE.MeshStandardMaterial({ color: '#c49a6c', metalness: 0.9, roughness: 0.22 });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 1.38;
    group.add(rim);

    const liquidGeo = new THREE.CircleGeometry(1.02, 56);
    const liquidMat = new THREE.MeshPhysicalMaterial({ map: latteTex, roughness: 0.15, clearcoat: 0.72 });
    const liquid = new THREE.Mesh(liquidGeo, liquidMat);
    liquid.rotation.x = -Math.PI / 2;
    liquid.position.y = 1.3;
    group.add(liquid);

    const steamMat = createSteamShaderMaterial('#f5ebdd');
    const steamGeo = new THREE.PlaneGeometry(1.2, 2.0, 10, 18);
    const steam = new THREE.Mesh(steamGeo, steamMat);
    steam.position.y = 2.25;
    group.add(steam);

    group.position.y = -0.35;

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let dragging = false;
    let lx = 0;
    let ly = 0;
    let spinY = 0;
    let tiltX = 0.15;
    const onDown = (e) => { dragging = true; lx = e.clientX; ly = e.clientY; };
    const onMove = (e) => {
      if (!dragging) return;
      spinY += (e.clientX - lx) * 0.012;
      tiltX = Math.max(-0.3, Math.min(0.6, tiltX + (e.clientY - ly) * 0.008));
      lx = e.clientX; ly = e.clientY;
      frameRef.current?.request();
    };
    const onUp = () => { dragging = false; };
    container.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    frameRef.current = visibleFrames(container, (now) => {
      if (!dragging && !reduced) spinY += 0.008;
      group.rotation.y = spinY;
      group.rotation.x = tiltX;
      steamMat.uniforms.uTime.value = reduced ? 1 : now * 0.001;
      renderer.render(scene, camera);
    }, { reduced, fps: () => dragging ? 60 : 30 });

    return () => {
      frameRef.current.dispose();
      frameRef.current = null;
      container.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      [cupGeo, handleGeo, rimGeo, liquidGeo, steamGeo].forEach((g) => g.dispose());
      [cupMat, rimMat, liquidMat, steamMat].forEach((m) => m.dispose());
      [bump, latteTex, envTex].forEach((t) => t.dispose());
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
      camRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item]);

  return (
    <AnimatePresence>
      {item && (
        <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            className="modal-panel"
            role="dialog"
            aria-modal="true"
            aria-label={`3D preview of ${item.name}`}
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            onClick={(e) => e.stopPropagation()}
            style={{ background: '#18120e', color: '#f5ebdd', padding: 24 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <span className="eyebrow plain" style={{ color: '#c49a6c' }}>360° Studio Preview</span>
                <h2 style={{ color: '#f5ebdd', fontSize: '1.65rem' }}>{item.name}</h2>
              </div>
              <button type="button" className="icon-btn" onClick={onClose} aria-label="Close 3D preview">
                <X size={18} />
              </button>
            </div>
            <div ref={mountRef} style={{ width: '100%', height: 360, borderRadius: 14, cursor: 'grab', background: 'radial-gradient(circle, #2a1e16 0%, #120d0a 100%)' }} />
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 14 }}>
              <button type="button" className="btn btn-soft btn-sm" onClick={() => setZoom((z) => Math.max(3.6, z - 0.6))}>
                <ZoomIn size={14} /> Zoom In
              </button>
              <button type="button" className="btn btn-soft btn-sm" onClick={() => setZoom((z) => Math.min(7.5, z + 0.6))}>
                <ZoomOut size={14} /> Zoom Out
              </button>
              <button type="button" className="btn btn-soft btn-sm" onClick={() => setZoom(5.2)}>
                <RotateCcw size={14} /> Reset
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
