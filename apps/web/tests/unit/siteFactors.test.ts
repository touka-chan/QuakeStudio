import { describe, expect, it } from 'vitest';

import {
  FOUNDATION_TYPE_IDS,
  SOIL_TYPE_IDS,
  effectiveFoundationStiffnessFactor,
} from '@/config/engineeringAssumptions';
import { migrateLegacySite } from '@/content/schema';
import { buildingConfigSchema } from '@/types';

/* ==========================================================================
   Revision 13/14 — soil classes and shallow/deep foundations.

   The classes changed names, so the load-bearing promise is migration: a
   saved run or content document written with Rock/Stiff/Soft and
   Spread/Mat/Pile must still parse, and the soil×foundation pairing must
   make a shallow footing on weak soil softer than on rock.
   ========================================================================== */

describe('site classification', () => {
  it('offers the six soils the adviser named', () => {
    expect(SOIL_TYPE_IDS).toEqual(['rock', 'gravel', 'sand', 'silt', 'clay', 'organic']);
    expect(FOUNDATION_TYPE_IDS).toEqual(['shallow', 'deep']);
  });

  it('makes a shallow foundation softer on weak soil, a deep one barely', () => {
    const shallowRock = effectiveFoundationStiffnessFactor('rock', 'shallow');
    const shallowClay = effectiveFoundationStiffnessFactor('clay', 'shallow');
    const deepClay = effectiveFoundationStiffnessFactor('clay', 'deep');
    const deepRock = effectiveFoundationStiffnessFactor('rock', 'deep');

    expect(shallowClay).toBeLessThan(shallowRock);
    expect(deepClay).toBeGreaterThan(shallowClay);
    expect(deepClay).toBeLessThan(deepRock);
    // Organic is the weakest pairing for a shallow foundation.
    expect(effectiveFoundationStiffnessFactor('organic', 'shallow')).toBeLessThan(shallowClay);
  });

  it('falls back to the neutral pairing for an unknown id instead of NaN', () => {
    expect(effectiveFoundationStiffnessFactor('stiff', 'pile')).toBe(1);
    expect(effectiveFoundationStiffnessFactor(undefined, undefined)).toBe(1);
  });
});

describe('legacy site migration', () => {
  it('migrates stiff/soft and spread/mat/pile in a content site object', () => {
    const migrated = migrateLegacySite({
      soilTypes: {
        rock: { label: 'Rock', description: 'Hard.', shakingFactor: 1 },
        stiff: { label: 'Stiff soil', description: 'Firm.', shakingFactor: 1.15 },
        soft: { label: 'Soft soil', description: 'Loose.', shakingFactor: 1.35 },
      },
      foundationTypes: {
        spread: { label: 'Spread footings', description: 'Separate.', stiffnessFactor: 1 },
        mat: { label: 'Mat foundation', description: 'Slab.', stiffnessFactor: 1.05 },
        pile: { label: 'Pile foundation', description: 'Deep.', stiffnessFactor: 1.1 },
      },
      defaults: { soilType: 'soft', foundationType: 'pile' },
      faultDistanceKm: { min: 0, max: 200, step: 1, default: 10 },
      magnitude: { min: 3, max: 9, step: 0.1, default: 6 },
    }) as {
      soilTypes: Record<
        string,
        { label: string; shakingFactor: number; foundationFactors: Record<string, number> }
      >;
      foundationTypes: Record<string, { label: string }>;
      defaults: { soilType: string; foundationType: string };
    };

    expect(Object.keys(migrated.soilTypes).sort()).toEqual(
      ['clay', 'gravel', 'organic', 'rock', 'sand', 'silt'].sort(),
    );
    expect(migrated.soilTypes.silt.label).toBe('Silt');
    expect(migrated.soilTypes.silt.shakingFactor).toBe(1.15);
    expect(migrated.soilTypes.clay.label).toBe('Clay');
    expect(migrated.soilTypes.clay.shakingFactor).toBe(1.35);
    expect(migrated.soilTypes.clay.foundationFactors.shallow).toBe(0.85);
    expect(migrated.foundationTypes.shallow.label).toBe('Shallow foundation');
    expect(migrated.foundationTypes.deep.label).toBe('Deep foundation');
    expect(migrated.defaults).toEqual({ soilType: 'clay', foundationType: 'deep' });
  });

  it('migrates legacy soil/foundation ids on a saved building', () => {
    const base = {
      id: 'legacy-1',
      name: 'Legacy',
      floors: 3,
      floorHeightM: 3,
      widthM: 10,
      depthM: 8,
      material: 'concrete',
      frameType: 'moment',
    };
    const stiff = buildingConfigSchema.safeParse({
      ...base,
      soilType: 'stiff',
      foundationType: 'mat',
    });
    expect(stiff.success).toBe(true);
    if (stiff.success) {
      expect(stiff.data.soilType).toBe('silt');
      expect(stiff.data.foundationType).toBe('shallow');
    }
    const pile = buildingConfigSchema.safeParse({
      ...base,
      soilType: 'soft',
      foundationType: 'pile',
    });
    expect(pile.success).toBe(true);
    if (pile.success) {
      expect(pile.data.soilType).toBe('clay');
      expect(pile.data.foundationType).toBe('deep');
    }
  });
});
