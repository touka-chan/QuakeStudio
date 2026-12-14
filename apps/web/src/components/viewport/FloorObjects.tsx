import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

import type { FloorContentItem } from '@/lib/floorScene';

/* =========================================================================
   Instanced floor objects
   -------------------------------------------------------------------------
   The cutaway view draws a compound prop on every floor (a desk is three
   boxes, a bed four), and a 20-storey building would otherwise add hundreds of
   meshes and draw calls. The boxes differ only in position, size, rotation and
   tone, so they are grouped by tone and each group becomes ONE InstancedMesh:
   at most three draw calls per floor, however many parts the props have.

   The unit geometry is shared by every floor and owned by the caller, which
   disposes it when the building's footprint changes.
   ========================================================================= */

const Y_AXIS = new THREE.Vector3(0, 1, 0);

const PARTS = ['body', 'accent', 'dark'] as const;
type Part = (typeof PARTS)[number];

export function FloorObjects({
  items,
  geometry,
  color,
  opacity = 1,
}: {
  items: FloorContentItem[];
  geometry: THREE.BufferGeometry;
  color: string;
  opacity?: number;
}) {
  // One bucket per tone. The order inside a bucket does not matter.
  const buckets = useMemo(() => {
    const map: Record<Part, FloorContentItem[]> = { body: [], accent: [], dark: [] };
    for (const item of items) map[item.part ?? 'body'].push(item);
    return map;
  }, [items]);

  /*
   * Three shades of the floor's content colour: the base, a lighter tone for
   * the things that sit on top (a mattress, a crate on a pallet) and a darker
   * one for the parts that should read as structure (a headboard, a monitor,
   * a pallet). Derived from the one colour the caller passes, so a comparison
   * side still gets its own hue.
   */
  const materials = useMemo(() => {
    const base = new THREE.Color(color);
    const shades: Record<Part, THREE.Color> = {
      body: base.clone(),
      accent: base.clone().offsetHSL(0, 0, 0.18),
      dark: base.clone().offsetHSL(0, 0, -0.22),
    };
    const made = {} as Record<Part, THREE.MeshLambertMaterial>;
    for (const part of PARTS) {
      made[part] = new THREE.MeshLambertMaterial({
        color: shades[part],
        transparent: opacity < 1,
        opacity,
      });
    }
    return made;
  }, [color, opacity]);

  // Materials are created here rather than by JSX so they can be given to the
  // InstancedMesh constructor. Dispose them when the colour changes.
  useLayoutEffect(() => () => Object.values(materials).forEach((m) => m.dispose()), [materials]);

  return (
    <group>
      {PARTS.map((part) => (
        <PartInstances
          key={part}
          items={buckets[part]}
          geometry={geometry}
          material={materials[part]}
        />
      ))}
    </group>
  );
}

/** One InstancedMesh for one tone's worth of boxes. */
function PartInstances({
  items,
  geometry,
  material,
}: {
  items: FloorContentItem[];
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
}) {
  const mesh = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const instance = mesh.current;
    if (!instance) return;

    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();

    items.forEach((item, index) => {
      position.set(...item.position);
      quaternion.setFromAxisAngle(Y_AXIS, item.rotationY);
      scale.set(...item.size);
      matrix.compose(position, quaternion, scale);
      instance.setMatrixAt(index, matrix);
    });

    instance.instanceMatrix.needsUpdate = true;
    instance.count = items.length;
  }, [items]);

  if (items.length === 0) return null;

  return <instancedMesh ref={mesh} args={[geometry, material, items.length]} />;
}
