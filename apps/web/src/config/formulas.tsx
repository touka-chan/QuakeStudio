import type { ReactNode } from 'react';

import { Frac, MathExpr, Sub, Sup, V } from '@/components/math/MathText';

/* =========================================================================
   Formula catalogue
   -------------------------------------------------------------------------
   Every formula the engine actually uses, in one place, each with a
   one-sentence meaning and a line naming its symbols. It is the source for
   two surfaces:

     • the ⓘ on a result card (which formula produced that number), and
     • the Formulas tab of About & assumptions, which the client asked for so
       a statistician can verify the math and a civil engineer can review it.

   Keeping one list means the tooltip and the reference page cannot disagree.

   The renderings are drawn with the primitives in components/math/MathText:
   real fractions, subscripts and italic variables, not code-like text. If a
   formula changes in the engine, it changes here too.
   ========================================================================= */

export type FormulaGroup =
  'Loads and weight' | 'Building and response' | 'Dynamics' | 'Ground motion';

export type FormulaEntry = {
  id: string;
  name: string;
  group: FormulaGroup;
  /** One sentence: what the formula means, in plain language. */
  definition: string;
  /** What each symbol stands for, so the formula can be read and checked. */
  symbols: string;
  /** The formula itself, drawn with the math primitives. */
  render: () => ReactNode;
};

export const FORMULA_GROUPS: readonly FormulaGroup[] = [
  'Loads and weight',
  'Building and response',
  'Dynamics',
  'Ground motion',
];

export const FORMULAS: readonly FormulaEntry[] = [
  {
    id: 'floor-area',
    name: 'Floor area',
    group: 'Loads and weight',
    definition: 'The plan area of one floor: building width times depth.',
    symbols: 'A = floor area (m²) · b = width (m) · d = depth (m)',
    render: () => (
      <>
        <V>A</V> = <V>b</V> · <V>d</V>
      </>
    ),
  },
  {
    id: 'floor-weight',
    name: 'Floor earthquake weight',
    group: 'Loads and weight',
    definition:
      'Each floor’s weight is its area times its dead load plus the counted share (ψ) of its live load.',
    symbols:
      'Wᵢ = floor weight (kN) · DLᵢ = dead load (kPa) · LLᵢ = live load (kPa) · ψ = counted share of live load · A = floor area (m²)',
    render: () => (
      <>
        <V>W</V>
        <Sub>i</Sub> = (<V>DL</V>
        <Sub>i</Sub> + <V>ψ</V> · <V>LL</V>
        <Sub>i</Sub>) · <V>A</V>
      </>
    ),
  },
  {
    id: 'floor-mass',
    name: 'Floor mass',
    group: 'Loads and weight',
    definition:
      'Turns a floor’s weight in kilonewtons into mass in kilograms, using gravity g = 9.80665 m/s².',
    symbols: 'mᵢ = floor mass (kg) · Wᵢ = floor weight (kN) · g = gravity, 9.80665 m/s²',
    render: () => (
      <>
        <V>m</V>
        <Sub>i</Sub> ={' '}
        <Frac
          num={
            <>
              <V>W</V>
              <Sub>i</Sub> · 1000
            </>
          }
          den={<V>g</V>}
        />
      </>
    ),
  },
  {
    id: 'bare-floor-weight',
    name: 'Bare floor weight (loads off)',
    group: 'Loads and weight',
    definition:
      'When floor loads are switched off, a floor weighs its material’s bare mass per area q_bare times area times gravity.',
    symbols: 'q_bare = bare mass per area (kg/m²) · A = floor area (m²) · g = gravity (m/s²)',
    render: () => (
      <>
        <V>W</V>
        <Sub>i</Sub> ={' '}
        <Frac
          num={
            <>
              <V>q</V>
              <Sub>bare</Sub> · <V>A</V> · <V>g</V>
            </>
          }
          den="1000"
        />
      </>
    ),
  },
  {
    id: 'empirical-period',
    name: 'Empirical period',
    group: 'Building and response',
    definition:
      'An estimate of the fundamental period from total height H, with material coefficients Ct and x.',
    symbols:
      'T₁ = fundamental period (s) · H = total height (m) · Ct and x = material coefficients',
    render: () => (
      <>
        <V>T</V>
        <Sub>1</Sub> = <V>C</V>
        <Sub>t</Sub> · <V>H</V>
        <Sup>x</Sup>
      </>
    ),
  },
  {
    id: 'circular-frequency',
    name: 'Circular frequency',
    group: 'Building and response',
    definition: 'Converts a period into angular frequency, in radians per second.',
    symbols: 'ω = circular frequency (rad/s) · T = period (s)',
    render: () => (
      <>
        <V>ω</V> = <Frac num="2π" den={<V>T</V>} />
      </>
    ),
  },
  {
    id: 'fundamental-period',
    name: 'Fundamental period',
    group: 'Building and response',
    definition:
      'The period of the first mode: the time for one full sway at the building’s lowest natural frequency.',
    symbols: 'T₁ = natural period of the first mode (s) · ω₁ = its circular frequency (rad/s)',
    render: () => (
      <>
        <V>T</V>
        <Sub>1</Sub> ={' '}
        <Frac
          num="2π"
          den={
            <>
              <V>ω</V>
              <Sub>1</Sub>
            </>
          }
        />
      </>
    ),
  },
  {
    id: 'story-stiffness',
    name: 'Story stiffness',
    group: 'Building and response',
    definition:
      'The stiffness that makes a uniform shear building of N floors reach its target period, solved from the closed-form first mode.',
    symbols:
      'k = story stiffness (N/m) · m_ref = reference floor mass (kg) · ω₁ = target circular frequency (rad/s) · N = number of floors',
    render: () => (
      <>
        <V>k</V> ={' '}
        <Frac
          num={
            <>
              <V>m</V>
              <Sub>ref</Sub> · <V>ω</V>
              <Sub>1</Sub>
              <Sup>2</Sup>
            </>
          }
          den={
            <>
              4 sin<Sup>2</Sup>(<Frac num="π" den="2(2N + 1)" />)
            </>
          }
        />
      </>
    ),
  },
  {
    id: 'foundation-stiffness',
    name: 'Foundation stiffness',
    group: 'Building and response',
    definition:
      'The foundation type multiplies the calibrated story stiffness, the same way the frame type does. The soil under the building scales it further: a shallow foundation on clay is softer than on rock, while a deep foundation largely escapes the surface soil.',
    symbols:
      'k_used = stiffness the solver uses · f_frame, f_foundation = foundation/frame multipliers · f_soil-foundation = soil pairing factor',

    render: () => (
      <>
        <V>k</V>
        <Sub>used</Sub> = <V>k</V>
        <Sub>calibrated</Sub> · <V>f</V>
        <Sub>frame</Sub> · <V>f</V>
        <Sub>foundation</Sub> · <V>f</V>
        <Sub>soil</Sub>
      </>
    ),
  },
  {
    id: 'peak-displacement',
    name: 'Peak displacement',
    group: 'Building and response',
    definition:
      'The largest sideways movement of any floor at any moment, measured relative to the ground.',
    symbols: 'δmax = largest floor displacement · uᵢ(t) = displacement of floor i at time t',
    render: () => (
      <>
        <V>δ</V>
        <Sub>max</Sub> = max
        <Sub>i, t</Sub> |<V>u</V>
        <Sub>i</Sub>(<V>t</V>)|
      </>
    ),
  },
  {
    id: 'story-drift',
    name: 'Story drift ratio',
    group: 'Building and response',
    definition:
      'One story’s drift as a fraction of its height: the difference between a floor’s peak displacement and the floor below’s, divided by story height h.',
    symbols: 'Δᵢ = drift ratio of story i · δᵢ = peak displacement of floor i · h = story height',
    render: () => (
      <>
        <V>Δ</V>
        <Sub>i</Sub> ={' '}
        <Frac
          num={
            <>
              <V>δ</V>
              <Sub>i</Sub> − <V>δ</V>
              <Sub>i−1</Sub>
            </>
          }
          den={<V>h</V>}
        />
      </>
    ),
  },
  {
    id: 'max-drift',
    name: 'Maximum story drift',
    group: 'Building and response',
    definition:
      'The largest drift ratio over all stories; the story that reaches it is the one reported as worst.',
    symbols: 'Δmax = largest drift ratio · Δᵢ = drift ratio of story i',
    render: () => (
      <>
        <V>Δ</V>
        <Sub>max</Sub> = max
        <Sub>i</Sub> |<V>Δ</V>
        <Sub>i</Sub>|
      </>
    ),
  },
  {
    id: 'equation-of-motion',
    name: 'Equation of motion',
    group: 'Dynamics',
    definition:
      'Newton’s second law for the floor masses: inertia plus damping plus stiffness equals the earthquake’s effective force.',
    symbols:
      'M = mass matrix · C = damping matrix · K = stiffness matrix · u = floor displacement · a_g = ground acceleration',
    render: () => (
      <>
        <V>M</V>
        <V>ü</V> + <V>C</V>
        <V>u̇</V> + <V>K</V>
        <V>u</V> = −<V>M</V>
        <V>1</V>
        <V>a</V>
        <Sub>g</Sub>(<V>t</V>)
      </>
    ),
  },
  {
    id: 'rayleigh-damping',
    name: 'Rayleigh damping',
    group: 'Dynamics',
    definition:
      'Damping is built from mass and stiffness with two coefficients, fitted so modes 1 and 2 have the material’s damping ratio ζ.',
    symbols:
      'ζ = damping ratio · ω = circular frequency (rad/s) · a₀, a₁ = Rayleigh coefficients · ω₁, ω₂ = first two natural frequencies',
    render: () => (
      <>
        <V>ζ</V>(<V>ω</V>) ={' '}
        <Frac
          num={
            <>
              <V>a</V>
              <Sub>0</Sub>
            </>
          }
          den={
            <>
              2<V>ω</V>
            </>
          }
        />{' '}
        +{' '}
        <Frac
          num={
            <>
              <V>a</V>
              <Sub>1</Sub>
              <V>ω</V>
            </>
          }
          den="2"
        />
        <br />
        <V>a</V>
        <Sub>0</Sub> ={' '}
        <Frac
          num={
            <>
              2<V>ζ</V>
              <V>ω</V>
              <Sub>1</Sub>
              <V>ω</V>
              <Sub>2</Sub>
            </>
          }
          den={
            <>
              <V>ω</V>
              <Sub>1</Sub> + <V>ω</V>
              <Sub>2</Sub>
            </>
          }
        />
        <span className="mx-3" />
        <V>a</V>
        <Sub>1</Sub> ={' '}
        <Frac
          num={
            <>
              2<V>ζ</V>
            </>
          }
          den={
            <>
              <V>ω</V>
              <Sub>1</Sub> + <V>ω</V>
              <Sub>2</Sub>
            </>
          }
        />
      </>
    ),
  },
  {
    id: 'ground-motion-scaling',
    name: 'Ground motion scaling',
    group: 'Ground motion',
    definition:
      'The synthetic record is scaled so that its peak equals the chosen shaking strength exactly.',
    symbols:
      'a_g(t) = scaled ground acceleration · PGA = requested strength (g) · a₀(t) = raw record',
    render: () => (
      <>
        <V>a</V>
        <Sub>g</Sub>(<V>t</V>) ={' '}
        <Frac
          num={
            <>
              <V>PGA</V> · <V>g</V>
            </>
          }
          den={
            <>
              max |<V>a</V>
              <Sub>0</Sub>(<V>t</V>)|
            </>
          }
        />{' '}
        · <V>a</V>
        <Sub>0</Sub>(<V>t</V>)
      </>
    ),
  },
  {
    id: 'site-amplification',
    name: 'Site amplification',
    group: 'Ground motion',
    definition:
      'The soil type multiplies the shaking the building feels: a placeholder site factor, not a full soil model.',
    symbols:
      'a_eff = shaking the building feels · a_g = generated ground motion · S_soil = soil multiplier',
    render: () => (
      <>
        <V>a</V>
        <Sub>eff</Sub>(<V>t</V>) = <V>a</V>
        <Sub>g</Sub>(<V>t</V>) · <V>S</V>
        <Sub>soil</Sub>
      </>
    ),
  },
  {
    id: 'magnitude-estimate',
    name: 'Magnitude–distance estimate',
    group: 'Ground motion',
    definition:
      'A rough shaking strength offered to the user from magnitude M and fault distance R; it never changes the motion by itself.',
    symbols: 'PGA_est = estimated strength (g) · M = magnitude · R = fault distance (km)',
    render: () => (
      <>
        <V>PGA</V>
        <Sub>est</Sub> ={' '}
        <Frac
          num={
            <>
              0.02 · 10
              <Sup>
                0.5<V>M</V>
              </Sup>
            </>
          }
          den={
            <>
              (<V>R</V> + 10)<Sup>1.2</Sup>
            </>
          }
        />
      </>
    ),
  },
];

/** Look one formula up by id, e.g. from a result card. */
export function formulaById(id: string): FormulaEntry | undefined {
  return FORMULAS.find((formula) => formula.id === id);
}

/** A formula rendered on its own line, for lists. */
export function FormulaLine({ formula }: { formula: FormulaEntry }) {
  return <MathExpr block>{formula.render()}</MathExpr>;
}
