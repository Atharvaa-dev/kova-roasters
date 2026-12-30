import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Eye, EyeOff } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import FloorPlan2D, { FLOOR_TABLES } from '../FloorPlan2D';
import { buildCafe, positions, tableAt } from '../../three/cafe/buildCafe';
import './CafeInterior3D.css';

// Each closer view looks across the furniture from a different point in the aisle.
const views = [
  { name: 'Overview', eye: [0.55, 11.4, 11.7], target: [0, 0.75, -0.27], width: 11.65, height: 8.95 },
  { name: 'Windows', zone: 'WINDOW_SEAFACE', eye: [-4.92, 2.45, 0.14], target: [-1.56, 1.18, -3.17], width: 6.12, height: 3.73 },
  { name: 'Bar', zone: 'COFFEE_BAR', eye: [0.99, 2.44, 2.57], target: [4.05, 1.28, -1.02], width: 5.84, height: 4.1 },
  { name: 'Booths', zone: 'QUIET_BOOTH', eye: [1.96, 2.82, 3.69], target: [-1.55, 0.89, -0.07], width: 6.45, height: 4.02 },
  { name: 'Garden', zone: 'GARDEN_COURTYARD', eye: [-2.15, 3.04, 7.48], target: [-0.78, 1, 3.22], width: 6.99, height: 4.32 },
];

function createRoom(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.08, 60);
  const sky = new THREE.HemisphereLight(0xfff4de, 0xd1a382, 1.45);
  const sun = new THREE.DirectionalLight(0xffdfac, 3.15);
  sun.position.set(-5.5, 8.6, -6.6);
  sun.castShadow = true;
  const size = window.innerWidth < 640 ? 1024 : 2048;
  sun.shadow.mapSize.set(size, size);
  Object.assign(sun.shadow.camera, { left: -8.4, right: 8.4, top: 8.4, bottom: -8.4, near: 0.1, far: 26 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.012;
  sun.shadow.bias = -0.00018;
  sun.shadow.radius = 3;
  const fill = new THREE.DirectionalLight(0xffebda, 0.64);
  fill.position.set(3, 4, 6);
  const barLight = new THREE.PointLight(0xffad5b, 5.5, 5);
  barLight.position.set(4.1, 2.4, -0.08);
  scene.add(sky, sun, fill, barLight);
  const interior = buildCafe(scene, FLOOR_TABLES);
  container.appendChild(renderer.domElement);
  const tablePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.784);
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const hit = new THREE.Vector3();
  let lastView, lastTheme, lastWidth, lastHeight;

  const draw = (view, isDark, labels) => {
    const width = container.clientWidth, height = container.clientHeight;
    if (width < 1 || height < 1) return;
    if (width !== lastWidth || height !== lastHeight) {
      renderer.setSize(width, height, false);
      lastWidth = width;
      lastHeight = height;
    } else if (lastView === view && lastTheme === isDark) return;
    lastTheme = isDark;
    lastView = view;
    renderer.toneMappingExposure = isDark ? 0.96 : 1.08;
    sky.intensity = isDark ? 1.18 : 1.58;
    sun.intensity = isDark ? 2.88 : 3.25;
    scene.background = new THREE.Color(isDark ? '#382a1e' : '#e6d4ba');
    camera.aspect = width / height;
    camera.position.fromArray(view.eye);
    const target = new THREE.Vector3().fromArray(view.target);
    const span = Math.max(view.height, view.width / camera.aspect);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(span / (2 * camera.position.distanceTo(target))));
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    interior.setOverview(!view.zone);
    renderer.render(scene, camera);
    for (const tb of FLOOR_TABLES) {
      const label = labels[tb.code];
      if (!label) continue;
      const [x, z] = positions[tb.code];
      const p = new THREE.Vector3(x, 0.95, z).project(camera);
      label.style.left = ((1 + p.x) * 50) + '%';
      label.style.top = ((1 - p.y) * 50) + '%';
    }
  };
  return {
    draw,
    pick(event, tables) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.set(2 * (event.clientX - rect.left) / rect.width - 1, 1 - 2 * (event.clientY - rect.top) / rect.height);
      raycaster.setFromCamera(pointer, camera);
      if (raycaster.ray.intersectPlane(tablePlane, hit)) return tableAt(hit.x, hit.z, tables);
    },
    dispose() {
      interior.dispose();
      sun.shadow.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

export default function CafeInterior3D({ selectedTable, onSelectTable, partySize = 2, remainingSeats = 20, reservedTables = [] }) {
  const { isDark } = useTheme();
  const mountRef = useRef(null);
  const room = useRef(null);
  const labels = useRef({});
  const [unavailable, setUnavailable] = useState(false);
  const [view, setView] = useState(views[0]);
  const [showLabels, setShowLabels] = useState(true);
  const tables = FLOOR_TABLES.filter(tb => !view.zone || view.zone === tb.zone);
  const fits = tb => !reservedTables.includes(tb.code) && tb.seats >= partySize && remainingSeats >= partySize;
  const status = tb => reservedTables.includes(tb.code) ? ' · Reserved' : fits(tb) ? '' : ' · Unavailable for your group';
  const pickTable = event => {
    const tb = showLabels && room.current?.pick(event, tables);
    if (tb && fits(tb)) return tb;
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container || unavailable) return undefined;
    try {
      room.current = createRoom(container);
    } catch (error) {
      console.warn('Unable to render the 3D café.', error);
      setUnavailable(true);
      return undefined;
    }
    const fallback = () => setUnavailable(true);
    const canvas = container.querySelector('canvas');
    canvas.addEventListener('webglcontextlost', fallback);
    return () => {
      canvas.removeEventListener('webglcontextlost', fallback);
      room.current?.dispose();
      room.current = null;
    };
  }, [unavailable]);

  useEffect(() => {
    if (!room.current || !mountRef.current) return undefined;
    const draw = () => room.current?.draw(view, isDark, labels.current);
    draw();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(draw);
    ro.observe(mountRef.current);
    return () => ro.disconnect();
  }, [view, isDark, unavailable]);

  if (unavailable) {
    return (
      <>
        <p role="status">3D is unavailable on this device. Choose a table on the 2D plan.</p>
        <FloorPlan2D {...{ selectedTable, partySize, remainingSeats, reservedTables, onSelectTable }} />
      </>
    );
  }

  return (
    <div className="cafe-tour" role="region" aria-label="Interactive 3D café">
      <div className="cafe-views" role="group" aria-label="Camera view">
        {views.map(v => (
          <button key={v.name} type="button" aria-pressed={view === v}
            onClick={() => setView(v)}>{v.name}</button>
        ))}
      </div>
      <div className="cafe-stage">
        <div ref={mountRef} className="cafe-room" aria-hidden="true"
          onPointerMove={e => { e.currentTarget.style.cursor = pickTable(e) ? 'pointer' : 'default'; }}
          onClick={e => {
            const table = pickTable(e);
            if (table) onSelectTable(table);
          }}
        />
        {tables.map(tb => (
          <button
            key={tb.code}
            className="cafe-pin"
            hidden={!showLabels}
            type="button"
            ref={node => { labels.current[tb.code] = node; }}
            disabled={!fits(tb)}
            aria-pressed={selectedTable === tb.code && fits(tb)}
            aria-label={`${tb.code}, ${tb.label}, ${tb.seats} seats${status(tb)}`}
            title={`${tb.label} · ${tb.seats} seats${status(tb)}`}
            onClick={() => onSelectTable(tb)}
          >
            <span>{tb.code}</span>
          </button>
        ))}
        <button type="button" className="cafe-toggle" aria-label={showLabels ? 'Hide table numbers' : 'Show table numbers'}
          title={showLabels ? 'Hide table numbers' : 'Show table numbers'}
          onClick={() => setShowLabels(value => !value)}>
          {showLabels ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
      <p className="cafe-guide" role="status">
        {!showLabels ? 'Show table numbers to choose a seat.'
          : !tables.some(fits) ? 'No tables in this area fit your group. Try the overview.'
          : selectedTable ? `${selectedTable} selected · ${FLOOR_TABLES.find(tb => tb.code === selectedTable)?.seats} seats`
          : 'Select a table number to request that spot.'}
      </p>
    </div>
  );
}
