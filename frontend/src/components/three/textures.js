import * as THREE from 'three';

/**
 * Generates high-resolution procedural PBR CanvasTextures locally so zero external
 * .hdr / .png / .glb requests can ever fail or block rendering.
 */
export function createLatteArtTexture(variant = 'latte') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (variant === 'matcha') {
    const g = ctx.createRadialGradient(256, 256, 40, 256, 256, 256);
    g.addColorStop(0, '#6a8d54');
    g.addColorStop(0.7, '#4f6f3b');
    g.addColorStop(1, '#364d28');
    ctx.fillStyle = g;
  } else if (variant === 'mocha') {
    const g = ctx.createRadialGradient(256, 256, 35, 256, 256, 256);
    g.addColorStop(0, '#4f2b16');
    g.addColorStop(0.7, '#34190a');
    g.addColorStop(1, '#1e0d05');
    ctx.fillStyle = g;
  } else {
    const g = ctx.createRadialGradient(256, 256, 40, 256, 256, 256);
    g.addColorStop(0, '#8b5732');
    g.addColorStop(0.66, '#653b1e');
    g.addColorStop(1, '#3d210f');
    ctx.fillStyle = g;
  }
  ctx.fillRect(0, 0, 512, 512);

  // Subtle crema ring imperfections
  ctx.strokeStyle = 'rgba(235, 200, 155, 0.22)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(256, 256, 212, 0, Math.PI * 2);
  ctx.stroke();

  const drawLeaf = (y, rx, ry, alpha) => {
    ctx.fillStyle = `rgba(250, 243, 232, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(256 - rx * 0.56, y, rx * 0.66, ry, -0.34, 0, Math.PI * 2);
    ctx.ellipse(256 + rx * 0.56, y, rx * 0.66, ry, 0.34, 0, Math.PI * 2);
    ctx.fill();
  };

  drawLeaf(336, 130, 36, 0.88);
  drawLeaf(282, 110, 32, 0.91);
  drawLeaf(232, 88, 28, 0.94);
  drawLeaf(186, 62, 23, 0.95);

  ctx.fillStyle = 'rgba(252, 246, 236, 0.96)';
  ctx.beginPath();
  ctx.arc(238, 146, 24, 0, Math.PI * 2);
  ctx.arc(274, 146, 24, 0, Math.PI * 2);
  ctx.moveTo(216, 156);
  ctx.lineTo(256, 198);
  ctx.lineTo(296, 156);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createCeramicBumpTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle wheel-thrown ceramic rings
  for (let y = 0; y < 256; y += 2) {
    const shade = 122 + Math.floor(Math.sin(y * 0.28) * 6 + Math.cos(y * 0.11) * 4);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, 256, 2);
  }
  // Micro mineral speckles
  for (let i = 0; i < 650; i++) {
    const x = (i * 73) % 256;
    const y = (i * 139) % 256;
    const s = 95 + (i % 65);
    ctx.fillStyle = `rgba(${s},${s},${s},0.35)`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

export function createBeanTextures() {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = 256;
  colorCanvas.height = 256;
  const cCtx = colorCanvas.getContext('2d');
  const g = cCtx.createLinearGradient(0, 0, 256, 256);
  g.addColorStop(0, '#5d3720');
  g.addColorStop(0.5, '#472715');
  g.addColorStop(1, '#30190c');
  cCtx.fillStyle = g;
  cCtx.fillRect(0, 0, 256, 256);
  // Central natural fissure
  cCtx.strokeStyle = '#1d0e06';
  cCtx.lineWidth = 10;
  cCtx.beginPath();
  cCtx.moveTo(128, 12);
  cCtx.bezierCurveTo(112, 90, 144, 166, 128, 244);
  cCtx.stroke();

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  return colorMap;
}

export function createSteamShaderMaterial(colorHex = '#e9dcc9') {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: 0.36 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec3 p = position;
        float sway = sin(p.y * 2.4 - uTime * 1.45) * 0.14 * vUv.y;
        float swirl = cos(p.y * 1.8 - uTime * 1.1) * 0.08 * vUv.y;
        p.x += sway;
        p.z += swirl;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 4; i++) {
          v += amp * noise(p);
          p *= 2.02;
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 uv = vUv;
        float n = fbm(vec2(uv.x * 3.0 + sin(uTime * 0.3), uv.y * 2.6 - uTime * 0.42));
        float n2 = fbm(vec2(uv.x * 5.2 - uTime * 0.16, uv.y * 4.0 - uTime * 0.65));
        float wisp = smoothstep(0.36, 0.8, mix(n, n2, 0.45));
        float edgeX = smoothstep(0.0, 0.38, uv.x) * smoothstep(1.0, 0.62, uv.x);
        float fadeY = smoothstep(0.0, 0.25, uv.y) * smoothstep(1.0, 0.14, uv.y);
        float alpha = wisp * edgeX * fadeY * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

export function createContactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 18, 128, 128, 120);
  g.addColorStop(0, 'rgba(18, 12, 8, 0.52)');
  g.addColorStop(0.55, 'rgba(18, 12, 8, 0.18)');
  g.addColorStop(1, 'rgba(18, 12, 8, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}
