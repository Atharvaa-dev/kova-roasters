import * as THREE from 'three';

// Repeatable grain and glaze patterns stay in place when an order changes.
export function seeded(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d');
}

function texture(ctx) {
  const tex = new THREE.CanvasTexture(ctx.canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

const tau = 2 * Math.PI;
function dot(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, tau);
  ctx.fill();
}

// Periodic value noise. Use integer frequencies across the circumference.
function noiseField(rand) {
  const field = Float32Array.from({ length: 256 * 256 }, () => rand() - 0.5);
  return (x, y, period = 256) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const u = x - ix, v = y - iy;
    const a = ix & 255, b = ((ix + 1) % period) & 255;
    const c = (iy & 255) << 8, d = ((iy + 1) & 255) << 8;
    return (field[c + a] * (1 - u) + field[c + b] * u) * (1 - v)
      + (field[d + a] * (1 - u) + field[d + b] * u) * v;
  };
}

export function createTabletop(lite) {
  const n = lite ? 512 : 1024;
  const ctx = canvas(n, n);
  const rand = seeded(91), noise = noiseField(rand);
  const pixels = ctx.createImageData(n, n);
  const data = pixels.data;
  for (let i = 0; i < n * n; i++) {
    const x = (i % n) / n, y = Math.floor(i / n) / n;
    const v = y + x * 0.14 + noise(x * 4, y * 6) * 0.023;
    const grain = 44 * noise(x * 6, v * 65) + 48 * noise(x * 14, v * 320)
      + 52 * noise(x * 43, v * 910) + 31 * (rand() - 0.5);
    const dx = x - 0.43, dy = y - 0.47;
    const window = x + 0.66 * y + noise(9 * x, 11 * y) * 0.026;
    const sun = Math.exp(-((window - 0.57) ** 2) * 300) + 0.42 * Math.exp(-((window - 0.43) ** 2) * 750);
    const light = Math.exp(-(dx * dx + dy * dy) * 18) * (0.84 + sun * 0.9);
    data[i * 4] = 23 + light * (114 + grain);
    data[i * 4 + 1] = 15 + light * (64 + grain * 0.78);
    data[i * 4 + 2] = 11 + light * (34 + grain * 0.52);
    data[i * 4 + 3] = 255 * Math.min(1, (0.5 - Math.max(Math.abs(x - 0.5), Math.abs(y - 0.5))) * 7);
  }
  ctx.putImageData(pixels, 0, 0);
  const map = texture(ctx);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.anisotropy = 4;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(11, 11),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = -5;
  return floor;
}

export function createShadowMap() {
  const ctx = canvas(256, 256);
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [at, alpha] of [[0, 1], [0.47, 0.98], [0.62, 0.77], [0.79, 0.28], [1, 0]]) {
    g.addColorStop(at, 'rgba(15,5,1,' + alpha + ')');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return texture(ctx);
}

export function createStoneware(lite, branded) {
  const w = lite ? 512 : 1024, h = w / 4;
  const ctx = canvas(w, h);
  const rand = seeded(22), noise = noiseField(rand);
  const pixels = ctx.createImageData(w, h);
  const data = pixels.data;
  for (let i = 0; i < w * h; i++) {
    const u = (i % w) / w, v = Math.floor(i / w) / h;
    const clay = branded && v > 0.79 + noise(u * 17, 0, 17) * 0.014;
    const grain = 36 * noise(u * 36, v * 9, 36) + 42 * noise(u * 124, v * 30, 124)
      + (rand() - 0.5) * (clay ? 100 : 68) + 4 * Math.sin(v * 165 + Math.sin(u * tau));
    const edge = Math.exp(-v * 40) * 80;
    const ao = 1 - 0.73 * v ** 6;
    data[i * 4] = ((clay ? 198 : 89) + grain + edge) * ao;
    data[i * 4 + 1] = ((clay ? 134 : 56) + grain * 0.78 + edge * 0.68) * ao;
    data[i * 4 + 2] = ((clay ? 87 : 41) + grain * 0.63 + edge * 0.41) * ao;
    data[i * 4 + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  ctx.scale(w / 1024, w / 1024);
  for (let i = 0; i < 4900; i++) {
    dot(ctx, rand() * 1024, rand() * 256, 0.22 + 1.65 * rand() ** 4,
      rand() < 0.64 ? 'rgba(23,9,4,.73)' : 'rgba(255,203,140,.51)');
  }
  if (branded) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 45px Georgia, serif';
    ctx.fillStyle = '#eac597';
    ctx.fillText('Kova', 552, 126);
  }
  return texture(ctx);
}

export function createMochaFoam({ milk, strong, vanilla, lite }) {
  const n = lite ? 256 : 512;
  const ctx = canvas(n, n);
  const rand = seeded(288), noise = noiseField(rand);
  const pixels = ctx.createImageData(n, n);
  const data = pixels.data;
  for (let i = 0; i < n * n; i++) {
    const x = (i % n) / n - 0.5, y = Math.floor(i / n) / n - 0.5;
    const r = 2 * Math.sqrt(x * x + y * y);
    const a = Math.atan2(y, x);
    const streak = r + noise(x * 6, y * 6) * 0.07 + Math.cos(a * 4) * 0.025;
    const crema = 54 * noise(x * 6, y * 6) + 30 * noise(streak * 51, a * 3) + 48 * (rand() - 0.5)
      + 56 * Math.exp(-((streak - 0.91) ** 2) * 400) - (strong ? 26 : 0) + (vanilla ? 15 : 0);
    const ao = 1 - 0.68 * Math.min(r, 1) ** 28;
    data[i * 4] = (137 + crema) * ao;
    data[i * 4 + 1] = (64 + crema * 0.85) * ao;
    data[i * 4 + 2] = (37 + crema * 0.66) * ao;
    data[i * 4 + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  ctx.scale(n / 512, n / 512);
  // Nested strokes with a fine pull-through, like a heart poured in microfoam.
  ctx.save();
  ctx.translate(277, 237);
  ctx.rotate(-0.13);
  ctx.scale(1.11, 1.11);
  for (let i = 0; i < 15; i++) {
    ctx.save();
    const s = 1 - i * 0.052;
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.moveTo(0, 98);
    ctx.bezierCurveTo(-16, 65, -111, 28, -94, -38);
    ctx.bezierCurveTo(-82, -85, -16, -85, 0, -22);
    ctx.bezierCurveTo(12, -84, 77, -83, 91, -39);
    ctx.bezierCurveTo(110, 21, 15, 68, 0, 98);
    ctx.fillStyle = i % 2 === 0 ? milk : '#bf6e3b';
    ctx.globalAlpha = i < 2 ? 0.31 : i % 2 === 0 ? 0.9 : 0.23;
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = milk;
  ctx.beginPath();
  ctx.moveTo(-3, -65);
  ctx.quadraticCurveTo(-9, 41, 2, 113);
  ctx.quadraticCurveTo(7, 30, -3, -65);
  ctx.fill();
  ctx.restore();
  for (let i = 0; i < 4400; i++) {
    const a = rand() * tau, r = 238 - 201 * rand() ** 6;
    const x = 256 + Math.cos(a) * r, y = 256 + Math.sin(a) * r;
    const size = 0.38 + rand() ** 6 * (r > 210 ? 4 : 1.4);
    dot(ctx, x, y, size, 'rgba(65,21,6,.55)');
    dot(ctx, x - size * 0.32, y - size * 0.33, size * 0.43, 'rgba(255,213,161,.74)');
  }
  const map = texture(ctx);
  map.center.set(0.5, 0.5);
  map.rotation = Math.PI / 2;
  return map;
}

// A single continuous field across all liquid walls avoids a hard seam at each pour.
export function createIcedBlend(layers, fillHeight, lite) {
  const w = lite ? 256 : 512, h = w;
  const ctx = canvas(w, h);
  const rand = seeded(108), noise = noiseField(rand);
  const colors = { berry: '#bd2038', matcha: '#537831', coldbrew: '#491805', tonic: '#a74a0c' };
  let level = 0;
  const stops = layers.map(layer => {
    const hex = colors[layer.kind] || layer.color;
    const start = level;
    level += layer.h / fillHeight;
    return { start, r: parseInt(hex.slice(1, 3), 16), g: parseInt(hex.slice(3, 5), 16), b: parseInt(hex.slice(5, 7), 16) };
  });
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let i = 0; i < w * h; i++) {
    const u = (i % w) / w, v = 1 - Math.floor(i / w) / h;
    const flow = noise(u * 12, v * 4, 12) * 0.28 + noise(u * 46, v * 9, 46) * 0.074
      + noise(u * 97, v * 38, 97) * 0.035;
    const t = v + flow;
    let { r, g, b } = stops[0];
    for (let j = 1; j < stops.length; j++) {
      const c = stops[j];
      const f = Math.min(1, Math.max(0, 0.5 + (t - c.start) * 4.5));
      r += (c.r - r) * f;
      g += (c.g - g) * f;
      b += (c.b - b) * f;
    }
    const edge = 1 - 0.53 * v ** 34 - 0.42 * (1 - v) ** 16;
    const grain = (rand() - 0.5) * 15 + 58 * noise(u * 26, v * 10, 26) + 128 * flow;
    d[i * 4] = edge * (r + grain);
    d[i * 4 + 1] = edge * (g + grain * 0.71);
    d[i * 4 + 2] = edge * (b + grain * 0.58);
    d[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  for (let i = 0; i < 1900; i++) {
    const x = rand() * w, y = (i < 410 ? rand() ** 4 * 0.047 : rand()) * h;
    const size = (0.45 + rand() ** 4 * 1.8) * w / 512;
    dot(ctx, x, y, size, 'rgba(64,12,1,.26)');
    dot(ctx, x - size * 0.37, y - size * 0.36, size * 0.65, 'rgba(255,233,181,.47)');
  }
  return texture(ctx);
}

export function orangeSliceMap() {
  const ctx = canvas(256, 256), rand = seeded(18);
  dot(ctx, 128, 128, 182, '#f38713');
  dot(ctx, 128, 128, 119, '#ffe9ad');
  for (let i = 0; i < 10; i++) {
    ctx.save();
    ctx.translate(128, 128);
    ctx.rotate(i * tau / 10);
    ctx.fillStyle = '#ff9812';
    ctx.beginPath();
    ctx.moveTo(9, 3);
    ctx.arc(0, 0, 110, 0.018, 0.603);
    ctx.fill();
    for (let j = 0; j < 140; j++) {
      const a = rand() * 0.58 + 0.02, r = 19 + 85 * rand();
      ctx.fillStyle = rand() < 0.5 ? 'rgba(255,247,183,.46)' : 'rgba(208,59,0,.32)';
      ctx.beginPath();
      ctx.ellipse(r * Math.cos(a), r * Math.sin(a), rand() * 8, 1.7, a, 0, tau);
      ctx.fill();
    }
    ctx.restore();
  }
  return texture(ctx);
}

export function icedSurfaceMap(bubbles) {
  const ctx = canvas(256, 256), rand = seeded(122);
  const g = ctx.createRadialGradient(117, 127, 5, 128, 128, 128);
  g.addColorStop(0, '#adadad');
  g.addColorStop(0.88, '#e5e5e5');
  g.addColorStop(1, '#777777');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < bubbles * 65; i++) {
    const a = rand() * tau, r = 123 - 117 * rand() ** 5;
    const x = 128 + r * Math.cos(a), y = 128 + r * Math.sin(a);
    const size = 0.5 + 2.3 * rand() ** 5;
    dot(ctx, x, y, size, '#616161');
    dot(ctx, x - size * 0.31, y - size * 0.28, size * 0.55, '#ffffff');
  }
  return texture(ctx);
}
