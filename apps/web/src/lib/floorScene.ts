import type { Occupancy } from '@/config/engineeringAssumptions';

/* =========================================================================
   Floor-scene geometry
   -------------------------------------------------------------------------
   Pure numbers, no Three.js. The cutaway view needs three things per floor:
   a thin slab, four corner columns, and a handful of objects that say "this
   floor is an office / parking / storage". Keeping the layout here means the
   single view and the comparison view draw the same building, and it can be
   unit-tested without a WebGL context.

   The contents are deliberately diagrammatic, not architectural: three desks,
   four parking bays, six crates, two beds. They are cues, not a furniture
   schedule, and `custom` gets none — a custom floor has no use we can draw.
   ========================================================================= */

/** Thickness of a cutaway slab, in metres. Matches the build specification. */
export const SLAB_THICKNESS_M = 0.22;

/** Corner column section, in metres. */
export const COLUMN_SECTION_M = 0.3;

export type FloorContentItem = {
  /** Centre, relative to the floor group's origin (the slab's centre). */
  position: [number, number, number];
  /** Full size, in metres. */
  size: [number, number, number];
  /** Rotation about Y, in radians. */
  rotationY: number;
  /**
   * Which material the viewer should draw this box with.
   *
   * A prop is a few boxes rather than one, so a desk can have a tabletop, a
   * pedestal and a monitor. The viewer groups them by this role and draws one
   * instanced mesh per role, which keeps a floor at three draw calls however
   * many parts it has. Absent means `body`.
   */
  part?: 'body' | 'accent' | 'dark';
};

/** Keep a dimension usable on a tiny building without letting it dominate. */
function itemScale(widthM: number, depthM: number): number {
  return Math.min(1.2, Math.max(0.55, Math.min(widthM, depthM) / 12));
}

/**
 * The objects on one floor.
 *
 * Positions are fractions of the floor's half-width and half-depth, so the
 * group stays inside the slab whatever its size. `topY` is the slab's top
 * surface relative to the floor group's origin, so an object sits ON the slab
 * instead of half-sunk into it.
 *
 * Each use is drawn as a small compound prop rather than one anonymous box:
 * a desk is a tabletop over a pedestal with a monitor, a bed is a frame,
 * mattress, pillow and headboard, a storage pile is a pallet with crates on
 * it. They stay diagrammatic - a handful of boxes, not a furniture schedule -
 * but a student can now tell an office floor from a bedroom floor at a glance.
 * `custom` gets none: there is no use we can draw.
 */
export function floorContents(
  occupancy: Occupancy,
  widthM: number,
  depthM: number,
  topY = SLAB_THICKNESS_M / 2,
): FloorContentItem[] {
  const scale = itemScale(widthM, depthM);
  const halfWidth = widthM * 0.28;
  const halfDepth = depthM * 0.28;

  /**
   * One box. `fx`/`fz` place it as fractions of the floor's half-extents,
   * `lift` is the height of its underside above the slab (in unscaled metres),
   * and `size` is the unscaled full size.
   */
  const box = (
    fx: number,
    fz: number,
    size: [number, number, number],
    lift = 0,
    part: NonNullable<FloorContentItem['part']> = 'body',
  ): FloorContentItem => ({
    position: [fx * halfWidth, topY + (lift + size[1] / 2) * scale, fz * halfDepth],
    size: [size[0] * scale, size[1] * scale, size[2] * scale],
    rotationY: 0,
    part,
  });

  switch (occupancy) {
    case 'office': {
      // Three workstations: tabletop over a pedestal, monitor at the back.
      // No rotation: a rotated desk would need its parts rotated around the
      // desk's centre, and a misaligned monitor reads worse than a square one.
      const spots: Array<[number, number]> = [
        [-0.55, -0.3],
        [0.05, 0.35],
        [0.6, -0.25],
      ];
      return spots.flatMap(([fx, fz]) => [
        box(fx, fz, [0.85, 0.06, 0.5], 0.38),
        box(fx, fz, [0.7, 0.38, 0.42]),
        box(fx, fz - 0.17, [0.34, 0.24, 0.04], 0.44, 'dark'),
      ]);
    }
    case 'residential': {
      // Two beds: frame, mattress, pillow and headboard.
      return [-0.5, 0.5].flatMap((fx) => [
        box(fx, 0.05, [1.4, 0.18, 1.9], 0.1),
        box(fx, 0.05, [1.32, 0.16, 1.82], 0.28),
        box(fx, -0.6, [0.5, 0.07, 0.3], 0.44, 'accent'),
        box(fx, -0.92, [1.4, 0.35, 0.06], 0.1, 'dark'),
      ]);
    }
    case 'parking':
      // Three cars in a row. CarGroup turns each of these into a body, cabin
      // and wheels, so the size here is the car's footprint, not a box. Sized
      // like a real car against the floor, and spaced so they do not overlap.
      return [-0.62, 0, 0.62].map((fx) => ({
        position: [fx * halfWidth, topY, 0] as [number, number, number],
        size: [1.6 * scale, 0.6 * scale, 3.6 * scale] as [number, number, number],
        rotationY: 0,
      }));
    case 'storage': {
      // Two piles: a pallet with a big crate and a smaller one stacked on it.
      return [-0.45, 0.45].flatMap((fx) => [
        box(fx, 0, [0.9, 0.08, 0.9], 0, 'dark'),
        box(fx, 0, [0.7, 0.5, 0.7], 0.08),
        box(fx, 0, [0.55, 0.4, 0.55], 0.58, 'accent'),
      ]);
    }
    case 'custom':
      // Nothing invented for a floor whose use we do not know.
      return [];
  }
}

/**
 * Four corner columns for one story, relative to the upper floor's origin.
 *
 * The column runs from the floor below to this one, so its centre is half a
 * storey down. It is drawn as part of the upper floor's swaying group: when
 * the floors move by different amounts, the columns visibly shear, which is
 * the deformation the whole tool exists to show.
 */
export function storyColumns(
  widthM: number,
  depthM: number,
  floorHeightM: number,
): FloorContentItem[] {
  if (widthM <= COLUMN_SECTION_M * 2 || depthM <= COLUMN_SECTION_M * 2) return [];
  const x = widthM / 2 - COLUMN_SECTION_M;
  const z = depthM / 2 - COLUMN_SECTION_M;
  return [
    [x, z],
    [x, -z],
    [-x, z],
    [-x, -z],
  ].map(([px, pz]) => ({
    position: [px!, -floorHeightM / 2, pz!] as [number, number, number],
    size: [COLUMN_SECTION_M, floorHeightM, COLUMN_SECTION_M] as [number, number, number],
    rotationY: 0,
  }));
}
