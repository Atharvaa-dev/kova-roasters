import * as THREE from 'three';

// Generate surface maps once per room. Fixed seeds keep the grain aligned across visits.
export function randomSource(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function paint(width, height, draw) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  draw(c.getContext('2d'), randomSource(987));
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function oak(boards) {
  const size = boards ? 1024 : 512;
  return paint(size, size, (ctx, random) => {
    const rows = boards ? 26 : 1;
    const h = size / rows;
    for (let row = 0; row < rows; row++) {
      const y = h * row;
      for (let x = -random() * size / 3; x < size;) {
        const width = boards ? size * (0.24 + random() * 0.17) : size * 2;
        const lightness = 45 + random() * (boards ? 12 : 8);
        ctx.fillStyle = 'hsl(27, 42%, ' + lightness + '%)';
        ctx.fillRect(x, y, width + 1, h + 1);
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, width, h);
        ctx.clip();
        const phase = random() * 9;
        for (let i = 0; i < h * 3; i++) {
          const line = y + random() * h;
          const length = width * (0.12 + random());
          const start = x + random() * width - length * 0.4;
          ctx.lineWidth = random() * 1.6 + 0.2;
          ctx.strokeStyle = random() < 0.6 ? 'rgba(50,19,4,.095)' : 'rgba(255,227,181,.11)';
          ctx.beginPath();
          for (let j = 0; j <= 16; j++) {
            const u = start + j * length / 16;
            ctx.lineTo(u, line + Math.sin(u * 0.035 + phase) * 1.2 + Math.cos(u * 0.054 + line * 0.13) * 0.7);
          }
          ctx.stroke();
        }
        if (boards) {
          ctx.strokeStyle = 'rgba(51,23,8,.72)';
          ctx.lineWidth = 2.3;
          ctx.strokeRect(x, y, width, h);
          ctx.fillStyle = 'rgba(255,214,158,.55)';
          ctx.fillRect(x, y + 1, width, 1);
        }
        ctx.restore();
        x += width;
      }
    }
  });
}

function stone() {
  return paint(512, 512, (ctx, random) => {
    ctx.fillStyle = '#8c755c';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 64; i++) {
      ctx.fillStyle = 'hsl(34, 29%, ' + (66 + random() * 13) + '%)';
      ctx.fillRect((i % 8) * 64, Math.floor(i / 8) * 64, 62, 62);
    }
    for (let i = 0; i < 32000; i++) {
      ctx.fillStyle = i % 2 ? '#63432325' : '#fff4d530';
      ctx.fillRect(random() * 512, random() * 512, random() * 3, 1.5);
    }
  });
}

function coastline() {
  return paint(1024, 512, (ctx, random) => {
    const sky = ctx.createLinearGradient(0, 0, 0, 512);
    for (const [at, color] of [[0, '#83b8cb'], [0.42, '#f4e9d0'], [0.51, '#fff3cc'],
      [0.512, '#8ba8b2'], [0.74, '#69a6ab'], [1, '#266d77']]) sky.addColorStop(at, color);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 8200; i++) {
      ctx.fillStyle = random() > 0.5 ? '#f7ead356' : '#588fa34f';
      ctx.fillRect(random() * 1024, 263 + random() * 249, 2 + random() * 21, 0.35 + random() * 0.88);
    }
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = ['#bac4bd', '#a2b4af', '#74979a'][i];
      ctx.beginPath();
      ctx.moveTo(0, 266 + i * 7);
      for (let x = 0; x < 1024; x++) {
        const rise = Math.max(0, Math.abs(x - 456) - 110 - i * 60) / 420;
        ctx.lineTo(x, 266 + i * 7 - rise * (70 + 28 * Math.sin(x * 0.026 + i) + 6 * Math.sin(x * 0.15) + random() * 5));
      }
      ctx.lineTo(1024, 266 + i * 7);
      ctx.fill();
    }
    const glow = ctx.createRadialGradient(285, 217, 0, 285, 217, 235);
    glow.addColorStop(0, '#fffbdfed');
    glow.addColorStop(1, '#ffdb9900');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 1024, 512);
  });
}

export function roomMaterials() {
  const wood = oak(false);
  const tiles = stone();
  tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
  tiles.repeat.set(2.2, 1);
  const sign = paint(512, 224, ctx => {
    ctx.fillStyle = '#224439';
    ctx.fillRect(0, 0, 512, 224);
    ctx.fillStyle = '#ffe3ab';
    ctx.font = 'bold 131px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Kova', 256, 132);
    ctx.font = '22px Arial';
    ctx.fillText('R  O  A  S  T  E  R  S', 256, 181);
  });
  const soft = paint(128, 128, ctx => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, '#ffffff80');
    g.addColorStop(1, '#ffffff00');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
  const matte = (color, props) => new THREE.MeshStandardMaterial({ color, roughness: 0.76, ...props });
  const lit = (color, map = null) => new THREE.MeshBasicMaterial({ color, map, toneMapped: false });
  return {
    ceiling: lit('#855940', wood), beam: lit('#482d21'),
    planks: matte('#fff2df', { map: oak(true) }),
    oak: matte('#fff3de', { map: wood, roughness: 0.45 }),
    walnut: matte('#996142', { map: wood }),
    tile: matte('#fff4db', { map: tiles }),
    wall: matte('#eedac1'), trim: matte('#38271f'), steel: matte('#282728'),
    brass: matte('#d49649', { metalness: 0.32, roughness: 0.34 }),
    marble: matte('#f6ead6', { roughness: 0.29 }), clay: matte('#bd6942'),
    leather: matte('#a8572c'), velvet: matte('#32594a'), moss: matte('#6f804d'),
    leaf: matte('#246234', { side: THREE.DoubleSide }), lime: matte('#779943', { side: THREE.DoubleSide }),
    fern: matte('#3d792c', { side: THREE.DoubleSide }),
    porcelain: matte('#fffaee', { roughness: 0.22 }), coffee: matte('#452110'),
    chrome: matte('#a8a69f', { metalness: 0.23, roughness: 0.19 }),
    bulb: lit('#fff2c7'), sign: lit('#ffffff', sign), view: lit('#ffffff', coastline()),
    shadow: new THREE.MeshBasicMaterial({ map: soft, transparent: true, color: '#230d04', opacity: 0.53, depthWrite: false }),
    glow: new THREE.MeshBasicMaterial({ map: soft, transparent: true, color: '#ffb240', opacity: 0.32,
      blending: THREE.AdditiveBlending, depthWrite: false }),
  };
}
