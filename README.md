# QuakeStudio

**Educational earthquake response simulator for students.** Build a simplified
building, shake it, and watch how it sways — then compare two designs under the
identical earthquake.

> ⚠️ **Educational simulation using simplified assumptions. Not a structural
> safety assessment.** Every engineering number in this project is a placeholder
> pending review by a civil/structural engineer.

---

## Status

**Phases 0–5 complete. Phase 6 instrumented, study not yet run. Phase 7
optional and awaiting client + engineering-adviser approval.**

| Phase | Scope | Status |
|---|---|---|
| 0 | Foundation: tooling, tokens, assumptions config | ✅ |
| 1 | UI shell & static prototype | ✅ |
| 2 | Simulation engine + Web Worker | ✅ |
| 3 | Real-time response & data output | ✅ |
| 4 | Parameter comparison & persistence | ✅ |
| 5 | Verification, accessibility, performance, copy review | ✅ |
| 6 | Usability testing — instrument, protocol, expert review ✅ · **study not yet run** ⏳ | ⏳ |
| 7 | _Optional_ — site factors (soil, foundation, fault distance, magnitude) | ✅ inputs · factor values pending adviser |

### What has been verified

| Claim | Evidence | Result |
|---|---|---|
| The engine implements the specified model | TypeScript vs an independent Python solver, 16 cases | **PASS** — worst disagreement 6.3e-11% |
| The app is accessible | axe-core over every surface + real-browser focus/tab/live-region tests | **0 violations** |
| The app is usable with a keyboard | Playwright tab-order and focus-return specs | **Pass** |
| Touch targets are reachable | Measured per control at 360px | 14px icons → **44px**; only 8 remain under 40px, all at the 24px WCAG minimum |
| Nothing is clipped or unreachable at any width | `npm run web:audit` — 6 widths × 6 views, light and dark | **PASS, 0 failures** |
| It works on a real phone | `npm run android:audit` — every feature walked on a device | **12/14**, both failures since fixed |
| It is fast enough | Lazy-loaded chunks, no `setState` in the animation loop | Entry JS **593 KB → 182 KB** gzipped, against a 220 KB budget |
| The wording is honest | A deliberate copy review, defect by defect | 4 defects fixed |
| The study instrument is correctly scored | Two independent implementations cross-checked | **PASS** — 10 cases agree exactly |

### What has **not** been verified

**The engineering.** The cross-check proves the code implements the model in
`engineeringAssumptions.ts` as specified. It cannot prove the model is right —
a wrong assumption is reproduced identically on both sides of the comparison.

So the *relationships* are trustworthy — a braced frame really does sway less, a
taller building really does have a longer period — while the *absolute values*
are not. Every coefficient awaits adviser review
([`docs/review-packet.md`](docs/review-packet.md)).

Two things were measured rather than assumed, so the adviser starts with data
instead of a blank page:

- **The drift colour bands do not work.** Across 84 runs through the shipping
  engine, the thresholds that shipped put **74 % of runs in one colour**, and
  the default 5-storey building read "very large" at every shaking intensity
  above 0.10 g. A logarithmic scale is recommended — `npm run analysis:drift`.
- **The period coefficients are the same for all four materials**, which is
  almost certainly wrong and is the weakest point in the model.

---

## ⚠️ Read this before trusting a number

The model is real structural dynamics — mass, stiffness, damping, Newmark
integration, and a Cholesky-factored solve. It has been cross-validated against
an independent implementation to 6.3e-11%, which says the arithmetic is
faithful.

But **every coefficient is a placeholder**
([`apps/web/src/config/engineeringAssumptions.ts`](apps/web/src/config/engineeringAssumptions.ts)).
Validation proves the code does what the config says; nothing so far proves the
config is physically right. That is what the engineering adviser is for, and it
is the single largest open item in this project.

A disclaimer is visible in the app at all times, and the About & Assumptions
page derives its rows **from the config file at runtime** — so it cannot drift
from what the engine actually runs.

---

## The Android app (.apk)

Beyond the browser install, QuakeStudio builds as a **real Android package**:

```bash
npm run android:build   # -> apps/web/android/app/build/outputs/apk/debug/app-debug.apk
```

Verified running on an Android emulator: WebGL live, simulation worker\ncomputing, no crashes. See pm run android:smoke below.\n\n**~4.8 MB, signed, and self-contained** — every asset is bundled inside it, so
it works on a phone in aeroplane mode with no server and no network. Copy the
file to a phone, open it, allow "install from unknown sources", done.

**What a phone shows now, deliberately:** the same Continue-anyway notice as
the browser at that width — the workspace is a desktop workspace, and the
earlier tab-based phone layout is gone with it. Choosing to continue mounts
that workspace with sideways scrolling; nothing is remembered between visits.
The pre-desktop-first on-device audit (12 of 14 walked, both failures fixed)
described the tab layout and predates this gate, so it needs a re-walk before
the APK is handed out to a new cohort.

This is the build for a lab with a captive network, or for handing a student a
single file. It shares one codebase with the web app, so a fix lands on both.

Two things worth knowing before changing anything, both in
[`docs/android.md`](docs/android.md):

- **The service worker is switched off inside the APK.** Its precache is keyed
  to the APK that installed it, so a new APK would keep serving the previous
  build and the app would appear to ignore the update.
- **Gradle needs JDK 21.** A JDK 17 fails with `invalid source release: 21`; a
  JDK 26 fails with a jlink error that never mentions the JDK. The build script
  picks the lowest JDK it finds that works.

```bash
npm run android:build:release   # unsigned; needs a real keystore to distribute
```

---

## Installing it as an app

QuakeStudio is an installable **Progressive Web App** on **Android and desktop
Chromium**. Open it on a phone, tablet or laptop and it can be added to the home
screen, where it opens full-screen with its own icon and — this is the useful
part for a student in a basement lab — **works with no signal at all**.

That is not a degraded offline mode. **The simulation makes no server call**:
mass, stiffness, damping, the Newmark integration and the Cholesky solve all
happen on the device, so the solver needs no network at all. A separate FastAPI
+ PostgreSQL service owns optional admin content and usability feedback. It can
run on `localhost`, or hosted — API on Render, database on Supabase; a hosted
build uses it only when `VITE_API_URL` is set, and the APK never uses it. See
[`apps/api/README.md`](apps/api/README.md), [`docs/render.md`](docs/render.md)
and [`docs/supabase.md`](docs/supabase.md).

**Android** gets a real one-click install: the **Install app** button in the top
bar, driven by Chromium's `beforeinstallprompt`.

**iOS is not supported, on purpose.** Safari exposes no install API at all —
there is no event to catch and nothing to call. The only route is a manual
Share → Add to Home Screen action that a web page cannot perform. Shipping a
button that opens a dialog explaining this would be worse than shipping
nothing: it advertises an install the app cannot deliver.

QuakeStudio still **works** in Safari as an ordinary web page. What is dropped is
the promise that it can be installed there.

Two Android-specific details worth knowing:

- **A single `<meta name="theme-color">` gives a white status bar in dark
  mode.** There are two, one per `prefers-color-scheme`.
- **The adaptive (maskable) icon is full bleed with the artwork inset.** A
  maskable icon with rounded corners of its own gets double-rounded under the
  launcher's mask, showing background where it should be solid. A unit test
  decodes the actual corner pixels to keep that honest.

The button is hidden entirely when the app is already installed, and in any
browser that cannot install it — a permanent dead button trains people to ignore
the ones that work. See [`docs/performance.md`](docs/performance.md) for what the
service worker precaches and how that is tested.

Regenerate the icons after changing the brand colour:

```bash
npm run pwa:icons
```

They are drawn in code by `tools/pwa/generate-icons.mjs` using only Node's
built-in `zlib`, so there is no native image dependency to install and changing
the colour is a one-line edit.

---

## What the app does

**Desktop (≥1024px)** is three zones: controls on the left, the 3D viewport and
playback bar in the middle, results on the right — always at once, which is
what makes comparison possible at all. **Below 1024px** the app opens on a
notice saying it is built for a larger screen, with **Continue anyway** for
anyone who needs it: the same three zones at their real proportions, reached by
sideways scrolling. The choice is never remembered, so the notice is the
first thing a narrow visit meets every time.

Controls worth knowing about:

- **Template picker** — six starting points, each with a one-line description.
  Editing any field afterwards switches the label to "Custom". While comparison
  is on it is replaced by an **A / B / C / D switcher**, one row per building
  with its remove control, above the tab strip; the frozen strip above the
  panel keeps the Editing indicator in view however far you scroll.
- **Glossary** — every jargon term has a ⓘ that explains it in one sentence.
- **Motion exaggeration** (×20) — real displacement is millimetres, which is
  invisible at this scale. The slider magnifies the 3D view only; **the numbers
  stay true**, and the playback bar says so in as many words.

**Site & ground:** soil type and foundation sit on the Building tab; fault
distance and earthquake magnitude sit under the earthquake controls. Soil
multiplies the shaking the building feels and the foundation multiplies the
story stiffness; magnitude and distance only estimate a shaking strength you
may apply with one click. Every factor is a placeholder listed for review on
the assumptions page — see `docs/assumptions.md` §5c.

### Floors & loads

Every floor carries a use — office, residential, parking, storage or a custom
row — with its own dead and live loads, and one **live-load participation** ψ
(default 25%) deciding how much live load is earthquake weight. The floor list
shows the arithmetic for the open floor: `W = (dead + ψ × live) × area`.

**Count floor loads — per building, on or off.** The switch sits at the top of
the tab. OFF means the uses are not counted at all: every floor then weighs its
material's **bare structure** — a placeholder mass per material (concrete 600,
steel 400, composite 500, wood 250 kg/m², all pending review in
[assumptions.md §5b](docs/assumptions.md)) — times its plan area. The load
rows collapse to a note that says what replaced them and are restored, not
reset, when the switch goes back on. Everything derived from the engine says
which basis it is reporting: the weight panel marks itself **Bare structure**
and shows the counted-live tile as "not counted" instead of inventing a share;
the CSV export labels its floor section and prints the bare-basis mass; the
comparison table reads "0 % (loads off)" on that column. Saved runs and the
JSON export carry the switch (`loadsEnabled`, absent = on, so runs saved by
older builds import exactly as they always did), and loading a run shows its
recorded result without re-solving it.

**Uses a material is not typically built on are flagged, not blocked.** Parking
or storage on a wood floor gets an amber review note in the floor list and the
open editor, plus a "Review needed" chip that counts such floors. The weights
still count the loads as entered everywhere — the flag is for an engineer's
decision, and red stays reserved for interface errors.

### Comparison

`Compare with another building` adds a second configuration and runs **both**
under the identical earthquake. That last part is the whole point of the
feature, so the results table states the shared PGA and duration in a caption
and the 3D view colours each side in a fixed hue - blue for A, burnt orange for
B, green for C, purple for D, in both light and dark themes, because in a
comparison the colour *is* the identity of a series. Every chart series and
every table column also carries the building's **letter**, so the colour is never
the only thing telling them apart.

**Two, three or four buildings.** `Compare with another building` gives you B;
`Add a building` takes that to C and then D. The four default to four different
materials - concrete, steel, composite, wood - so the default four-way
comparison is the same building built four ways, which is the exercise worth
doing before anyone touches a slider. Each one after A can be removed on its own;
going all the way back to one is `Stop comparing`.

Two presentations, switched at the bottom of the viewport, and **both are
available at every count**:

- **Side by side** - one horizontal line, packed edge to edge, at every count.
  Easiest to read when the buildings are very different. The cost is real and
  measured: four buildings in a line means each one gets less of the frame, so
  at 1024px each is around 60px wide. What carries the reading at that size is
  the roof badge, the hover callout and the exact figures in the table.
- **Ghost overlay** - all in the same place, the one being edited solid and the
  rest translucent over it; best for spotting that differently-shaped buildings
  happen to sway almost the same amount.

The ground plane under them is sized to the whole row rather than to building A,
so at four buildings it still reaches under the last one instead of stopping
about a third of the way along. The ground-shaking arrow is measured against a
single building, so it stays the same size however many are being compared — it
is a direction indicator, not a scale bar for the row.

**Every building wears a badge over its roof** saying which of A, B, C or D it
is. The badge is positioned by projecting the roof through the camera on every
frame, and the anchor carries that floor's own displacement - so the badge
rides the roof as the building sways instead of standing where it used to be.
It follows an orbit too, and in Ghost overlay, where the roofs coincide, the
badges stack instead.

**Hover any floor for the numbers**, exactly as the single-building view has
always done: which building, which floor, its peak displacement and its story
drift. The building's letter is in the readout, because with four in a line
"Floor 5" on its own belongs to nobody. Clicking a slab pins that floor, and
the pin is shared with the charts.

The change column gives each building's difference from A as a percentage, with
an arrow as well as a sign so the direction does not depend on colour. **Nothing
in the comparison says which building is better** - that is a verdict this tool
is not entitled to. The baseline is always A and never moves: a change that
depended on what else happened to be selected would be a different statement
about the same number every time you looked at it.

All of them are solved in a **single** worker request. Two separate requests
would race and leave one side showing numbers from different inputs.

A persistent **"Editing A / B / C / D"** indicator sits outside the scrolling
controls panel, so it stays visible however far you scroll down. The metric
cards follow it, and the results panel's header names the building they
describe.

Adding a third building starts you on **Side by side**. Ghost overlay puts every
building in the same place, so three or four of them is three or four
translucent sheets over one another — which reads as a single vaguely red mass
rather than as separate buildings. Side by side is what the client asked to see
first, and Ghost is still one click away.

The reset happens **only** on the crossing from two to three. Above that, a user
who has deliberately chosen Ghost keeps it: a store that keeps overriding a
choice is a store they cannot rely on.

`lib/layout.ts` is where the buildings are placed, and it is also where the
camera is framed from - the same numbers, so the camera cannot end up framing a
different shape to the one on screen.

### The guided tour

Five steps, shown on **every visit** rather than once, and reachable again from
the green **How to use** button. It points at the controls panel, the
floors-and-loads tab, the play button, the results panel and the compare
button, in that order.

**The welcome gate comes after it, on every visit too.** Neither overlay
remembers anything: acknowledging the disclaimer used to write a flag, and that
flag is what is gone. Dismissing either one closes it for the rest of the
session and for nothing else, so a refresh brings the whole ceremony back.
`STORAGE_KEYS.disclaimerSuppressed` still exists and is still honoured, but the
app never writes it — same deal as `tourSuppressed`. It is there for the
end-to-end suite, which would otherwise tick a checkbox before every test, and
for anyone embedding the tool where the disclaimer has already been given.

That is a lot of ceremony on every page load, and it was asked for: a student
opening the tool for the first time should meet the disclaimer, and someone
coming back should meet it again rather than trust that they once did.

**Two presentations, because one of them cannot work on a narrow screen.** Above
the desktop breakpoint it is a spotlight: the page behind goes soft, whatever
the step is about stays sharp, and the card is placed beside it and never over
it. Below the breakpoint the workspace is reached through the Continue-anyway
gate and scrolls sideways — most of it is never in view at once, so a spotlight
that draws its geometry against the window would be measuring a layout the
reader does not see. There it is a paged modal instead. The content is shared,
so the two cannot say different things.

**The highlighted control stays sharp; everything else goes soft.** That is the
whole effect, and it was much harder to get right than it looks. Three things
about it are worth knowing before you touch it:

- **The 3D view is blurred by a `filter` on the canvas itself**, not by the
  page-level layer. `backdrop-filter` samples what has already been composited
  *behind* an element, and a WebGL canvas promoted to its own compositing layer
  can come through unfiltered depending on the machine's GPU. A `filter` applied
  to the element samples nothing, so nothing can skip it.
- **The layer that softens the page carries no clip and no mask at all.** It
  used to carry a `clip-path` with a hole cut around the control, and Chromium
  does not give a `backdrop-filter` to an element that is also clipped — so the
  hole did not make the control sharp, it removed the blur from the entire page
  while the untouched page showing through the hole *looked* like it working. An
  SVG `mask` behaves the same way, and so does a clip on a parent wrapper.
  That the clip was to blame was established by putting the clip back and
  seeing the layer stop blurring altogether, which is the only way to tell:
  the first attempt measured edge counts with the tour open against the tour
  closed and quoted numbers from it, but a dim is a black multiply and it
  collapses that measurement on its own. The blur check now switches the blur
  off with everything else held still, which is the only comparison that can
  tell a blur from a dim.
- **So the hole moved.** The highlighted control is painted *above* the blur
  (`html[data-tour-open] [data-tour-active]` in `index.css`), not cut out of it.
  `position: relative` is there so `z-index` applies at all; it has no offsets
  and moves nothing. The outline sits above that and the card above that.

**The dim and the click-blocker keep their holes.** A dim with no hole leaves the
control visibly brighter than a page that has gone soft, which reads as a
rendering fault. And the blocker is what makes the highlighted control *usable* —
without its hole a user told to "set the floors" cannot drag the slider. The
blocker is now the only clipped layer in the tour, which is fine: a clipped
element with no backdrop filter on it behaves exactly as intended.

`tourBackdrop.ts` holds the blur and the desaturation so both presentations read
one number. Two mechanisms with their own copy of "the page behind is softened"
is how the narrow-screen tour ended up with no blur in it at all through an
entire round of work on the blur.

**The floating button is green, pulses, and can be dragged anywhere on screen.**
It remembers where you put it, gets pulled back on screen when the window
shrinks a lot, and disappears while the tour is up — the card already offers
Skip, and a second exit floating over the overlay reads as live when it is not.

### Saving and sharing runs

`Save run` stores the current model, its motion, and its full result in the
browser — IndexedDB where available, localStorage otherwise. The dialog says
which backend it is using, because the fallback has to thin very long runs to
fit; a thinned run keeps its peaks and periods exactly but cannot replay the
animation frame for frame, and the UI says so rather than hiding it.

Signing in is optional. When an account API is configured, the app asks
before the tour and the welcome gate, and a signed-in student's runs are
mirrored to their account (`saved_runs`), so they survive clearing browser
data and follow them to another machine. The browser copy stays the working
copy; sync merges by run id and never deletes without an explicit delete.

Runs can be **exported to one JSON file** and **imported** on another machine.
Imports are validated before anything is written: a file from a newer version, a
truncated file, or simply the wrong file is refused with a readable message,
and if only some runs in a file are valid the good ones import and the rest are
named.

See [`apps/web/src/storage/README.md`](apps/web/src/storage/README.md) for the
`RunStorage` interface, the fallback's limits, and the two IndexedDB footguns.

### CSV export

`Export CSV` writes the current run at full precision, in the units the UI shows
(displacement in mm, drift in percent, ground acceleration in m/s²). Displacement
columns come from the same `SimulationResult` the charts render, so the file and
the screen cannot disagree. The header block also states each headline figure
*exactly as displayed*, which makes the match checkable. A building with its
floor loads off gets its own labelled section: the floor rows show the bare
structure per material instead of the uses, and the live-share line states
that zero is exact because nothing live was counted.

---

## How it works

### The engine

[`apps/web/src/engine/`](apps/web/src/engine/README.md) implements a
linear-elastic shear building:

```
M·ü + C·u̇ + K·u = −M·1·a_g(t)
```

integrated with Newmark-β (β = ¼, γ = ½ — unconditionally stable and
non-dissipative) at a fixed `dt = 0.01 s`. It runs in a Web Worker, debounced at
150 ms, and drops stale responses so the numbers on screen always match the
controls you can see.

The Python reference deliberately shares *constants* (exported to
`reference/constants.json`) but **not code**: it solves the generalised
eigenproblem with LAPACK instead of the TS side's symmetric mass reduction
`D = M⁻¹ᐟ²·K·M⁻¹ᐟ²` followed by the cyclic Jacobi sweep, factorises with
LAPACK Cholesky rather than a hand-rolled routine, and steps the whole matrix
with NumPy. Two implementations that share no code can disagree; that is the
point. The reduction is symmetric on purpose — forming `M⁻¹K` is only
symmetric when every floor mass is equal, and per-floor loads broke that
equality.

### Playback

One clock drives everything. The 3D sway and the chart cursor both sample
displacement from the same `result.floorDisp` array via `sampleDisplacement`,
which interpolates between engine timesteps — nearest-sample lookup makes the
building visibly twitch rather than sway.

The animation writes to Three.js transforms inside `useFrame` and never calls
`setState`, and the chart cursor is moved with `transform` from its own
`requestAnimationFrame` loop. **A 60 fps animation therefore causes zero React
renders.**

`prefers-reduced-motion` keeps playback paused on load and halves the default
speed.

---

## Verification

This is the part of the project that took the most work, and it is what makes
the rest trustworthy.

### 1. Cross-validation against an independent solver

```bash
pip install -r reference/python/requirements.txt
npm run validate
```

Runs the TypeScript engine and the Python reference over a 16-case matrix,
regenerates [`docs/validation-report.md`](docs/validation-report.md) from
measured numbers, and **exits non-zero** on disagreement — so it can gate CI.

Current result: **PASS, worst disagreement 6.3e-11%.**

Two deliberate choices worth knowing if you change anything:

- **Tolerance is 1e-6, not the 5% the spec suggested.** 5% is the right
  threshold for comparing against a *real structure*, where modelling error is
  expected. Two implementations of the same arithmetic should agree to ~1e-12,
  and a 5% band would let a sign error pass.
- **The matrix is built around edges**, not around the default model: 1 floor,
  2 floors, 20 floors, damping override, all 3 motion presets, and a
  near-resonance case. Agreeing on the default model proves very little.

### 2. Accessibility

axe-core runs over every surface (idle, comparison mode, every dialog, the
import path), plus real-browser tests in Chromium for the things jsdom cannot
see: focus management, tab order, and live-region announcements.

Seven defects were found and fixed. The dominant class was **markup that looks
right and conveys nothing** — `aria-label` on a roleless element is *prohibited*
and silently dropped by screen readers. It was the single most common defect in
the audit.

The seventh was found later and is the interesting one: the feedback dialog
dropped focus onto `<body>` when it closed, and its own test had been passing
*vacuously* — pressing Escape before the dialog finished opening. Written up in
[`docs/accessibility-audit.md`](docs/accessibility-audit.md) §7.

See [`docs/accessibility-audit.md`](docs/accessibility-audit.md).

### 3. Performance

Initial JavaScript went from **536 KB to 175 KB gzipped**. Three.js and Recharts
are lazy-loaded and the source maps are not shipped by default. Both viewports
deliberately share **one** 3D chunk — splitting them would pull Three.js twice
per session.

Lazy loading is easy to undo by accident, so `bundle.test.ts` separately asserts
the `Viewport3D-*`, `Charts-*` and `FeedbackDialog-*` chunks exist. The total
budget test cannot catch that regression; only these can.

See [`docs/performance.md`](docs/performance.md).

### 4. Copy review

Every user-visible string was reviewed for honesty — particularly anything that
could read as a structural verdict, or that overstated what the model
establishes. Four defects fixed, including an overclaim in the playback bar
("the numbers are the true values") and a stale "opens in Phase 5" label. See
[`docs/copy-review.md`](docs/copy-review.md).

### 5. Usability

See the next section.

---

## Usability testing: the study has not been run

QuakeStudio **ships the instrument, not the results.** The System Usability
Scale questionnaire is in the app under **Feedback**, the scoring follows the
published rule, and `analyze.py` turns exported responses into a report.

**There is no SUS score in this repository.** A usability score without
participants is a made-up number, and writing one would be the most damaging
thing this project could do.

| Document | What it is |
|---|---|
| [`docs/usability-plan.md`](docs/usability-plan.md) | The protocol: recruiting, task script, ethics, how to report without overstating |
| [`docs/heuristic-evaluation.md`](docs/heuristic-evaluation.md) | Expert review against Nielsen's ten heuristics — real findings, but done by an agent reviewing its own work, so **it needs a human re-run** |
| `docs/usability-results.md` | **Does not exist yet.** Generated by the script once real participants have been tested |

Client target: **mean SUS ≥ 68** (the 50th percentile of Bangor's reference
corpus — i.e. "average").

### A trap in the scoring rule

Brooke's rule is **by item parity** — odd items (1, 3, 5, 7, 9) score
`value − 1`, even items (2, 4, 6, 8, 10) score `5 − value` — and for two items
that does **not** match the wording:

| Item | Statement | Reads as | Scored as |
|---|---|---|---|
| 8 | "I found the system to be easy to use." | positive | **reversed** |
| 10 | "I needed to learn a great deal…" | negative | **forward** |

So the natural "fix" — matching polarity to how a statement reads — costs
**10 points per response**, enough to move a whole study across the 68 target.
Scoring is keyed off the item number so a mislabelled flag cannot reach a
result.

Because that rule is now implemented **twice** — TypeScript for the score a
participant sees, Python for the score a researcher reports — it gets the same
treatment as the structural engine:

```bash
npm run usability:cross-check   # 10 cases, both implementations, must agree
```

### Running the analysis

```bash
# After running sessions and exporting responses from the app:
python tools/usability/analyze.py responses.json
```

Every figure in the generated report is computed, not typed in. The script
**refuses to call a sample under `--min-participants` a study** and exits
non-zero. Partial responses are excluded rather than scored over the answered
items — an unanswered question is missing data, not a low score, and averaging
would bias the sample against whichever question participants found hardest.

Running the study needs people, so it is a **scheduling task rather than a
development one**.

---

## Requirements

- **Node.js ≥ 22.12** (Vite 8 needs it; 24.x recommended)
- npm 10+
- Python 3.11+ — for the reference solver and the usability analysis
  (verified on 3.13)
- Python 3.12+ and PostgreSQL 16 — only if you are running the API locally
  (Docker Compose is provided under `apps/api`; hosted, the database is on
  Supabase and the API on Render — see [`docs/supabase.md`](docs/supabase.md))

## Getting started

```bash
npm install
npm run dev
```

Then open <http://localhost:5173>.

### Optional backend

The admin/content/feedback API is separate from the browser simulation. On
`localhost` it is enabled automatically for the Vite dev origin and falls back
to browser storage if it is not running. A hosted build uses it only when
`VITE_API_URL` is set at build time; without that variable the deployed app
keeps the browser-only behaviour. The APK never uses the API. Start the local
service when you need server-side sessions, versioned content, or shared SUS
responses, or follow [`docs/render.md`](docs/render.md) and
[`docs/supabase.md`](docs/supabase.md) to host it (API on Render, database
on Supabase).

```powershell
# Terminal 1 — PostgreSQL (Docker), schema, seed, then the API
cd apps/api
Copy-Item .env.example .env      # change the admin password
docker compose up -d
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -e ".[dev]"
python -m alembic upgrade head
python -m app.seed --email admin@quakestudio.local
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Keep the existing `npm run dev` process running in a second terminal. The
`backend:dev` script works too, but only from a shell where the virtual
environment is active. The full setup, API surface, and test commands are in
[`apps/api/README.md`](apps/api/README.md). To host the same service on Render
with its database on Supabase and point Vercel at it, see
[`docs/render.md`](docs/render.md) and [`docs/supabase.md`](docs/supabase.md).
The content
contract is generated from the same Zod schema the admin already uses:

```bash
npm run backend:content   # regenerate apps/api/app/content_schema.json + seed
npm run backend:test      # pytest, using in-memory SQLite
```

## Scripts

Run from the repository root.

| Script | What it does |
|---|---|
| `npm run dev` | Dev server on port 5173 |
| `npm run build` | Type-check, then build for production |
| `npm run preview` | Serve the production build |
| `npm run lint` | ESLint across the repo |
| `npm run lint:fix` | ESLint with autofix |
| `npm run format` | Prettier, write |
| `npm run format:check` | Prettier, verify only |
| `npm run typecheck` | TypeScript, no emit |
| `npm test` | Vitest unit + component tests - **510 tests** |
| `npm run test:watch` | Vitest in watch mode |
| `npm run e2e:install` | **Download Playwright's Chromium (~500 MB, once)** |
| `npm run e2e` | Playwright end-to-end tests - **125 specs** (+ 5 PWA specs via `test:pwa`) |
| `npm run test:pwa` | Install/offline tests, against a production build — **5 specs** |
| `npm run web:audit` | Audit every viewport in a browser — 6 widths × 6 views, no device needed |
| `npm run analysis:drift` | Measure where story drift actually lands, for the colour bands |
| `npm run pwa:icons` | Regenerate the web AND Android launcher icons |
| `npm run android:build` | Build the sideloadable Android APK |
| `npm run android:build:release` | Unsigned release APK (needs a keystore) |
| `npm run android:smoke` | Install on a device and assert it actually runs |
| `npm run android:audit` | Walk every feature on a real phone, with a screenshot per step |
| `npm run validate` | Cross-check the engine against the Python reference |
| `npm run usability:cross-check` | Cross-check the SUS scorer against Python |
| `npm run backend:content` | Regenerate the API content schema + seed from Zod |
| `npm run backend:dev` | Local FastAPI on `127.0.0.1:8000` |
| `npm run backend:migrate` | Apply PostgreSQL migrations |
| `npm run backend:seed` | Create the admin and publish seed content |
| `npm run backend:test` | Run the API test suite (SQLite, no Postgres needed) |

`npm run e2e` fails until you have run `npm run e2e:install` at least once.

`npm run web:audit` builds nothing itself — run `npm run build` first, because
it audits the production bundle rather than the dev server. Add
`-- --theme dark` to sweep the dark theme.

`npm run validate` and `npm run usability:cross-check` need Python with NumPy
and SciPy:

```bash
pip install -r reference/python/requirements.txt
```

Both regenerate a report from measured numbers and **exit non-zero** on
disagreement, so either can gate CI.

---

## Repository layout

```
QuakeStudio/
├─ apps/web/                          # Vite + React + TypeScript app
│  └─ src/
│     ├─ components/                  # ui/ controls/ viewport/ charts/ layout/
│     ├─ config/engineeringAssumptions.ts   # ← ALL placeholder numbers
│     ├─ engine/                      # solver, building model, worker (Phase 2)
│     ├─ feedback/                    # SUS instrument, scoring, dialog (Phase 6)
│     ├─ pwa/                          # install affordance + platform detection
│     ├─ storage/                     # RunStorage interface + IndexedDB impl
│     ├─ store/                       # Zustand stores
│     ├─ styles/tokens.css            # ← design tokens, single source of truth
│     ├─ types/                       # shared types + Zod schemas
│     ├─ android/                     # Capacitor native project (generated)
│     └─ lib/
├─ apps/api/                          # FastAPI + PostgreSQL (local; hosted: Render API + Supabase DB)
│  ├─ app/                            # routers, models, validation, security
│  ├─ alembic/                        # schema migrations
│  ├─ seed/content.json               # generated from the Zod defaults
│  └─ tests/                          # pytest, SQLite-backed
├─ reference/
│  ├─ python/                         # NumPy/SciPy reference solver
│  ├─ cases.json                      # the 16-case validation matrix
│  └─ constants.json                  # generated, shared with the Python side
├─ tools/backend/                     # content/schema export from Zod
├─ tools/usability/                   # SUS analysis + scorer cross-check
├─ tools/pwa/generate-icons.mjs        # app icons, drawn in code, no dependencies
├─ tools/web/audit-responsive.mjs      # viewport sweep, no device needed
├─ tools/analysis/drift-distribution.ts # where story drift actually lands
├─ tools/android/build-apk.mjs         # finds a working JDK, then builds the APK
├─ docs/
│  ├─ render.md                        # hosting the API on Render
│  ├─ supabase.md                      # hosting the database on Supabase
│  ├─ review-packet.md                 # ← what the engineering adviser reviews
│  ├─ assumptions.md                   # the full record behind that packet
│  ├─ validation-report.md             # generated: TS vs Python (Phase 5)
│  ├─ accessibility-audit.md           # axe results + findings (Phase 5)
│  ├─ performance.md                   # bundle sizes and budgets (Phase 5)
│  ├─ copy-review.md                   # wording review (Phase 5)
│  ├─ usability-plan.md                # study protocol (Phase 6)
│  └─ heuristic-evaluation.md          # Nielsen's ten heuristics (Phase 6)
├─ vitest.config.ts                   # unit tests, run from the root
└─ eslint.config.js
```

## Where the important things live

| Concern | File |
|---|---|
| Every engineering constant | [`apps/web/src/config/engineeringAssumptions.ts`](apps/web/src/config/engineeringAssumptions.ts) |
| Every colour, font, spacing value | [`apps/web/src/styles/tokens.css`](apps/web/src/styles/tokens.css) |
| Open questions for the adviser | [`docs/assumptions.md`](docs/assumptions.md) |
| Does the engine do what the config says? | [`docs/validation-report.md`](docs/validation-report.md) |
| How the engine was cross-checked | [`reference/README.md`](reference/README.md) |
| Accessibility findings and gaps | [`docs/accessibility-audit.md`](docs/accessibility-audit.md) |
| Bundle sizes, budgets, what was deferred | [`docs/performance.md`](docs/performance.md) |
| Building the Android APK | [`docs/android.md`](docs/android.md) |
| Copy rules and the wording review | [`docs/copy-review.md`](docs/copy-review.md) |
| How to run the usability study | [`docs/usability-plan.md`](docs/usability-plan.md) |
| Expert usability review | [`docs/heuristic-evaluation.md`](docs/heuristic-evaluation.md) |
| Engine invariants and method choices | [`apps/web/src/engine/README.md`](apps/web/src/engine/README.md) |
| Storage interface and its limits | [`apps/web/src/storage/README.md`](apps/web/src/storage/README.md) |
| Store architecture | [`apps/web/src/store/README.md`](apps/web/src/store/README.md) |

### Two rules that keep this maintainable

Both are enforced by tests, not by discipline:

1. **No hard-coded engineering numbers** outside `engineeringAssumptions.ts`.
   A unit test scans the file and fails if an assumed value is missing its
   `// PLACEHOLDER – needs engineer review` comment.
2. **No hard-coded colours** in components — use a token. `tokens.css` keeps one
   hex palette, and shadcn/ui's variable names alias onto it rather than
   duplicating it. `contrast.test.ts` checks every foreground/background pair
   against WCAG AA, so a colour change that breaks contrast fails the build.

### Reading design tokens in Three.js

CSS variables do **not** work in WebGL — `color="var(--drift-2)"` renders
black. Use `useCssVar` / `useCssVars` from `apps/web/src/lib/useCssVar.ts`, which
resolve a token to a concrete hex and re-resolve when the theme changes.

---

## Tech stack

React 19 · TypeScript 5.9 · Vite 8 · Tailwind CSS 4 · shadcn/ui · Zustand ·
Three.js + React Three Fiber · Recharts · Zod · Vitest · Playwright · NumPy +
SciPy

TypeScript is pinned to 5.9.x on purpose: `typescript-eslint` does not yet
support TypeScript 7, and working lint tooling matters more here than a newer
compiler.

## Working on this repo

Everything commits straight to `main`:

```bash
git add -A
git commit -m "Phase 6: usability study instrument"
git push
```

### ⚠️ Commit authorship

Commits are authored as
`QuakeStudio Team <team@quakestudio.local>` — a placeholder identity, not a real
GitHub account. They are **not** linked to your GitHub profile and do not count
toward your contributions graph. To fix that for future commits:

```bash
git config user.name "Your Name"
git config user.email "you@example.com"
```

Rewriting existing authorship is possible with `git rebase` plus a force-push, so
it is best done now rather than once there are more commits.

### Conventions worth knowing before you change things

- **`erasableSyntaxOnly` is on.** No TypeScript `enum`, no constructor
  parameter properties. Plain classes need explicit field declarations.
- **`tsconfig` has no `paths` at the root.** `tsx` scripts need
  `--tsconfig apps/web/tsconfig.app.json` to resolve the `@/` alias.
- **Dialogs live beside their `DialogTrigger`** so Radix restores focus on
  close. Moving one away from its trigger silently breaks that.
- **The shadcn CLI writes to a literal `apps/web/@/` directory** and imports
  `cn` from `"cn"`. After adding a component, move it into
  `src/components/ui/`, replace the import with `from "@/lib/utils"`, then run
  Prettier.
- **A long-running dev server will happily serve the wrong bytes.** The e2e
  config reuses whatever is on port 5173 (`reuseExistingServer`), and a file
  written by a script does not always reach Vite's watcher. The result is a
  suite that fails on the code and passes in isolation — or passes while testing
  something you already changed. This has now cost a whole debugging cycle twice.

  When a change is "obviously correct and still failing", ask the server what it
  actually serves before reading your own source again:

  ```powershell
  (Invoke-WebRequest http://localhost:5173/src/index.css -UseBasicParsing).Content -match '<the thing you just added>'
  ```

  If that is `False` and it is `True` in the file, kill whatever holds port 5173
  and let Playwright start a clean one. A green run means nothing until the server
  is serving the code you are looking at.

---

## Open items

> **An adviser should start with [`docs/review-packet.md`](docs/review-packet.md).**
> It is the same material as `docs/assumptions.md`, arranged as a review that
> can be worked through in order — roughly 20 minutes for the values that can
> be looked up, then the questions that need judgement.

| Item | Blocked on |
|---|---|
| Every engineering coefficient is a placeholder | Engineering adviser — [`docs/review-packet.md`](docs/review-packet.md), group 1 |
| Drift colour bands — **measured, recommendation attached** | Engineering adviser — [`docs/review-packet.md`](docs/review-packet.md) group 3a, [`docs/assumptions.md`](docs/assumptions.md) §7a |
| Period coefficients are the same for all four materials | Engineering adviser — [`docs/review-packet.md`](docs/review-packet.md) group 2a |
| Drift-ratio definition differs per-floor *peaks* | Engineering adviser |
| Usability study has not been run | **People** — needs ~10 students, [`docs/usability-plan.md`](docs/usability-plan.md) |
| Site-factor values (soil, foundation, magnitude–distance) | Engineering adviser — the inputs are in; every factor is a placeholder, [`docs/assumptions.md`](docs/assumptions.md) §5c |

The drift bands were measured rather than guessed: across 84 runs through the
shipping engine, the thresholds that shipped put **74 % of runs in one colour**,
and the default 5-storey building read "very large" at every shaking intensity
above 0.10 g. A logarithmic scale is recommended, with the distribution and two
alternatives in §7a. Reproduce it with `npm run analysis:drift`.

---

## License

MIT — except the System Usability Scale instrument, which is the work of
Bangor, Kortum & Miller and is used here without charge for evaluation. Confirm
the terms with the authors before redistributing this repository publicly.