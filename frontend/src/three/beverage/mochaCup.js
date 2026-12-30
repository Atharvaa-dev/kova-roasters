import * as THREE from 'three';
import { createMochaFoam, createStoneware, seeded } from './cafeSurfaces';

export function makeCup(group, { radius, height, segments, disposables }) {
  const lite = segments <= 24;
  const body = createStoneware(lite, true);
  const glaze = createStoneware(lite, false);
  disposables.texs.push(body, glaze);
  const clay = { roughness: 0.39, bumpMap: glaze, bumpScale: 0.004, transparent: true };
  const glassMat = new THREE.MeshStandardMaterial({ ...clay, map: body });
  const baseMat = new THREE.MeshStandardMaterial({ ...clay, map: glaze, vertexColors: true, roughness: 0.74, envMapIntensity: 0.15 });
  const rimMat = new THREE.MeshStandardMaterial({ ...clay, map: glaze });
  // Occlude glossy reflections in the recess directly under the cup.
  baseMat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight *= min(1.0, vColor.r * 1.5);\n#include <opaque_fragment>');
  };
  disposables.mats.push(glassMat, baseMat, rimMat);

  function add(geo, mat) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 18;
    group.add(mesh);
    disposables.geos.push(geo);
  }

  // Use physical height for the glaze UVs so the maker's mark stays undistorted.
  function lathe(profile, mat) {
    const geo = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r * radius, y)),
      segments * 2, -Math.PI);
    const colors = [];
    for (let i = 0; i < geo.attributes.position.count; i++) {
      const [, y, shade = 1] = profile[i % profile.length];
      if (mat === glassMat) geo.attributes.uv.setY(i, (y + 0.12) / (height + 0.12));
      if (mat === baseMat) colors.push(shade, shade, shade);
    }
    if (colors.length) geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    add(geo, mat);
  }

  lathe([[0, -0.12], [0.63, -0.12], [0.67, -0.11], [0.69, -0.06], [0.69, -0.03],
    [0.74, -0.015], [0.8, 0.04], [0.86, 0.13], [0.915, 0.27], [0.963, height * 0.42],
    [0.99, height * 0.7], [1.006, height - 0.08], [1.005, height - 0.031],
    [0.997, height - 0.012], [0.979, height], [0.958, height], [0.938, height - 0.011],
    [0.929, height - 0.034], [0.918, height * 0.67], [0.84, 0.32], [0.72, 0.12], [0, 0.08]], glassMat);

  const path = [[0.956, 0.78], [1.16, 0.856], [1.376, 0.85], [1.493, 0.73],
    [1.48, 0.55], [1.34, 0.37], [1.12, 0.245], [0.89, 0.216]];
  const curve = new THREE.CatmullRomCurve3(path.map(([x, y]) => new THREE.Vector3(x * radius, y * height, 0)));
  add(new THREE.TubeGeometry(curve, segments, 0.104 * radius, 16), rimMat);

  // A recessed well, raised lip, and baked contact falloff around the foot.
  lathe([[0, -0.24, 0.2], [0.95, -0.24, 0.25], [1.24, -0.19, 0.4], [1.51, -0.09, 0.7],
    [1.645, 0.01], [1.65, 0.04], [1.638, 0.059, 1.6], [1.61, 0.067, 1.8], [1.58, 0.058, 1.35],
    [1.52, 0.031], [1.395, -0.012, 0.92], [1.19, -0.067, 0.78], [1.04, -0.083, 0.48],
    [0.88, -0.092, 0.27], [0.814, -0.084, 0.18], [0.765, -0.11, 0.08], [0.66, -0.12, 0.02],
    [0, -0.12, 0.02]], baseMat);
  return { glassMat, baseMat, rimMat };
}

export function makeFoam(group, { radius, height, segments, milk, strong, vanilla, salted, disposables }) {
  const map = createMochaFoam({ milk, strong, vanilla, lite: segments <= 24 });
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.82, bumpMap: map, bumpScale: 0.002 });
  const geo = new THREE.CylinderGeometry(radius, radius * 0.98, height, segments * 2);
  const foam = new THREE.Mesh(geo, mat);
  foam.position.y = height / 2;
  group.add(foam);
  disposables.texs.push(map);
  disposables.geos.push(geo);
  disposables.mats.push(mat);

  const rand = seeded(892);
  const piece = new THREE.Object3D();
  for (const salt of [false, true]) {
    const count = salt ? (salted ? 52 : 24) : 96;
    const shape = salt ? new THREE.OctahedronGeometry(1) : new THREE.BoxGeometry(1, 1, 1);
    const finish = new THREE.MeshStandardMaterial({ color: salt ? '#fff3db' : '#371708', roughness: salt ? 0.28 : 0.59 });
    const pieces = new THREE.InstancedMesh(shape, finish, count);
    for (let i = 0; i < count; i++) {
      const angle = 1.50 + rand() * 3.13;
      const r = (0.47 + rand() * 0.36) * radius;
      const size = salt ? 0.009 + rand() ** 3 * 0.029 : 0.018 + rand() ** 4 * 0.152;
      piece.position.set(Math.cos(angle) * r, height + size * 0.09, Math.sin(angle) * r);
      piece.rotation.set(rand() * 0.7, rand() * Math.PI, rand() * 0.9 - 0.45);
      piece.scale.set(size, size * (salt ? 0.52 : 0.16), size * (salt ? 0.73 : 0.36));
      piece.updateMatrix();
      pieces.setMatrixAt(i, piece.matrix);
      pieces.setColorAt(i, new THREE.Color().setScalar(0.5 + rand() * 0.72));
    }
    group.add(pieces);
    disposables.geos.push(shape);
    disposables.mats.push(finish);
  }
  return foam;
}

// Fluted piped cream tapers towards the tip.
export function whippedCream(radius, segments) {
  const steps = segments * 2;
  const points = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = radius * 0.68 * (1 - t);
    points.push(new THREE.Vector3(Math.cos(17 * t) * r, radius * (0.09 + t * 0.62), Math.sin(17 * t) * r));
  }
  const path = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(path, steps, 1, 16);
  const pos = geo.attributes.position;
  const colors = [];
  const v = new THREE.Vector3();
  for (let i = 0; i <= steps; i++) {
    const center = path.getPointAt(i / steps);
    const width = radius * 0.214 * (1 - (i / steps) ** 5);
    for (let j = 0; j <= 16; j++) {
      const index = i * 17 + j;
      v.fromBufferAttribute(pos, index).sub(center).multiplyScalar(width * (j % 2 ? 0.76 : 1)).add(center);
      pos.setXYZ(index, v.x, v.y, v.z);
      const light = THREE.MathUtils.clamp(0.72 + (v.y - center.y) * 2 - (j % 2) * 0.17, 0.23, 1);
      colors.push(light, light, light);
    }
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}
