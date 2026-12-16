# Engineering assumptions

> **Status: every value below is a PLACEHOLDER.**
> QuakeStudio is an educational simulation. It does not assess the safety of any
> real structure. Each row needs a decision and a source from the engineering
> adviser before any result is meaningful.

All numbers live in one place: [`apps/web/src/config/engineeringAssumptions.ts`](../apps/web/src/config/engineeringAssumptions.ts).
Nothing here is duplicated into components, stores, or the solver. Change it
there and the app follows.

---

## 1. Review checklist

> **An adviser should start with [`review-packet.md`](./review-packet.md).** This
> table is the complete record; the packet is the same content arranged as a
> review that can be worked through in order, with the open questions stated as
> questions.

| # | Assumption | Current value | Decision | Source / rationale |
|---|---|---|---|---|
| 1.1 | Floor live load — office | 2.4 kPa | ☐ | Published summary of NSCP 2015 Table 205-1; confirm against the code |
| 1.2 | Floor live load — residential | 1.9 kPa | ☐ | Same table; confirm |
| 1.3 | Floor live load — parking | 2.4 kPa | ☐ | Same table; confirm |
| 1.4 | Floor live load — storage | 6.0 kPa | ☐ | Same table; confirm |
| 1.5 | Floor live load — custom | user-entered, preset 2.4 kPa | ☐ | The picker allows any value; interface, not an assumption |
| 1.6 | Floor dead load (slab, finishes, services) | 4.8 kPa default, editable per floor | ☐ | **Needs a real figure** — estimate |
| 1.7 | Live-load participation `ψ` | 0.25 for every use | ☐ | **Needs review** — real use has subcategories (eg. 0.5 where partitions apply); a single flat value is deliberate for now, see §5a |
| 1.8 | Bare floor mass (used when a building's floor loads are OFF) | concrete 600, steel 400, composite 500, wood 250 kg/m² | ☐ | **Restored placeholder** — the mass-per-area figure parked when floor loads were added, now revived for the loads-off basis only; needs a real structural estimate — §5b |
| 1.9 | Use–material compatibility flag | parking or storage on a wood floor: flagged for review, still allowed | ☐ | A review flag, not an engine rule; red stays reserved for interface errors — §5b |
| 2.1 | Damping ratio — concrete | 5% | ☐ | Within the spec's 2–5% range |
| 2.2 | Damping ratio — steel | 2% | ☐ | Typically the least damped |
| 2.3 | Damping ratio — composite | 3% | ☐ | |
| 2.4 | Damping ratio — wood | 5% | ☐ | Typically the most damped |
| 3.1 | Braced-frame stiffness factor | 2.0× moment frame | ☐ | Literature suggests ~1.8–2.2×; confirm |
| 4.1 | Period coefficients `Ct`, `x` | 0.072, 0.8 (all materials) | ☐ | **Same values for all four materials is almost certainly wrong** — see §5, and Group 2a of the review packet |
| 5.1 | Model type | Linear-elastic shear building, 1 direction (X) | ☐ | Confirm this simplification is acceptable for the teaching goal — Group 2c of the review packet |
| 6.1 | Integration timestep `dt` | 0.01 s | ☐ | Spec-fixed; must satisfy `dt ≤ T₁/20` |
| 7.1 | Rayleigh damping calibration | Modes 1 and 2 | ☐ | Standard choice; confirm |
| 8.1 | Solver vs Python reference tolerance | ≤ 5% | ☐ | **Superseded** — validation runs at 1e-6, not 5%; see §9 |
| 9.1 | Drift colour band thresholds | 0.10 %, 0.20 %, 0.35 %, 0.50 % | ☐ | **Measured and unusable as they stand** — 74 % of runs land in the top band. Recommendation and distribution in §7a and Group 3a of the review packet |
| 10.1 | Building series colours (A–D) | `#0072B2` / `#C46A00` / `#3D8B00` / `#9B5DE5` | ☐ | **Changed from the client spec** — the amber `#E69F00` scored 2.25:1 on the light surface, below the 3:1 non-text minimum. All four now clear 3:1 on both surfaces and sit at least 45° apart in hue — §8a |
| 11.1 | Comparison change column | `% change from A` | ☐ | Product decision — §8a |
| 12.1 | localStorage fallback may thin history | thinned, peaks exact | ☐ | **Acceptable? — §8a**, and Group 4 of the review packet |
| 13.1 | Soil shaking multiplier | rock 1.0×, gravel 1.05×, sand 1.20×, silt 1.15×, clay 1.35×, organic 1.50× | ☐ | **Placeholder** — the client's revision notes the adviser approved adding the inputs (7 Oct 2026) and named the six soil classes; the factors themselves still need the adviser's values — §5c |
| 13.2 | Foundation stiffness multiplier, incl. soil pairing | shallow 1.0×, deep 1.1× on rock; soil pairings shallow: rock 1.0, gravel 1.0, sand 0.92, silt 0.95, clay 0.85, organic 0.75 — deep: 1.10, 1.08, 1.05, 1.06, 1.00, 0.95 | ☐ | **Placeholder** — effective multiplier is foundation base × soil pairing, so a shallow footing on clay/organic is softer than on rock while a deep foundation largely ignores the surface soil — §5c |
| 13.3 | Magnitude–distance shaking estimate | `0.02·10^(0.5M)/(R+10)^1.2` g | ☐ | **Placeholder attenuation** — only suggests a strength the user may apply; it never changes the motion silently — §5c |

---

## 2. Model

A regular multistory **linear-elastic shear building** with lumped mass per
floor, story stiffness between floors, and viscous damping. One horizontal
direction. Mass is no longer taken from the material: each floor weighs what
its use says it weighs.

A floor's **counted earthquake weight** is its dead load plus the counted share
of its live load:

```
W_i = ( DL_i + ψ · LL_i ) × A      (kN, with A = plan area in m²)
m_i = W_i · 1000 / g               (kg, g = 9.80665 m/s²)
```

`DL` starts at 4.8 kPa and is editable per floor; `LL` comes from the floor's
use (office 2.4, residential 1.9, parking 2.4, storage 6.0 kPa, or a custom
value); `ψ` (live-load participation) is 0.25 and editable per floor in the
UI's counts. The counted figure is what appears in the floor list and in the
Weight-summary table, and there is a §5a below on what `ψ` hides.

**A building can also be simulated with its floor loads switched off**
(per-building switch, §5b). Off means the occupancy story above is not counted
at all: every floor then weighs its material's bare floor mass times its area,
`W_i = m_bare × A × g / 1000`. The load rows are kept and restored when the
switch goes back on.

```
M·ü + C·u̇ + K·u = −M·1·a_g(t)
```

| Symbol | Meaning |
|---|---|
| `u` | Floor displacement relative to the ground (N × 1) |
| `M` | Diagonal matrix of floor masses |
| `K` | Tridiagonal shear-building stiffness matrix from story stiffnesses `k_i` |
| `C` | Rayleigh damping, calibrated to ζ at modes 1 and 2 |
| `a_g(t)` | Ground acceleration input |

Integration is **Newmark-β, average acceleration** (β = ¼, γ = ½) at a fixed
`dt = 0.01 s`. This is unconditionally stable and does not damp high-frequency
response, which is the right trade for a short educational run.

### Known simplifications

Each of these is a deliberate MVP boundary, not an oversight:

- No torsion, no two-direction motion
- Site effects are a single placeholder amplification factor per soil type, not soil–structure interaction
- No nonlinear behaviour — the model stays elastic at any displacement
- No foundation flexibility; the base stays fixed, with a placeholder stiffness multiplier by foundation type
- No vertical motion

---

## 3. Deriving story stiffness from the period

The spec asks for a fundamental period from the empirical relationship

```
T₁ ≈ Ct · H^x        (H = total building height in metres)
```

and then for story stiffnesses that actually produce that period. For a uniform
shear building — `N` floors, each of mass `m`, joined by equal story stiffness
`k` — the first natural frequency is known in closed form:

```
ω₁ = 2·√(k/m) · sin( π / (2(2N + 1)) )
```

Solving for `k`:

```
k = m · ω₁² / ( 4 · sin²( π / (2(2N + 1)) ) )
```

where `ω₁ = 2π / T₁`.

The derivation is included so the reviewer can check the algebra rather than
take it on trust. The frame type then scales the result:

```
k_effective = k · stiffnessFactor        (moment 1.0, braced ≈ 2.0)
```

**Open question for the adviser:** scaling stiffness by a constant factor after
the period has been targeted means a braced frame ends up with a *shorter*
period than the `Ct·H^x` formula predicted. That is intended — it is what makes
a braced frame stiffer — but it means `Ct` and `x` effectively describe the
moment-frame case only. Confirm that framing.

---

## 4. Ground motion

Three **synthetic** presets, chosen so there are no licensing questions:

| Preset | Construction |
|---|---|
| Harmonic pulse | Sine wave at the user's frequency, with a taper at each end to avoid a shock |
| Random | Band-limited (0.2–4.0 Hz) noise from a **fixed seed**, so runs are reproducible |
| Impulse | A single short jolt (~0.15 s) |

PGA scales the output to the requested value in `g`. Real recorded motions can
be imported as JSON later; the presets keep the MVP self-contained.

---

## 5. Known weakness: one material-independent period formula

Rows 4.1 in the checklist flag this deliberately. Using `Ct = 0.072, x = 0.8`
for all four materials is a convenience, not a finding — real empirical
coefficients depend on the lateral system (moment vs braced) more than on the
deck material. **This is the single assumption most likely to be wrong**, and
it is the one to fix first.

## 5a. What a single `ψ` hides

The counting rule `DL + ψ·LL` uses one participation value, 0.25, for every
use. Real provisions count the live load differently by occupancy class —
storage and partitioned floors, in particular, count a much larger share — so
the flat value is a simplification, and storage floors (6.0 kPa) are the one
where the difference bites hardest.

The package it ships in: `ψ` is editable per floor, so an instructor can turn
it up on a storage row without the code pretending to enforce a rule. What the
adviser should confirm is whether per-use participation (from the provisions
themselves, the same review pass as the live loads) should replace the flat
default, or whether a single adjustable value is the honest teaching version.

## 5b. The bare structure — what "floor loads off" means

A building can be simulated **without its floor loads counted**, per building.
This exists so the load story can be split cleanly in two: first "what the
structure weighs", then "what the use adds". OFF cannot mean *massless* — the
eigenproblem divides by the square root of mass — so OFF has a defined
replacement basis:

| Material | Bare floor mass (kg/m²) | Basis per floor = mass × plan area |
|---|---|---|
| Concrete | 600 | placeholder — needs engineer review |
| Steel | 400 | placeholder — needs engineer review |
| Composite | 500 | placeholder — needs engineer review |
| Wood | 250 | placeholder — needs engineer review |

These figures bridge the two stories: they are the same
mass-per-area placeholders the floor-loads feature parked, revived ONLY for the
loads-off basis. A dead-load of "the floor itself" still exists inside the
loads-on story; OFF does not consult it. Stiffness stays calibrated from the
reference building either way — loads (or their absence) change mass only.

The switch is per building, travels with saved runs and exports
(`loadsEnabled`, absent = on, so older files read as they always did), and the
derived displays say which basis they are reporting: the weight panel marks
itself "Bare structure" and reports the counted-live tile as "not counted"
rather than inventing a share; the CSV export labels the section and prints
the bare-basis mass; the comparison table's live-share column reads
"0 % (loads off)" on a bare side.

### Compatibility flags (a review note, not a rule)

| Use | Material | What happens |
|---|---|---|
| Parking or Storage | Wood | The floor is marked for an engineer's decision (list chip + editor note). The load still counts exactly as entered. |

Heavy public use on timber is not typical construction, and the point of the
app is honest numbers, not gatekeeping: red stays reserved for interface
errors, so the flag is amber and informative. The map lives in
`INCOMPATIBLE_USES` and is exported to the reference constants so any future
review tooling reads the same list. What the adviser should confirm is whether
more pairs belong here (and whether storage on light-gauge steel should join).

---

## 5c. Site factors — soil, foundation, fault distance, magnitude

The civil-engineering consultation named these as relevant to real assessment,
and the client's revision asks for them in the interface. The revision also
records that the adviser approved adding them at a meeting on 7 October 2026.
Approval to ADD them is not the same as approved VALUES: every factor below is
a placeholder and is listed for review in §1 (rows 13.1–13.3).

What each one does:

| Input | Where | What it does in the model |
|---|---|---|
| Soil type | Building tab | Multiplies the ground motion the building feels (`a_eff = a_g · S_soil`), and scales how well each foundation kind is supported. Six classes (revision 13): rock, gravel, sand, silt, clay, organic. |
| Foundation | Building tab | Multiplies the calibrated story stiffness (`k = k_cal · f_frame · f_foundation · f_soil-foundation`). Two kinds (revision 14): shallow and deep. The soil pairing is what makes the same shallow footing softer on clay than on rock. |
| Fault distance | Site & ground | With magnitude, only produces an estimate of shaking strength. |
| Magnitude | Site & ground | Recorded with the run; feeds the same estimate. |

Fault distance and magnitude **never change the motion silently**. The app
shows the estimate and offers a button to apply it to the strength slider; the
slider remains the one input the solver reads. That is deliberate: the
attenuation relation is invented placeholder math, and an invented number must
not look like a computed result.

Backwards compatibility: all four fields are optional on the stored records.
Absent means the neutral default (rock, shallow foundation), so a run saved
before the fields existed replays exactly as recorded. Runs and content
documents saved with the previous classes (Rock/Stiff/Soft;
Spread/Mat/Pile) are migrated at the validation boundary —
stiff → silt, soft → clay, spread/mat → shallow, pile → deep — so old
records still parse after the revision 13/14 rename.

Open questions for the adviser:

1. What are the real site factors per soil class (and the soil×foundation
   pairings added in revision 14)?
2. What should foundation type change — stiffness, damping, or base fixity?
3. Is a magnitude–distance attenuation relation wanted at all, and if so,
   which one? If not, the two inputs should be removed rather than left as a
   suggestion.

---

## 6. What students are and are not shown

Shown: peak floor displacement, max interstory drift ratio, displacement vs
time, the first three natural periods, and a full CSV export.

Not shown, by design: damage, failure, collapse, safety factors, or any
verdict. Red is reserved for errors in the interface — never for "a bad
result" — so that the tone stays calm and scientific rather than alarming.

---

## 7a. Drift colour bands — measured, and awaiting sign-off

The five-band drift scale splits at 0.10 %, 0.20 %, 0.35 % and 0.50 %
(`src/lib/driftScale.ts`). Those thresholds were chosen before the engine ran at
all. **Measured against the engine that ships, the scale does not work**: 74 %
of all runs land in the single top band, and the default 5-storey concrete
building reads "Very large" at every shaking intensity from 0.10 g upward —
including the app's own default of 0.3 g.

### The measurement

`npm run analysis:drift` runs the shipping `simulate()` over all 7 building
templates at 12 shaking intensities (0.05 g to the app's maximum of 0.6 g) —
84 runs, all through the same function the app calls, not a re-implementation.
The intensity range deliberately stops at the app's own maximum: bands tuned to
values a student cannot produce would answer a question nobody asked.

| Statistic | Peak interstory drift ratio |
| --- | --- |
| min | 0.065 % |
| p10 | 0.262 % |
| p25 | 0.461 % |
| median | 0.917 % |
| p75 | 1.884 % |
| p90 | 3.392 % |
| p99 | 5.183 % |
| max | 5.568 % |

The spread matters as much as the numbers: **p90 is 12.9x p10**. Drift is
roughly log-distributed across the range the app can produce, which is why a
linear set of thresholds cannot divide it evenly.

### How the candidates spread the same 84 runs

| Scale | Cuts (%) | Band 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- | --- |
| **current** | 0.10 / 0.20 / 0.35 / 0.50 | 2 % | 6 % | 10 % | 8 % | **74 %** |
| even-spread | 0.50 / 1.00 / 1.50 / 2.00 | 26 % | 30 % | 12 % | 8 % | 24 % |
| **log (recommended)** | 0.25 / 0.50 / 1.00 / 2.00 | 10 % | 17 % | 30 % | 20 % | 24 % |

### Recommendation: the logarithmic scale

0.25 %, 0.50 %, 1.00 %, 2.00 %, open-ended.

- It is the only candidate where **no band swallows the data**. The current
  scale puts nearly three quarters of every run in one colour.
- The halving ratio matches the 12.9x spread the model actually produces, so
  the bands grow with the quantity rather than against it.
- It keeps the existing non-judgemental wording (very small → very large) and
  the open-ended top band, so an extreme case still renders and nothing in the
  legend implies a verdict.
- At the app's default 0.3 g the 5-storey building would read "Large" instead
  of "Very large", which is a far more useful thing to show someone on their
  first run.

Even the recommended scale puts the gentlest shaking in band 3 rather than
band 1, which is worth checking against expectation: at 0.05 g the default
building already drifts 0.314 %. That may be a property of the placeholder
material stiffness rather than of the bands, and is exactly why the stiffness
values need review before the bands are finalised — the two interact.

### Status

**Unchanged in the app, deliberately.** The bands still ship as placeholders.
This section supplies the data that was missing from the previous version, so
the review is a decision between two specific scales rather than a request to
invent numbers. It does not settle the question: band wording is a reading
decision as much as a numerical one, and whether these thresholds are
appropriate depends on stiffness coefficients that are themselves placeholders.
Please confirm the scale and the wording.
## 8. Design decisions taken in Phase 0

Not engineering assumptions — product and accessibility decisions, recorded so
they are not mistaken for mistakes later.

### Two colours deviate from the spec, both for WCAG AA

The spec commits the project to WCAG AA. Two specified pairs fall short, so
`tokens.css` adds a corrected token alongside the spec value rather than
silently overwriting it. `apps/web/tests/unit/contrast.test.ts` enforces this
and will fail if anyone reverts either.

| Issue | Spec value | Measured | Fix | Measured |
|---|---|---|---|---|
| Muted text on tinted surfaces | `--text-muted` `#64748B` on `--surface-2` `#F1F5F9` | **4.34:1 — fails AA** | new `--text-muted-strong` `#5B6B80` | **4.97:1** ✅ |
| Disclaimer text on the warning band | `--warning` `#B45309` on `#FEF3C7` | **4.51:1 — passes with no margin** at 13px | `--warning-text` → `--accent-yellow-text` `#854D0E` | **6.15:1** ✅ |

The second one is the larger change in *use*, not in value: the disclaimer badge
is text on a yellow band, and `--accent-yellow-text` is the token the spec
already defines for exactly that case. `--warning` itself is untouched and is
still the correct colour for warning *borders and icons*.

Dark theme needed no changes — both pairs already cleared AA comfortably.

### Other decisions

- **Theme follows the OS** by default; an explicit light/dark choice overrides
  and persists. Applied by an inline script in `index.html` before first paint,
  so there is no flash of the wrong theme.
- **Data-visualisation colours do not change between themes.** Hue carries
  meaning in the drift scale and the building series, so shifting it with the theme
  would be a lie about the data. The one exception is building A's blue, which
  needs a lighter shade to stay visible on the dark surface.
- **shadcn/ui variables are aliases, not a second palette.** `--card` points at
  `--surface` and so on, so there is exactly one place a colour is defined.
- **Fonts are bundled** via `@fontsource` rather than loaded from the Google
  Fonts CDN — the app works offline and makes no third-party request.
- **TypeScript is pinned to 5.9.x.** `typescript-eslint` does not yet support
  TypeScript 7, and working lint tooling matters more for a student-maintained
  codebase than a newer compiler.

---

## 8a. Phase 4 decisions that touch how numbers are presented

Comparison mode and saved runs do not change the physics, but they change how
results are *read*, so they are recorded here rather than in the code history.

### The comparison's only shared quantity is the earthquake

Every building in the comparison — two, three or four of them — is solved in a
single worker request from one `GroundMotionConfig`. There is no per-building
motion override, by design.

This is worth an adviser's confirmation because it is a claim the UI makes out
loud: the results table prints the PGA and duration in a caption so a reader can
see every building was shaken identically. If the intended future behaviour is to
compare buildings under *different* site conditions, that is a change to this
invariant, not a UI change — and it would make the caption misleading.

### The comparison expresses change as a percentage of A

The change column is `(B − A) / |A| × 100`. Percentage, not absolute difference,
because the rows mix units — millimetres, seconds, percent drift — and an
absolute difference between a displacement and a period would be meaningless.

Two deliberate restraints:

- Rows where a percentage is meaningless (floors, material, frame type) show `—`
  rather than `0 %`. "The material changed from concrete to steel" is not a
  "0 % change" in material.
- Differences under 0.5 % read `same` rather than a spurious `+0 %`.

### The four building colours are fixed across themes

| | Building | Colour | On the light surface | On the dark surface |
|---|---|---|---|---|
| A | blue | `#0072B2` (`#56B4E9` in dark) | 5.19:1 | 3.36:1 |
| B | burnt orange | `#C46A00` | 3.88:1 | 4.48:1 |
| C | green | `#3D8B00` | 4.29:1 | 4.05:1 |
| D | purple | `#9B5DE5` | 4.13:1 | 4.22:1 |

B, C and D are the same in both themes. A is the one exception and has a lighter
variant for the dark surface, where that blue is not enough. This follows the
same reasoning as the drift scale: hue is carrying identity, so it must not shift
with the theme.

Three checks in `tests/unit/contrast.test.ts` hold these in place — 3:1 on each
surface, 45° of hue between every pair, and the drift and legend text unchanged.

**Two of these are changes the client should know about.** The amber `#E69F00`
was replaced because it scored **2.25:1** on the light surface: below the 3:1
non-text minimum, which means building B's chart line was hard to see against a
white background. That was true with two buildings and is not made better by
three. The green was moved from teal `#009E73` to `#3D8B00` because teal sits
only 38° of hue from the blue — close enough that a red-green deficiency merges
A's and C's lines into one.

**Open question for the adviser:** are four hues, at these contrast ratios,
distinguishable enough under the colour vision deficiencies you expect your
students to have? The hue-separation test is a floor, not a simulation — it
catches two colours close enough to merge, and says nothing about how the set
reads under any particular deficiency. Worth a confirmation rather than an
assumption.

### A saved run stores the result, but loading re-runs the engine

Loading a run restores its **configuration** and then re-solves, rather than
displaying the stored result array. Two reasons: the numbers on screen always
correspond to the engine that is actually running, and a record saved by an
older app version cannot show a stale result computed by different assumptions.

The consequence is that a saved run's history is not a bit-exact record of what
was on screen. It is a record of the *inputs*. The stored result exists for
reproducibility checking and for the CSV export.

### The localStorage fallback thins long runs

A 20-storey, 60-second run is ~120,000 displacement values — past the ~5 MB
quota after a few saves. Rather than fail with a raw quota error, the fallback
resamples the time series. Peaks, drift ratios and periods are carried over
**exactly**, because they are maxima over the whole record and resampling would
change them.

A thinned run cannot replay the animation frame for frame. The UI says so at the
moment of saving. **Please confirm this is acceptable for the client's intended
use**, or confirm that IndexedDB availability is a reasonable requirement to
state in the README.

### JSON round trips have two documented quirks

Both are harmless and both are locked down by `tests/unit/storage.test.ts`:

- `undefined` does not survive serialisation, so an unset `dampingRatio` is
  absent after a round trip.
- JSON has no negative zero, so `-0` reloads as `0`. They compare equal
  numerically and format identically.

Neither affects any displayed number, but a student diffing two exported files
would otherwise be puzzled.

---

## 9. Validation status

The TypeScript engine is validated against the NumPy/SciPy reference solver on
every run of `npm run validate`. The matrix started at the Phase-5 floors ×
materials grid, grew floor-load cases with that feature (uniform, top/bottom
heavy, mixed uses, ψ at 0 and 1, custom values), and now carries two
loads-off cases — a bare concrete twin of the participation pair, and bare
wood with flagged parking rows that must be ignored. The gate is a relative
error of 1e-6; the report records the worst case at
[`validation-report.md`](validation-report.md), which doubles as part of the
adviser's hand-off package.
