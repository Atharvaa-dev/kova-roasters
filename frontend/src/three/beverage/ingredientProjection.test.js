import { describe, it, expect } from 'vitest';
import { resolveLabelCollisions } from './ingredientProjection';

describe('resolveLabelCollisions', () => {
  it('returns empty array for empty input', () => {
    expect(resolveLabelCollisions([], 500, 420)).toEqual([]);
  });

  it('initializes first label cleanly and preserves single item coordinates', () => {
    const out = resolveLabelCollisions(
      [{ key: 'cream', label: 'Sea Salt Cream', color: '#fff', anchorX: 220, anchorY: 120 }],
      520,
      460
    );
    expect(out).toHaveLength(1);
    expect(Number.isFinite(out[0].labelY)).toBe(true);
    expect(out[0].labelY).toBe(120);
    expect(out[0].labelX).toBeGreaterThan(out[0].anchorX);
    expect(out[0].elbowX).toBeGreaterThan(out[0].anchorX);
  });

  it('separates crowded overlapping labels with minimum gap without pushing past bottom bound', () => {
    const crowded = [
      { key: 'a', label: 'Cream', color: '#fff', anchorX: 210, anchorY: 390 },
      { key: 'b', label: 'Milk', color: '#eee', anchorX: 210, anchorY: 394 },
      { key: 'c', label: 'Espresso', color: '#553', anchorX: 210, anchorY: 396 },
      { key: 'd', label: 'Cocoa', color: '#210', anchorX: 210, anchorY: 400 },
    ];
    const out = resolveLabelCollisions(crowded, 520, 440, { minGap: 40, padTop: 30, padBottom: 36 });
    expect(out).toHaveLength(4);
    for (let i = 1; i < out.length; i += 1) {
      expect(out[i].labelY - out[i - 1].labelY).toBeGreaterThanOrEqual(39.9);
    }
    expect(out[0].labelY).toBeGreaterThanOrEqual(30);
    expect(out[3].labelY).toBeLessThanOrEqual(404);
  });

  it('enables compact mode gracefully when container height is too tight', () => {
    // containerHeight=160 with padTop=20 & padBottom=20 leaves 120px; 5 items need 4 * 40 = 160px -> compact!
    const items = [
      { key: '1', label: 'One', color: '#111', anchorX: 120, anchorY: 40 },
      { key: '2', label: 'Two', color: '#222', anchorX: 120, anchorY: 50 },
      { key: '3', label: 'Three', color: '#333', anchorX: 120, anchorY: 60 },
      { key: '4', label: 'Four', color: '#444', anchorX: 120, anchorY: 70 },
      { key: '5', label: 'Five', color: '#555', anchorX: 120, anchorY: 80 },
    ];
    const out = resolveLabelCollisions(items, 360, 160, { minGap: 40, padTop: 20, padBottom: 20 });
    expect(out[0].compact).toBe(true);
    expect(out[0].labelY).toBeGreaterThanOrEqual(20);
    expect(out[out.length - 1].labelY).toBeLessThanOrEqual(140);
  });
});
