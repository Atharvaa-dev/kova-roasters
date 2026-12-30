import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildDrinkModel } from './buildDrinkModel';
import { BEVERAGE_CONFIGS, BREW_EXTRA_KEYS } from './drinkConfigs';
import { QUALITY_PRESETS } from './quality';

// Only stub the 2D drawing surface. Test the actual Three.js meshes and transforms.
beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function () {
    const noop = () => {};
    return {
      canvas: this,
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      createRadialGradient: () => ({ addColorStop: noop }),
      putImageData: noop, fillRect: noop, fillText: noop, scale: noop, beginPath: noop,
      arc: noop, ellipse: noop, fill: noop, save: noop, restore: noop, translate: noop,
      rotate: noop, moveTo: noop, bezierCurveTo: noop, quadraticCurveTo: noop,
    };
  });
});

afterEach(() => vi.restoreAllMocks());

describe('assembled drinks', () => {
  it.each(['REGULAR', 'LARGE'])('keeps the %s mocha below the rim, including all extras', size => {
    const model = buildDrinkModel({
      drink: BEVERAGE_CONFIGS.mocha,
      quality: QUALITY_PRESETS.LOW,
      options: { size, extras: BREW_EXTRA_KEYS },
    });
    expect(model.steamMesh).toBeNull();
    expect(model.glassMat.opacity).toBe(1);
    expect(model.glassGroup.children.some(m => m.geometry.type === 'TubeGeometry')).toBe(true);
    const cream = model.layerEntries.at(-1);
    expect(cream.kind).toBe('cream');
    expect(cream.assembledY + cream.h).toBeCloseTo(model.glassTopY - 0.069);
    const garnish = cream.group.children.find(o => o.isInstancedMesh);
    const dispose = vi.spyOn(garnish, 'dispose');
    model.dispose();
    expect(dispose).toHaveBeenCalledOnce();
  });

  it.each(['coldbrew', 'matcha'])('joins %s pours with no air gaps and floats ice at the surface', key => {
    const model = buildDrinkModel({ drink: BEVERAGE_CONFIGS[key], quality: QUALITY_PRESETS.BALANCED });
    const liquids = model.layerEntries.filter(l => !['ice', 'zest'].includes(l.kind));
    let level = 0.09;
    for (const layer of liquids) {
      expect(layer.assembledY).toBeCloseTo(level);
      level += layer.h;
    }
    const ice = model.layerEntries.find(l => l.kind === 'ice');
    expect(ice.assembledY).toBeLessThan(level);
    expect(ice.assembledY + ice.h).toBeGreaterThan(level);
    expect(model.floatingIce.length).toBeGreaterThan(0);
    expect(model.steamMesh).toBeNull();
    model.dispose();
  });
});
