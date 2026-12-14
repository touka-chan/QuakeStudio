import { describe, expect, it } from 'vitest';

import { OCCUPANCY_IDS } from '@/config/engineeringAssumptions';
import { floorContents, SLAB_THICKNESS_M } from '@/lib/floorScene';

/* ==========================================================================
   Floor props in the cutaway view.

   Each use is drawn as a compound prop rather than one anonymous box, so a
   student can tell an office floor from a bedroom floor. These tests pin the
   things that would silently break that: the parts each use gets, and the
   promise that a prop never pokes out of its slab.
   ========================================================================== */

const WIDTH = 14;
const DEPTH = 10;

describe('floor contents', () => {
  it('gives each use a recognisable compound prop', () => {
    // Three workstations: tabletop, pedestal and monitor each.
    const office = floorContents('office', WIDTH, DEPTH);
    expect(office).toHaveLength(9);
    expect(office.filter((item) => item.part === 'dark')).toHaveLength(3);

    // Two beds: frame, mattress, pillow and headboard each.
    const residential = floorContents('residential', WIDTH, DEPTH);
    expect(residential).toHaveLength(8);
    expect(residential.filter((item) => item.part === 'accent')).toHaveLength(2);

    // Two piles: pallet, crate, smaller crate.
    expect(floorContents('storage', WIDTH, DEPTH)).toHaveLength(6);

    // Three cars, which CarGroup turns into bodies, cabins and wheels.
    expect(floorContents('parking', WIDTH, DEPTH)).toHaveLength(3);
  });

  it('draws nothing for a custom floor', () => {
    expect(floorContents('custom', WIDTH, DEPTH)).toEqual([]);
  });

  it('keeps every object inside the slab and on top of it', () => {
    for (const occupancy of OCCUPANCY_IDS) {
      for (const item of floorContents(occupancy, WIDTH, DEPTH)) {
        const [x, y, z] = item.position;
        const [sx, sy, sz] = item.size;
        expect(Math.abs(x) + sx / 2).toBeLessThanOrEqual(WIDTH / 2);
        expect(Math.abs(z) + sz / 2).toBeLessThanOrEqual(DEPTH / 2);
        // Boxes report their centre, so their underside is y − sy/2. A car is
        // drawn by CarGroup from its base, so its lowest point is y itself.
        const lowest = occupancy === 'parking' ? y : y - sy / 2;
        expect(lowest).toBeGreaterThanOrEqual(SLAB_THICKNESS_M / 2 - 1e-9);
      }
    }
  });

  it('shrinks with the building instead of overflowing it', () => {
    const small = floorContents('office', 4, 4);
    const big = floorContents('office', 40, 40);
    expect(small[0]!.size[0]).toBeLessThan(big[0]!.size[0]);
    for (const item of small) {
      expect(Math.abs(item.position[0]) + item.size[0] / 2).toBeLessThanOrEqual(2);
    }
  });
});
