import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { randomSource, roomMaterials } from './materials';

// Metres from the centre aisle. One set of anchors drives both furniture and table labels.
export const positions = {
  T1: [-3.64, -2.96], T2: [-1.36, -2.96], T3: [1.15, -2.96], T4: [3.42, -1.53],
  T5: [-3.33, 0.04], T6: [-0.14, 0.04], T7: [-2.62, 3.38], T8: [1.04, 3.38],
};

function topShape(tb) {
  const rectangular = tb.zone === 'QUIET_BOOTH' || tb.seats === 6;
  const width = tb.seats === 6 ? 1.85 : tb.seats === 4 ? (rectangular ? 1.26 : 1.22) : 0.88;
  return { rectangular, width };
}

// Project pointer hits onto the common tabletop plane, without raycasting the decor.
export function tableAt(x, z, tables) {
  return tables.find(tb => {
    const [cx, cz] = positions[tb.code];
    const { rectangular, width } = topShape(tb);
    return rectangular
      ? Math.abs(x - cx) <= width / 2 && Math.abs(z - cz) <= 0.43
      : Math.hypot(x - cx, z - cz) <= width / 2;
  });
}

function leafShape() {
  const geometry = new THREE.PlaneGeometry(1, 1, 2, 7);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5;
    const x = p.getX(i);
    p.setXYZ(i, x * Math.sin(Math.PI * t) ** 0.72, t, t * t * 0.49 - Math.abs(x) * 0.19);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function buildCafe(scene, tables) {
  const materials = roomMaterials();
  const random = randomSource(51);
  const shapes = {
    box: new THREE.BoxGeometry(),
    round: new RoundedBoxGeometry(1, 1, 1, 2, 0.12),
    drum: new THREE.CylinderGeometry(0.5, 0.5, 1, 36),
    rod: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
    pot: new THREE.CylinderGeometry(0.5, 0.37, 1, 18),
    bowl: new THREE.CylinderGeometry(0.23, 0.5, 1, 28),
    back: new THREE.LatheGeometry([new THREE.Vector2(0.46, -0.5), new THREE.Vector2(0.51, -0.49),
      new THREE.Vector2(0.53, 0.5), new THREE.Vector2(0.47, 0.5), new THREE.Vector2(0.46, -0.5)], 22, -1.31, 2.62),
    plane: new THREE.PlaneGeometry(),
    leaf: leafShape(),
    ring: new THREE.TorusGeometry(0.42, 0.08, 6, 16),
  };
  // A single draw call per shape and finish, including the individual chair legs and leaves.
  const batches = new Map();
  const dummy = new THREE.Object3D();
  function put(shape, finish, x, y, z, w, h, d, yaw = 0, pitch = 0, roll = 0) {
    const key = shape + '-' + finish;
    if (!batches.has(key)) batches.set(key, { shape, finish, transforms: [] });
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(pitch, yaw, roll, 'YXZ');
    dummy.updateMatrix();
    batches.get(key).transforms.push(dummy.matrix.clone());
  }
  const box = (finish, ...args) => put('box', finish, ...args);
  const round = (finish, ...args) => put('round', finish, ...args);
  const disk = (finish, x, y, z, diameter, height) => put('drum', finish, x, y, z, diameter, height, diameter);
  const rod = (finish, x, y, z, diameter, height) => put('rod', finish, x, y, z, diameter, height, diameter);
  const shadow = (x, y, z, w, d) => put('plane', 'shadow', x, y + 0.006, z, w, d, 1, 0, -Math.PI / 2);

  function plant(x, y, z, scale) {
    const r = scale * 0.42;
    shadow(x, y, z, r * 1.9, r * 1.8);
    put('pot', 'clay', x, y + scale * 0.18, z, r, scale * 0.36, r);
    disk('clay', x, y + scale * 0.34, z, r * 1.04, scale * 0.05);
    disk('coffee', x, y + scale * 0.37, z, r * 0.92, scale * 0.012);
    for (let i = 0; i < (scale > 0.4 ? 31 : 12); i++) {
      const a = i * 2.4;
      const s = (0.46 + random() * 0.53) * scale;
      const tilt = random() * 0.98 - 0.19;
      put('leaf', ['leaf', 'fern', 'lime'][i % 3], x + Math.sin(a) * r * 0.16, y + scale * 0.34,
        z + Math.cos(a) * r * 0.16, s * 0.27, s, s, a, tilt, random() * 0.42 - 0.21);
    }
  }

  function cup(x, y, z, saucer = true) {
    if (saucer) {
      shadow(x, y, z, 0.27, 0.27);
      disk('porcelain', x, y + 0.012, z, 0.18, 0.022);
    }
    put('pot', 'porcelain', x, y + 0.063, z, 0.119, 0.089, 0.119);
    disk('coffee', x, y + 0.109, z, 0.101, 0.004);
    put('ring', 'porcelain', x + 0.064, y + 0.066, z, 0.052, 0.058, 0.062);
  }

  function chair(x, z, a, finish) {
    const c = Math.cos(a), s = Math.sin(a);
    const frame = finish === 'moss' ? 'steel' : 'walnut';
    shadow(x, 0, z, 0.84, 0.81);
    for (const u of [-0.18, 0.18]) {
      for (const v of [-0.17, 0.17]) {
        put('rod', frame, x + u * c + v * s, 0.22, z + v * c - u * s,
          0.042, 0.455, 0.042, a, -v * 0.74, u * 0.74);
      }
      put('rod', frame, x + u * c + 0.17 * s, 0.6, z + 0.17 * c - u * s,
        0.032, 0.37, 0.032, a, 0.13);
    }
    disk(frame, x, 0.439, z, 0.508, 0.055);
    disk(finish, x, 0.49, z, 0.49, 0.066);
    put('back', frame, x, 0.825, z, 0.54, 0.18, 0.54, a);
    put('back', 'oak', x, 0.91, z, 0.55, 0.034, 0.55, a);
  }

  function table(tb) {
    const [x, z] = positions[tb.code];
    const booth = tb.zone === 'QUIET_BOOTH';
    const terrace = tb.zone === 'GARDEN_COURTYARD';
    const wide = tb.seats === 6;
    const { width: w, rectangular } = topShape(tb);
    shadow(x, 0, z, w * 1.66, 1.66);
    for (const shift of wide ? [-0.57, 0.57] : [0]) {
      disk('steel', x + shift, 0.027, z, 0.53, 0.052);
      disk('brass', x + shift, 0.068, z, 0.16, 0.04);
      rod('steel', x + shift, 0.39, z, 0.115, 0.67);
    }
    if (rectangular) {
      round('walnut', x, 0.714, z, w, 0.064, 0.84);
      round('oak', x, 0.758, z, w, 0.052, 0.86);
    } else {
      disk('brass', x, 0.717, z, w, 0.036);
      disk(terrace ? 'marble' : 'oak', x, 0.758, z, w, 0.052);
    }
    if (booth) {
      for (const side of [-1, 1]) {
        const bz = z + side * 0.71;
        shadow(x, 0, bz, w * 1.54, 1.18);
        round('walnut', x, 0.208, bz, w + 0.2, 0.403, 0.61);
        round('velvet', x, 0.46, bz, w + 0.22, 0.138, 0.65);
        round('walnut', x, 0.59, bz + side * 0.285, w + 0.24, 1.02, 0.143);
        const count = wide ? 12 : 9;
        for (let i = 0; i < count; i++) {
          const size = (w + 0.22) / count;
          round('velvet', x + (i - (count - 1) * 0.5) * size, 0.793, bz + side * 0.194,
            size, 0.58, 0.165, 0, side * 0.085);
        }
        box('brass', x, 1.1, bz + side * 0.286, w + 0.22, 0.02, 0.12);
      }
    } else if (wide) {
      for (const side of [-1, 1]) {
        for (const offset of [-0.63, 0, 0.63]) chair(x + offset, z + side * 0.69, side > 0 ? 0 : Math.PI, 'moss');
      }
    } else {
      for (let i = 0; i < tb.seats; i++) {
        const angle = Math.PI * 2 * i / tb.seats + (tb.code === 'T4' ? 0 : tb.seats === 2 ? 1.43 : 0.78);
        const distance = w * 0.5 + 0.22;
        chair(x + Math.sin(angle) * distance, z + Math.cos(angle) * distance,
          angle + random() * 0.2 - 0.1, terrace ? 'moss' : 'leather');
      }
    }
    plant(x, 0.785, z, 0.235);
    cup(x - w * 0.255, 0.785, z + 0.155);
    cup(x + w * 0.245, 0.785, z - 0.134);
    if (tb.seats >= 4) {
      round('wall', x + 0.27, 0.794, z + 0.164, 0.255, 0.015, 0.16, 0.2);
      put('rod', 'brass', x + 0.27, 0.81, z + 0.16, 0.016, 0.198, 0.016, 0.2, 0, Math.PI / 2);
    }
  }

  function pendant(x, z, height) {
    rod('steel', x, (3.49 + height) / 2, z, 0.018, 3.49 - height);
    disk('brass', x, height, z, 0.145, 0.17);
    put('bowl', 'velvet', x, height - 0.14, z, 0.49, 0.222, 0.49);
    disk('brass', x, height - 0.251, z, 0.503, 0.025);
    disk('bulb', x, height - 0.27, z, 0.452, 0.024);
    put('plane', 'glow', x, height - 0.29, z, 0.96, 0.95, 1, 0, -0.7);
  }

  function coffeeBar() {
    box('walnut', 4.52, 0.51, -0.13, 0.91, 1.02, 3.98);
    for (let i = 0; i < 39; i++) box('oak', 4.048, 0.52, -2.05 + i * 0.101, 0.055, 0.93, 0.056);
    for (let i = 0; i < 9; i++) box('oak', 4.107 + i * 0.10, 0.52, 1.88, 0.054, 0.93, 0.05);
    round('marble', 4.52, 1.055, -0.13, 1.19, 0.123, 4.19);
    box('brass', 3.944, 0.985, -0.13, 0.025, 0.038, 4.09);
    // Group heads, cup warmer and grinder.
    round('steel', 4.54, 1.187, 0.36, 0.74, 0.127, 1.19);
    round('chrome', 4.77, 1.445, 0.36, 0.27, 0.57, 1.13);
    round('velvet', 4.5, 1.619, 0.36, 0.69, 0.237, 1.19);
    box('brass', 4.15, 1.62, 0.36, 0.038, 0.052, 1.14);
    for (const z of [0.1, 0.62]) {
      disk('chrome', 4.355, 1.444, z, 0.16, 0.116);
      box('steel', 4.226, 1.408, z, 0.26, 0.043, 0.052);
      cup(4.325, 1.25, z, false);
    }
    for (let i = 0; i < 5; i++) cup(4.52, 1.73, 0.015 + 0.18 * i, false);
    disk('steel', 4.52, 1.352, -0.562, 0.275, 0.478);
    put('pot', 'coffee', 4.52, 1.69, -0.562, 0.3, 0.216, 0.3);
    disk('brass', 4.52, 1.805, -0.562, 0.313, 0.031);
    plant(4.52, 1.12, 1.47, 0.635);
    for (const y of [0.96, 1.54, 2.104]) {
      box('oak', 5.77, y, -0.38, 0.38, 0.065, 3.88);
      box('bulb', 5.585, y - 0.04, -0.38, 0.027, 0.026, 3.8);
      for (let i = 0; i < 14; i++) {
        const z = -2.08 + i * 0.25;
        const h = 0.184 + random() * 0.175;
        disk(['clay', 'velvet', 'porcelain', 'coffee'][i % 4], 5.735, y + h / 2 + 0.04, z, 0.158, h);
        disk('brass', 5.735, y + h + 0.05, z, 0.172, 0.052);
      }
    }
    pendant(4.46, -1.48, 2.69);
    pendant(4.46, 0.05, 2.69);
    pendant(4.46, 1.44, 2.69);
  }

  function architecture() {
    box('planks', 0, -0.085, -1.31, 12.12, 0.17, 6.54);
    box('tile', 0, -0.064, 4.65, 13, 0.127, 5.4);
    box('brass', 0, 0.005, 1.96, 12, 0.016, 0.058);
    box('wall', 0, 0.25, -4.64, 12.18, 0.5, 0.2);
    box('wall', 4.26, 1.77, -4.64, 3.56, 3.54, 0.2);
    box('wall', 6.025, 1.765, -1.31, 0.16, 3.53, 6.66);
    // Sea-facing glazing with timber mullions and a continuous sill.
    box('trim', -1.75, 3.52, -4.53, 8.55, 0.15, 0.24);
    for (let i = 0; i <= 6; i++) box('trim', -5.97 + 1.41 * i, 1.805, -4.523, 0.075, 3.56, 0.11);
    for (const y of [0.5, 2.72, 3.5]) box('trim', -1.75, y, -4.515, 8.55, 0.076, 0.12);
    box('oak', -1.75, 0.526, -4.423, 8.55, 0.074, 0.294);
    for (let i = 0; i < 31; i++) box('walnut', 2.57 + i * 0.112, 1.77, -4.49, 0.074, 3.55, 0.111);
    box('brass', 4.205, 2.21, -4.36, 2.722, 1.24, 0.096);
    put('plane', 'sign', 4.205, 2.21, -4.303, 2.65, 1.172, 1);
    box('trim', -6, 0.39, -1.3, 0.13, 0.78, 6.64);

    for (let i = 0; i < 5; i++) box('trim', -6, 1.77, -4.45 + 1.59 * i, 0.095, 3.54, 0.095);
    box('trim', -6, 3.52, -1.3, 0.11, 0.11, 6.64);
    box('walnut', -6, 0.8, -1.3, 0.28, 0.074, 6.68);
    // A timber ceiling seen from inside. The overview looks through its back faces.
    put('plane', 'ceiling', 0, 3.53, -1.34, 12.14, 6.68, 1, 0, Math.PI / 2);
    for (let i = 0; i < 13; i++) {
      put('plane', 'beam', -6 + i, 3.51, -1.34, 0.115, 6.68, 1, 0, Math.PI / 2);
    }
    // Terrace planters flank the central opening to the garden.
    for (const x of [-4.52, 4.52]) {
      round('walnut', x, 0.218, 1.93, 2.92, 0.435, 0.47);
      for (let j = 0; j < 8; j++) plant(x - 1.24 + j * 0.35, 0.35, 1.93, 0.36 + random() * 0.31);
    }
    for (const x of [-5.22, 4.57]) {
      for (let i = 0; i < 9; i++) plant(x + random() * 0.45, 0, 2.17 + 0.39 * i, 0.72 + random() * 0.81);
    }
    for (const [x, z, h] of [[-5.3, -3.87, 1.51], [-5.24, -1.28, 1.24], [-5.56, 0.84, 1.36],
      [2.28, -4.01, 0.81], [3.88, -3.77, 1.04], [5.29, -3.83, 1.24]]) plant(x, 0, z, h);
    for (const x of [-3.65, -1.36, 1.15]) pendant(x, -3.04, 2.77);
  }

  architecture();
  coffeeBar();
  tables.forEach(table);
  // One distant horizon stays level, including in views across the corner windows.
  shapes.panorama = new THREE.CylinderGeometry(18, 18, 36, 64, 1, true);
  materials.view.side = THREE.BackSide;
  materials.view.map.wrapS = THREE.RepeatWrapping;
  materials.view.map.repeat.x = 3;
  const panorama = new THREE.Mesh(shapes.panorama, materials.view);
  panorama.position.y = 2.4;
  scene.add(panorama);
  const meshes = [];
  for (const { shape, finish, transforms } of batches.values()) {
    const mesh = new THREE.InstancedMesh(shapes[shape], materials[finish], transforms.length);
    transforms.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.castShadow = !mesh.material.isMeshBasicMaterial;
    mesh.receiveShadow = mesh.castShadow;
    scene.add(mesh);
    meshes.push(mesh);
  }
  return {
    setOverview(overview) {
      // Compensate for the cutaway camera looking down from above the roof.
      panorama.position.y = overview ? -6.8 : 2.4;
    },
    dispose() {
      meshes.forEach(mesh => mesh.dispose());
      Object.values(shapes).forEach(geometry => geometry.dispose());
      const maps = new Set();
      for (const material of Object.values(materials)) {
        if (material.map) maps.add(material.map);
        material.dispose();
      }
      maps.forEach(map => map.dispose());
    },
  };
}
