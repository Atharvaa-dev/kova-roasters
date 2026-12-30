import { describe, expect, it } from 'vitest';
import { FLOOR_TABLES } from '../../components/FloorPlan2D';
import { positions, tableAt } from './buildCafe';

describe('3D café seating', () => {
  it('targets the same table objects as the 2D plan', () => {
    expect(Object.keys(positions)).toHaveLength(FLOOR_TABLES.length);
    for (const tb of FLOOR_TABLES) {
      const [x, z] = positions[tb.code];
      expect(tableAt(x, z, FLOOR_TABLES)).toBe(tb);
    }
  });

  it('distinguishes circular window tables from rectangular booth tops and ignores the aisle', () => {
    const [x, z] = positions.T1;
    expect(tableAt(x + 0.35, z, FLOOR_TABLES)?.code).toBe('T1');
    expect(tableAt(x + 0.35, z + 0.34, FLOOR_TABLES)).toBeUndefined();
    const [bx, bz] = positions.T6;
    expect(tableAt(bx + 0.84, bz - 0.4, FLOOR_TABLES)?.code).toBe('T6');
    expect(tableAt(bx, bz - 0.9, FLOOR_TABLES)).toBeUndefined();
  });

  it('does not select a table outside the current camera area', () => {
    const booths = FLOOR_TABLES.filter(tb => tb.zone === 'QUIET_BOOTH');
    const [x, z] = positions.T8;
    expect(tableAt(x, z, booths)).toBeUndefined();
  });
});
