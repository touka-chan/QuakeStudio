/**
 * ENGINEERING ASSUMPTIONS — SINGLE SOURCE OF TRUTH
 * ===========================================================================
 *
 * ⚠️  EVERY NUMBER IN THIS FILE IS A PLACEHOLDER PENDING ENGINEER REVIEW.
 *
 * These values make the simulation run, but they are NOT validated. A civil
 * / structural engineer adviser must review each one before any result is
 * shown to anyone as meaningful. Until then QuakeStudio is a teaching aid
 * about *how* buildings move, not a statement about whether they are safe.
 *
 * RULES FOR MAINTAINERS
 * 1. Engineering constants live HERE ONLY. Never inline a number in a
 *    component, a store, or the solver.
 * 2. Keep the `// PLACEHOLDER – needs engineer review` comment attached to
 *    every value. It is how reviewers find what to check.
 * 3. Record the decision and its source in docs/assumptions.md when a
 *    number is confirmed.
 *
 * NOTE ON UNICODE: the specification uses an en dash (–) in the marker
 * comment "PLACEHOLDER – needs engineer review". The exact string is
 * exported as PLACEHOLDER_MARKER so tests can assert it is present.
 */

// (engineering content validation lives in the content repository)
// (engineering content validation lives in the content repository)
import {
  FOUNDATION_TYPE_IDS,
  FRAME_TYPE_IDS,
  GROUND_MOTION_PRESET_IDS,
  MATERIAL_IDS,
  OCCUPANCY_IDS,
  SOIL_TYPE_IDS,
  type DefaultBuildingContent,
  type DefaultGroundMotionContent,
  type EngineeringContent,
  type FoundationTypeId,
  type FrameTypeId,
  type GroundMotionPresetId,
  type MaterialId,
  type OccupancyId,
  type PlaybackSpeed,
  type SoilTypeId,
} from '@/content/types';

export {
  FOUNDATION_TYPE_IDS,
  FRAME_TYPE_IDS,
  GROUND_MOTION_PRESET_IDS,
  MATERIAL_IDS,
  OCCUPANCY_IDS,
  SOIL_TYPE_IDS,
};
export type {
  FoundationTypeId,
  FrameTypeId,
  GroundMotionPresetId,
  MaterialId,
  OccupancyId,
  PlaybackSpeed,
  SoilTypeId,
};

/** The literal comment the spec requires next to every placeholder. */
export const PLACEHOLDER_MARKER = '// PLACEHOLDER – needs engineer review';

/** Advisory copy reused in the UI and docs. Never claim structural safety. */
export const DISCLAIMER_SHORT =
  'Educational simulation using simplified assumptions. Not a structural safety assessment.';

export const DISCLAIMER_LONG =
  'This is a learning tool, not a safety check. QuakeStudio uses a simplified model with stated assumptions. Its results say nothing about whether a real building is safe.';

/** Standard gravity. A physical constant, not an assumption. */
export const GRAVITY_MS2 = 9.80665;

// ===========================================================================
// 1. MATERIALS
// ===========================================================================

export type MaterialAssumption = {
  /** Human label for the UI. */
  readonly label: string;
  /** Structural damping ratio (fraction, not percent). PLACEHOLDER – needs engineer review */
  readonly dampingRatio: number;
  /** Ct in the empirical period formula T1 = Ct * H^x. PLACEHOLDER – needs engineer review */
  readonly periodCt: number;
  /** x in the empirical period formula T1 = Ct * H^x. PLACEHOLDER – needs engineer review */
  readonly periodExponentX: number;
  /**
   * Mass of the bare floor, in kg/m² — the floor as built (structure and
   * finishes), with no use counted on it. This is what a building weighs when
   * its floor loads are switched OFF, and it is the reason the material still
   * matters on a building that carries no occupancy loads. PLACEHOLDER –
   * needs engineer review.
   */
  readonly bareMassPerAreaKgM2: number;
};

/**
 * Material properties.
 *
 * A floor's weight comes from its own dead and live loads (see
 * LOAD_ASSUMPTIONS and `config/floorLoads.ts`), which is what lets one floor
 * be a parking deck and the next an office. `bareMassPerAreaKgM2` above is the
 * exception a user can still pick: with floor loads OFF, the whole building
 * falls back to the material's bare floor mass, so damping, the period
 * formula, and that mass are the three things that remain genuinely
 * material-dependent.
 *
 * Damping ratios sit in the 2–5% range the spec allows for. Steel and
 * composite buildings are typically the least damped, timber the most.
 */
export const MATERIALS: Record<MaterialId, MaterialAssumption> = {
  concrete: {
    label: 'Concrete',
    dampingRatio: 0.05, // PLACEHOLDER – needs engineer review
    periodCt: 0.072, // PLACEHOLDER – needs engineer review
    periodExponentX: 0.8, // PLACEHOLDER – needs engineer review
    bareMassPerAreaKgM2: 600, // PLACEHOLDER – needs engineer review
  },
  steel: {
    label: 'Steel',
    dampingRatio: 0.02, // PLACEHOLDER – needs engineer review
    periodCt: 0.072, // PLACEHOLDER – needs engineer review
    periodExponentX: 0.8, // PLACEHOLDER – needs engineer review
    bareMassPerAreaKgM2: 400, // PLACEHOLDER – needs engineer review
  },
  composite: {
    label: 'Composite',
    dampingRatio: 0.03, // PLACEHOLDER – needs engineer review
    periodCt: 0.072, // PLACEHOLDER – needs engineer review
    periodExponentX: 0.8, // PLACEHOLDER – needs engineer review
    bareMassPerAreaKgM2: 500, // PLACEHOLDER – needs engineer review
  },
  wood: {
    label: 'Wood',
    dampingRatio: 0.05, // PLACEHOLDER – needs engineer review
    periodCt: 0.072, // PLACEHOLDER – needs engineer review
    periodExponentX: 0.8, // PLACEHOLDER – needs engineer review
    bareMassPerAreaKgM2: 250, // PLACEHOLDER – needs engineer review
  },
};

// ===========================================================================
// 2. FRAME TYPES
// ===========================================================================

export type FrameAssumption = {
  readonly label: string;
  /**
   * Multiplier applied to story stiffness relative to the calibrated
   * moment-frame value. A braced frame is substantially stiffer laterally
   * (typically ~1.8–2.2x); 2.0 is a round placeholder pending review.
   */
  readonly stiffnessFactor: number;
};

export const FRAME_TYPES: Record<FrameTypeId, FrameAssumption> = {
  moment: {
    label: 'Moment frame',
    stiffnessFactor: 1.0, // PLACEHOLDER – needs engineer review
  },
  braced: {
    label: 'Braced frame',
    stiffnessFactor: 2.0, // PLACEHOLDER – needs engineer review
  },
};

// ===========================================================================
// 2b. FLOOR LOADS
// ===========================================================================

/**
 * What a floor is used for. The use chooses the live-load preset; the user can
 * then edit the value, which is what `custom` records.
 */
export type Occupancy = OccupancyId;

export type OccupancyAssumption = {
  readonly label: string;
  /** Minimum uniformly distributed live load, in kPa (kN/m²). */
  readonly liveKPa: number;
  /** One line for the picker. */
  readonly description: string;
};

/**
 * FLOOR LOADS — the single source of truth for what a floor weighs.
 *
 * The model no longer takes mass from the material alone. Each floor carries a
 * dead load (the structure and finishes) and a live load (what is on it), and
 * only a fraction of the live load is counted as earthquake weight. That
 * fraction is `liveLoadParticipation`.
 *
 * ⚠️  EVERY NUMBER HERE IS A PLACEHOLDER PENDING ENGINEER REVIEW.
 * The code basis is named because the adviser asked for it, not because this
 * file has been checked against the official code.
 */
type LoadAssumptionSet = {
  codeBasis: string;
  gravityMs2: number;
  defaultDeadLoadKPa: number;
  liveLoadParticipation: number;
  minDeadLoadKPa: number;
  maxDeadLoadKPa: number;
  minLiveLoadKPa: number;
  maxLiveLoadKPa: number;
  occupancies: Record<Occupancy, OccupancyAssumption>;
  sourceNote: string;
};

export const LOAD_ASSUMPTIONS: LoadAssumptionSet = {
  codeBasis: 'NSCP 2015 (Philippines), which follows ASCE 7 for earthquake provisions', // PLACEHOLDER – needs engineer review
  /** Standard gravity, used to turn a weight in kN into a mass in kg. */
  gravityMs2: GRAVITY_MS2,
  /** Dead load every floor starts from: slab, ceiling, finishes and services. */
  defaultDeadLoadKPa: 4.8, // PLACEHOLDER – needs engineer review
  /** Fraction of the live load counted as earthquake weight. */
  liveLoadParticipation: 0.25, // PLACEHOLDER – needs engineer review
  minDeadLoadKPa: 0,
  maxDeadLoadKPa: 20,
  minLiveLoadKPa: 0,
  maxLiveLoadKPa: 30,
  occupancies: {
    office: {
      label: 'Office',
      liveKPa: 2.4, // PLACEHOLDER – needs engineer review
      description: 'Desks, people and light equipment.',
    },
    residential: {
      label: 'Residential',
      liveKPa: 1.9, // PLACEHOLDER – needs engineer review
      description: 'Homes: beds, sofas and household furniture.',
    },
    parking: {
      label: 'Parking',
      liveKPa: 2.4, // PLACEHOLDER – needs engineer review
      description: 'Passenger cars parked on the floor.',
    },
    storage: {
      label: 'Storage',
      liveKPa: 6.0, // PLACEHOLDER – needs engineer review
      description: 'Light stored goods, crates and shelves.',
    },
    custom: {
      label: 'Custom',
      liveKPa: 2.4, // PLACEHOLDER – needs engineer review
      description: 'Type your own live load.',
    },
  },
  /**
   * Values taken from published summaries of NSCP 2015 Table 205-1. Confirm
   * against the official code before relying on them.
   */
  sourceNote:
    'Values from published summaries of NSCP 2015 Table 205-1. Confirm against the official code.',
};

/** Slab tints used by the 3D scene and floor chips. Editable in the admin. */
export type OccupancyColors = {
  colorLight: string;
  colorDark: string;
};

export const OCCUPANCY_COLORS: Record<Occupancy, OccupancyColors> = {
  office: { colorLight: '#dbeafe', colorDark: '#1e3a5f' },
  residential: { colorLight: '#dcfce7', colorDark: '#14351f' },
  parking: { colorLight: '#e2e8f0', colorDark: '#1e293b' },
  storage: { colorLight: '#ebddc3', colorDark: '#3a2c14' },
  custom: { colorLight: '#f1f5f9', colorDark: '#1f2937' },
};

/**
 * Uses a material's floor framing is not expected to carry.
 *
 * Educational honesty, not a rule the engine enforces: the weights are counted
 * exactly as entered, and the UI marks the floor for an engineer's decision.
 * Wood framing is the one case in this set — heavy public uses on timber are
 * not typical construction, so Parking or Storage on a wood floor is flagged.
 */
export const INCOMPATIBLE_USES: Partial<Record<Occupancy, MaterialId[]>> = {
  parking: ['wood'],
  storage: ['wood'],
};

export type IncompatibleUses = Partial<Record<Occupancy, readonly MaterialId[]>>;

// ===========================================================================
// 3. GEOMETRY & UI LIMITS
// ===========================================================================

export type RangeAssumption = {
  min: number;
  max: number;
  step: number;
  default: number;
};

export type GeometryAssumption = {
  minFloors: number;
  maxFloors: number;
  floorHeightM: RangeAssumption;
  widthM: RangeAssumption;
  depthM: RangeAssumption;
};

export const GEOMETRY: GeometryAssumption = {
  minFloors: 1, // PLACEHOLDER – needs engineer review
  maxFloors: 20, // PLACEHOLDER – needs engineer review
  floorHeightM: { min: 2.2, max: 5.0, step: 0.1, default: 3.0 },
  widthM: { min: 4, max: 40, step: 0.5, default: 14 },
  depthM: { min: 4, max: 40, step: 0.5, default: 10 },
};

// ===========================================================================
// 4. SOLVER / NUMERICS
// ===========================================================================

export const SOLVER = {
  /** Integration timestep. The spec fixes this and requires dt <= T1/20. */
  dtS: 0.01, // PLACEHOLDER – needs engineer review
  /** Default simulation length. */
  defaultDurationS: 20,
  minDurationS: 5,
  maxDurationS: 60,
  /** Newmark-beta average-acceleration parameters (conditionally stable). */
  newmarkBeta: 0.25,
  newmarkGamma: 0.5,
  /** Rayleigh damping is calibrated to the damping ratio at these modes. */
  rayleighModes: [1, 2] as const,
  /** How many natural periods to report to the UI. */
  reportedModes: 3,
  /** Starting guess for a zero-displacement time history. */
  initialDisplacementM: 0,
  /** Phase 5 target: TS solver vs Python reference, percent error. */
  validationTolerancePct: 5,
} as const;

// ===========================================================================
// 5. GROUND MOTION
// ===========================================================================

export type GroundMotionAssumption = {
  pgaG: RangeAssumption;
  frequencyHz: RangeAssumption;
  gToMs2: number;
  defaultSeed: number;
  sampleDtS: number;
  taperDurationS: number;
  randomBandHz: { low: number; high: number };
  impulseDurationS: number;
};

export const GROUND_MOTION: GroundMotionAssumption = {
  /** PGA range offered in the UI, in g. */
  pgaG: { min: 0.05, max: 0.6, step: 0.01, default: 0.3 },
  frequencyHz: { min: 0.2, max: 5.0, step: 0.1, default: 1.4 },
  /** g -> m/s^2. Physical constant. */
  gToMs2: GRAVITY_MS2,
  /** Deterministic default seed for the random preset. */
  defaultSeed: 20240501,
  /** Fixed step for generating ground motion, independent of solver dt. */
  sampleDtS: 0.01,
  /** Seconds of taper at each end of a harmonic pulse, to avoid a shock. */
  taperDurationS: 0.5,
  /** Band limits for the random preset, in Hz. */
  randomBandHz: { low: 0.2, high: 4.0 },
  /** Impulse duration in seconds. */
  impulseDurationS: 0.15,
};

export const GROUND_MOTION_PRESETS: Record<
  GroundMotionPresetId,
  { readonly label: string; readonly description: string }
> = {
  harmonic: {
    label: 'Harmonic pulse',
    description: 'A smooth, repeating shake at one chosen frequency. Good for seeing resonance.',
  },
  random: {
    label: 'Random shaking',
    description: 'Band-limited random motion from a fixed seed, so every run is reproducible.',
  },
  impulse: {
    label: 'Single impulse',
    description:
      'One short sharp jolt, like a nearby shock. Shows how the building rings afterwards.',
  },
};

// ===========================================================================
// 5b. SITE: SOIL, FOUNDATION, FAULT DISTANCE, MAGNITUDE
// ===========================================================================

/*
 * SITE FACTORS
 *
 * The civil-engineering consultation named soil type, foundation type, fault
 * distance and earthquake magnitude as relevant to real assessment. The
 * client's revision asks for them in the interface, and notes that the
 * engineering adviser approved adding them on 7 October 2026.
 *
 * WHAT IS IMPLEMENTED, AND WHAT IS NOT
 *
 *   • Soil type multiplies the shaking the building receives, and scales how
 *     well each foundation kind is supported (shallow footings suffer most on
 *     weak soils; deep foundations bypass them).
 *   • Foundation type multiplies the story stiffness, after that soil scaling.
 *   • Fault distance and magnitude estimate a shaking strength the user can
 *     apply to the strength control. They never change the simulation
 *     silently.
 *
 * ⚠️  EVERY FACTOR BELOW IS A PLACEHOLDER PENDING ENGINEER REVIEW. They are
 * simple, monotonic stand-ins so the inputs visibly do something while the
 * adviser's real values are awaited. The app says so wherever they appear.
 */

export type SoilAssumption = {
  readonly label: string;
  readonly description: string;
  /** Multiplier on the ground shaking reaching the building. */
  readonly shakingFactor: number;
  /**
   * Multiplier this soil applies to a foundation's stiffness, per foundation
   * type. Weak surface soils soften a shallow foundation a lot and a deep
   * one much less, which is the soil–foundation interaction the revision
   * asks for. PLACEHOLDER – needs engineer review
   */
  readonly foundationFactors: Record<FoundationTypeId, number>;
};

export const SOIL_TYPES: Record<SoilTypeId, SoilAssumption> = {
  rock: {
    label: 'Rock',
    description: 'Hard ground. Shaking reaches the building almost unchanged.',
    shakingFactor: 1.0, // PLACEHOLDER – needs engineer review
    foundationFactors: { shallow: 1.0, deep: 1.1 }, // PLACEHOLDER – needs engineer review
  },
  gravel: {
    label: 'Gravel',
    description: 'Coarse, compacted granular soil. Firm under footings, shakes about like rock.',
    shakingFactor: 1.05, // PLACEHOLDER – needs engineer review
    foundationFactors: { shallow: 1.0, deep: 1.08 }, // PLACEHOLDER – needs engineer review
  },
  sand: {
    label: 'Sand',
    description: 'Loose to medium sand. Easy to water-log or liquefy, so shaking grows.',
    shakingFactor: 1.2, // PLACEHOLDER – needs engineer review
    foundationFactors: { shallow: 0.92, deep: 1.05 }, // PLACEHOLDER – needs engineer review
  },
  silt: {
    label: 'Silt',
    description: 'Fine, silky soil that holds water. Softer than sand, stronger than clay.',
    shakingFactor: 1.15, // PLACEHOLDER – needs engineer review
    foundationFactors: { shallow: 0.95, deep: 1.06 }, // PLACEHOLDER – needs engineer review
  },
  clay: {
    label: 'Clay',
    description: 'Soft, sticky clay. Shaking is amplified and a shallow footing moves with it.',
    shakingFactor: 1.35, // PLACEHOLDER – needs engineer review
    foundationFactors: { shallow: 0.85, deep: 1.0 }, // PLACEHOLDER – needs engineer review
  },
  organic: {
    label: 'Organic soil',
    description: 'Peat and topsoil full of decayed matter. The weakest ground a builder meets.',
    shakingFactor: 1.5, // PLACEHOLDER – needs engineer review
    foundationFactors: { shallow: 0.75, deep: 0.95 }, // PLACEHOLDER – needs engineer review
  },
};

export type FoundationAssumption = {
  readonly label: string;
  readonly description: string;
  /**
   * Multiplier on story stiffness relative to a shallow foundation on rock.
   * The soil under the building scales this further — see
   * `effectiveFoundationStiffnessFactor`.
   */
  readonly stiffnessFactor: number;
};

export const FOUNDATION_TYPES: Record<FoundationTypeId, FoundationAssumption> = {
  shallow: {
    label: 'Shallow foundation',
    description:
      'Footings and slabs resting near the surface, bearing on the soil just below. Its support depends strongly on that soil.',
    stiffnessFactor: 1.0, // PLACEHOLDER – needs engineer review
  },
  deep: {
    label: 'Deep foundation',
    description:
      'Piles or piers driven through the weak surface soils to firmer ground below, so the soil matters far less.',
    stiffnessFactor: 1.1, // PLACEHOLDER – needs engineer review
  },
};

/**
 * The stiffness multiplier a building actually gets: the foundation's own
 * factor scaled by how this soil carries that kind of foundation.
 *
 * Unknown ids (a record written before a rename that slipped past the schema
 * migration) fall back to the neutral rock/shallow pair rather than NaN —
 * the same defensive read the solver has always made for absent site fields.
 */
export function effectiveFoundationStiffnessFactor(
  soilType: SoilTypeId | string | undefined,
  foundationType: FoundationTypeId | string | undefined,
): number {
  const soil = SOIL_TYPES[soilType as SoilTypeId] ?? SOIL_TYPES.rock;
  const foundation =
    FOUNDATION_TYPES[foundationType as FoundationTypeId] ?? FOUNDATION_TYPES.shallow;
  const soilFactor = soil.foundationFactors?.[foundationType as FoundationTypeId] ?? 1;
  return foundation.stiffnessFactor * soilFactor;
}

export const SITE_DEFAULTS = {
  soilType: 'rock' as SoilTypeId,
  foundationType: 'shallow' as FoundationTypeId,
  faultDistanceKm: 10,
  magnitude: 6,
};

export const FAULT_DISTANCE_KM: RangeAssumption = { min: 0, max: 200, step: 1, default: 10 };
export const MAGNITUDE: RangeAssumption = { min: 3, max: 9, step: 0.1, default: 6 };

/**
 * A rough shaking strength from magnitude and distance, in g.
 *
 * PLACEHOLDER attenuation: it only needs to fall with distance and rise with
 * magnitude. The engineering adviser has not supplied a relation, so this is
 * offered as an estimate the user may apply, never as a silent override of the
 * strength control.
 */
export function estimatePgaG(magnitude: number, faultDistanceKm: number): number {
  const estimate = (0.02 * 10 ** (0.5 * magnitude)) / (Math.max(0, faultDistanceKm) + 10) ** 1.2;
  return Math.min(GROUND_MOTION.pgaG.max, Math.max(GROUND_MOTION.pgaG.min, estimate));
}

// ===========================================================================
// 6. VIEWPORT
// ===========================================================================

export type ViewportAssumption = {
  defaultExaggeration: number;
  minExaggeration: number;
  maxExaggeration: number;
  exaggerationStep: number;
  defaultGridDivisions: number;
  groundThicknessM: number;
};

export const VIEWPORT: ViewportAssumption = {
  defaultExaggeration: 20,
  minExaggeration: 1,
  maxExaggeration: 60,
  exaggerationStep: 1,
  defaultGridDivisions: 40,
  groundThicknessM: 0.6,
};

export let PLAYBACK_SPEEDS: readonly PlaybackSpeed[] = [0.25, 0.5, 1, 2];

export const PLAYBACK_DEFAULTS: { defaultSpeed: PlaybackSpeed; defaultLoop: boolean } = {
  defaultSpeed: 1,
  defaultLoop: true,
};

// ===========================================================================
// 7. STORAGE KEYS
// ===========================================================================

export const STORAGE_KEYS = {
  theme: 'quakestudio.theme',
  runs: 'quakestudio.runs',
  /*
   * Keeps the welcome gate from opening. The app NEVER writes this.
   *
   * The gate is shown on every visit - the client asked for it on every restart
   * and every refresh, the same as the tour - so remembering that someone
   * acknowledged it once would be remembering how not to do that.
   *
   * This exists for the things that legitimately want the workspace without it:
   * the end-to-end suite, which would otherwise tick a checkbox before every
   * test, and anyone embedding the tool where the disclaimer has already been
   * given. Storage being unavailable leaves it false, which shows the gate.
   */
  disclaimerSuppressed: 'quakestudio.disclaimerSuppressed',
  /*
   * Suppresses the guided tour. The app NEVER writes this.
   *
   * The tour shows on every visit now — the client wants a user to meet it each
   * time they open the app, not once and then never again. So there is nothing
   * for the app to remember, and a key called "tourCompleted" that it never sets
   * would be a lie to the next person reading it.
   *
   * It exists so automated checks can turn the tour off: the responsive audit,
   * the end-to-end specs and the component tests all need the plain workspace,
   * and the tour is an overlay across the whole app. Setting this key is how
   * they say "no tour, just the app".
   */
  tourSuppressed: 'quakestudio.tourSuppressed',

  /*
   * Where the user dragged the floating "How to use" button, as JSON.
   *
   * Written by the app - unlike `tourSuppressed`. A button a user has
   * deliberately put somewhere should still be there on the next visit, or
   * moving it is a chore that repeats itself every time the page loads.
   *
   * Always clamped to the current window on the way back in, because a spot
   * chosen on a desktop is off the edge of a phone.
   */
  tourButtonPos: 'quakestudio.tourButtonPos',
  appVersion: 'quakestudio.appVersion',
} as const;

// ===========================================================================
// 8. DEFAULT BUILDING
// ===========================================================================

/** Loads on first run, and is what the comparison "Copy from A" starts from. */
export const DEFAULT_BUILDING: DefaultBuildingContent = {
  id: 'default-5-story-concrete',
  name: '5-story concrete frame',
  floors: 5,
  floorHeightM: GEOMETRY.floorHeightM.default,
  widthM: GEOMETRY.widthM.default,
  depthM: GEOMETRY.depthM.default,
  material: 'concrete',
  frameType: 'moment',
};

export const DEFAULT_GROUND_MOTION: DefaultGroundMotionContent = {
  preset: 'harmonic',
  pgaG: GROUND_MOTION.pgaG.default,
  frequencyHz: GROUND_MOTION.frequencyHz.default,
  durationS: SOLVER.defaultDurationS,
  dt: SOLVER.dtS,
  seed: GROUND_MOTION.defaultSeed,
};

/* =========================================================================
   Saved content overlay
   -------------------------------------------------------------------------
   This runs when the module first loads, before any component or store reads
   the exported objects. A saved document therefore changes the engine inputs,
   labels and defaults on the next page load — without teaching every component
   to subscribe to a second source of truth.

   If the document is missing or invalid, every value stays exactly as compiled
   above. The admin repository performs the full-document validation before it
   writes, so this is a last line of defence rather than the main one.
   ========================================================================= */

export function applyEngineeringContent(content: EngineeringContent): void {
  const value = content;

  for (const id of MATERIAL_IDS) {
    Object.assign(MATERIALS[id], value.materials[id]);
  }
  for (const id of FRAME_TYPE_IDS) {
    Object.assign(FRAME_TYPES[id], value.frameTypes[id]);
  }
  /*
   * Site factors. Absent means an old document: the compiled defaults keep
   * running untouched, so a saved admin document from before this field did
   * not silently change how the engine shakes or stiffens anything.
   */
  if (value.site) {
    for (const id of SOIL_TYPE_IDS) {
      Object.assign(SOIL_TYPES[id], value.site.soilTypes[id]);
    }
    for (const id of FOUNDATION_TYPE_IDS) {
      Object.assign(FOUNDATION_TYPES[id], value.site.foundationTypes[id]);
    }
    Object.assign(SITE_DEFAULTS, value.site.defaults);
    Object.assign(FAULT_DISTANCE_KM, value.site.faultDistanceKm);
    Object.assign(MAGNITUDE, value.site.magnitude);
  }
  for (const id of OCCUPANCY_IDS) {
    Object.assign(LOAD_ASSUMPTIONS.occupancies[id], {
      label: value.occupancies[id].label,
      liveKPa: value.occupancies[id].liveKPa,
      description: value.occupancies[id].description,
    });
    Object.assign(OCCUPANCY_COLORS[id], {
      colorLight: value.occupancies[id].colorLight,
      colorDark: value.occupancies[id].colorDark,
    });
  }

  Object.assign(LOAD_ASSUMPTIONS, {
    codeBasis: value.loadAssumptions.codeBasis,
    gravityMs2: value.loadAssumptions.gravityMs2,
    defaultDeadLoadKPa: value.loadAssumptions.defaultDeadLoadKPa,
    liveLoadParticipation: value.loadAssumptions.liveLoadParticipation,
    minDeadLoadKPa: value.loadAssumptions.minDeadLoadKPa,
    maxDeadLoadKPa: value.loadAssumptions.maxDeadLoadKPa,
    minLiveLoadKPa: value.loadAssumptions.minLiveLoadKPa,
    maxLiveLoadKPa: value.loadAssumptions.maxLiveLoadKPa,
    sourceNote: value.loadAssumptions.sourceNote,
  });

  for (const key of Object.keys(INCOMPATIBLE_USES) as Occupancy[]) {
    delete INCOMPATIBLE_USES[key];
  }
  for (const [occupancy, materials] of Object.entries(value.incompatibleUses)) {
    if (materials) INCOMPATIBLE_USES[occupancy as Occupancy] = [...materials];
  }

  Object.assign(GEOMETRY, {
    minFloors: value.geometry.minFloors,
    maxFloors: value.geometry.maxFloors,
  });
  Object.assign(GEOMETRY.floorHeightM, value.geometry.floorHeightM);
  Object.assign(GEOMETRY.widthM, value.geometry.widthM);
  Object.assign(GEOMETRY.depthM, value.geometry.depthM);

  Object.assign(GROUND_MOTION.pgaG, value.groundMotion.pgaG);
  Object.assign(GROUND_MOTION.frequencyHz, value.groundMotion.frequencyHz);
  Object.assign(GROUND_MOTION.randomBandHz, value.groundMotion.randomBandHz);
  Object.assign(GROUND_MOTION, {
    defaultSeed: value.groundMotion.defaultSeed,
    sampleDtS: value.groundMotion.sampleDtS,
    taperDurationS: value.groundMotion.taperDurationS,
    impulseDurationS: value.groundMotion.impulseDurationS,
  });

  Object.assign(VIEWPORT, value.viewport);

  PLAYBACK_SPEEDS = [...value.playback.speeds];
  PLAYBACK_DEFAULTS.defaultSpeed = value.playback.defaultSpeed;
  PLAYBACK_DEFAULTS.defaultLoop = value.playback.defaultLoop;

  Object.assign(DEFAULT_BUILDING, value.defaultBuilding);
  Object.assign(DEFAULT_GROUND_MOTION, value.defaultGroundMotion);
  for (const id of GROUND_MOTION_PRESET_IDS) {
    Object.assign(GROUND_MOTION_PRESETS[id], value.groundMotionPresets[id]);
  }
}
