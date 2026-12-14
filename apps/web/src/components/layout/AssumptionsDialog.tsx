import { ClipboardCopy, ExternalLink, Search } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { GlossaryIcon } from '@/components/controls/Glossary';
import {
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  ASSUMPTIONS,
  ASSUMPTION_GROUPS,
  assumptionsFilename,
  assumptionsMarkdown,
  placeholderCount,
  type AssumptionRow,
} from '@/config/assumptionCatalogue';
import {
  DISCLAIMER_LONG,
  GRAVITY_MS2,
  LOAD_ASSUMPTIONS,
  OCCUPANCY_IDS,
} from '@/config/engineeringAssumptions';
import { GLOSSARY } from '@/config/glossary';
import { FORMULA_GROUPS, FORMULAS, FormulaLine } from '@/config/formulas';
import { useUiStore, type AssumptionsTab } from '@/store/uiStore';
import { APP_VERSION } from '@/types';

/* =========================================================================
   About & Assumptions
   -------------------------------------------------------------------------
   The one place a student — or a reviewer — can find out what the tool is
   actually doing and what it is assuming.

   Two things this page deliberately does:

   1. It states what the results are NOT. A page that lists assumptions
      without saying "these are all placeholders" would let the table imply an
      authority it does not have.

   2. It reads the assumptions from `engineeringAssumptions.ts` at runtime.
      A hand-written list beside the code is a list that eventually
      disagrees with it, and nobody notices until an adviser quotes the wrong
      number to a client.

   The "copy for review" button exports the same catalogue as markdown, so the
   review checklist the engineering adviser works from cannot go stale either.
   ========================================================================= */

/**
 * Contents of the About & Assumptions dialog.
 *
 * Renders `DialogContent` only — `TopBar` supplies the surrounding `Dialog`
 * and `DialogTrigger`, so that Radix knows which button to return focus to
 * when the dialog closes. See the note on `SaveLoadDialog` for why that
 * matters.
 */
export function AssumptionsDialog() {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const tab = useUiStore((s) => s.assumptionsTab);
  const setTab = useUiStore((s) => s.setAssumptionsTab);

  const copyForReview = async () => {
    const markdown = assumptionsMarkdown();
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
    } catch {
      // Clipboard access can be denied. Falling back to a download keeps the
      // feature useful rather than failing silently.
      const { downloadCsv } = await import('@/lib/csv');
      try {
        // Awaited, because the native path can genuinely fail — an unwritten file
        // with no error would be worse than the clipboard denial we just hit.
        await downloadCsv(assumptionsFilename(), markdown);
      } catch {
        setCopyFailed(true);
      }
    }
  };

  return (
    <DialogContent className="flex max-h-[85vh] max-w-3xl flex-col">
      <DialogHeader>
        <DialogTitle>About &amp; assumptions</DialogTitle>
        <DialogDescription>
          What QuakeStudio does, what it assumes, and what its results do not tell you.
        </DialogDescription>
      </DialogHeader>

      <Tabs
        value={tab}
        onValueChange={(value) => setTab(value as AssumptionsTab)}
        className="flex min-h-0 flex-1 flex-col"
      >
        <TabsList className="flex-wrap">
          <TabsTrigger value="about">About</TabsTrigger>
          <TabsTrigger value="assumptions">Assumptions</TabsTrigger>
          <TabsTrigger value="loads">Floor loads</TabsTrigger>
          <TabsTrigger value="glossary">Glossary</TabsTrigger>
          <TabsTrigger value="formulas">Formulas</TabsTrigger>
        </TabsList>

        <TabsContent value="about" className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {/* `min-h-0 flex-1`, NOT `h-full` — see the note on the assumptions tab. */}
          <div className="min-h-0 flex-1 overflow-y-auto pr-3">
            <div className="space-y-4 text-sm">
              <p className="rounded-app border border-accent-yellow/40 bg-warning-bg px-3 py-2.5 text-warning-text">
                {DISCLAIMER_LONG}
              </p>

              <section className="space-y-1.5">
                <h3 className="font-semibold">What this is</h3>
                <p className="text-muted-foreground">
                  A teaching tool. Build a simplified building, shake it with a synthetic
                  earthquake, and watch how it responds. The point is to build intuition about how
                  buildings move — why taller buildings sway slower, why stiffening a frame helps,
                  and what resonance looks like.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-semibold">What the results do and do not mean</h3>
                <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                  <li>
                    <strong className="text-foreground">They are internally consistent.</strong> The
                    software has been checked against an independent Python implementation of the
                    same model and agrees to about one part in ten billion.
                  </li>
                  <li>
                    <strong className="text-foreground">They are not validated engineering.</strong>{' '}
                    Every coefficient is a placeholder, and this tool has not been compared against
                    a real building. Which values an engineer has already reviewed is tracked value
                    by value on the Assumptions tab, so this page never claims more or less than
                    that list does.
                  </li>
                  <li>
                    <strong className="text-foreground">
                      The relationships are trustworthy; the absolute values are not.
                    </strong>{' '}
                    A braced frame really does sway less than a moment frame of the same height. How
                    much less — by the numbers shown here — is not established.
                  </li>
                  <li>
                    <strong className="text-foreground">
                      Never use this to assess a real structure.
                    </strong>{' '}
                    It models one direction, linear-elastic behaviour, and a fixed base. Real
                    buildings do none of those things under strong shaking.
                  </li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-semibold">How the model works</h3>
                <p className="text-muted-foreground">
                  The building is treated as a stack of floors that can move sideways, joined by
                  springs. Mass comes from each floor&apos;s dead load plus a counted share of its
                  live load, times the floor area; stiffness is calibrated from a reference building
                  so every configuration reaches a target natural period from a standard formula.
                  Changing a load therefore changes the weight, but not the frame&apos;s stiffness.
                  The earthquake shakes the ground, and the floors follow with their own lag. Soil
                  type scales the shaking that reaches the building and foundation type scales the
                  stiffness; both are single placeholder factors pending engineering review, and
                  fault distance with magnitude only estimates a shaking strength you may apply. The
                  equations are integrated forward in time with Newmark-β at a fixed 0.01 s step.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-semibold">What is deliberately missing</h3>
                <p className="text-muted-foreground">
                  One horizontal direction, linear-elastic response, no torsion, and synthetic
                  rather than recorded ground motion. Site effects are a single placeholder
                  amplification factor per soil type, not full soil–structure interaction. These are
                  scope decisions for a prototype, not oversights.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-semibold">Version</h3>
                <p className="font-mono-nums text-xs text-muted-foreground">
                  QuakeStudio {APP_VERSION} · runs entirely in your browser · no data leaves this
                  device unless you export it yourself
                </p>
              </section>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="assumptions" className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <AssumptionsTab />
        </TabsContent>

        <TabsContent value="loads" className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <FloorLoadsTab />
        </TabsContent>

        <TabsContent value="glossary" className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <GlossaryTab />
        </TabsContent>

        <TabsContent value="formulas" className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <FormulasTab />
        </TabsContent>
      </Tabs>

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <Button variant="outline" size="sm" onClick={() => void copyForReview()}>
          <ClipboardCopy aria-hidden="true" />
          {copied
            ? 'Copied — paste into the review'
            : copyFailed
              ? 'Could not copy or download — select the text above'
              : 'Copy assumptions for review'}
        </Button>
        <a
          href="https://github.com/touka-chan/QuakeStudio/blob/main/docs/assumptions.md"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          Full engineering notes and the review checklist
          <ExternalLink aria-hidden="true" className="size-3.5" />
        </a>
      </div>
    </DialogContent>
  );
}

/* ------------------------------------------------------------------------- */

function AssumptionsTab() {
  /*
   * The scroll area is `min-h-0 flex-1`, not `h-full`, and that is the whole
   * fix for this panel not scrolling.
   *
   * `height: 100%` does not resolve here. `TabsContent` is a flex item whose
   * 398px height comes from the flex algorithm, not from a declared height, so
   * the percentage had nothing to resolve against. Measured in the browser:
   * the panel's scroll area came out 2902px tall inside a 398px box, so the
   * list simply overflowed and the dialog clipped it — which looks exactly
   * like content that will not scroll.
   *
   * The Glossary tab below already used `min-h-0 flex-1` and was measured at
   * 322px, correctly bounded. All three tabs now use the pattern that works
   * rather than three variants of it.
   */
  return (
    <div className="min-h-0 flex-1 overflow-y-auto pr-3">
      <div className="space-y-4">
        {/*
         * The "26 to review" count lived in the tab LABEL until the
         * responsive audit found the third tab off-screen at 320px. It
         * belongs here anyway: a count describes the contents of this panel,
         * and a tab label is the worst place for something that wide.
         *
         * On its own line, not inline, because the sentence below reads
         * "Read straight from <filename>, so these are ..." and a badge
         * dropped into the middle of it broke the sentence in half.
         */}
        <Badge
          variant="outline"
          className="w-fit border-accent-yellow/40 text-[10px] text-accent-yellow-text"
        >
          {placeholderCount()} to review
        </Badge>
        <p className="text-sm text-muted-foreground">
          Read straight from{' '}
          <code className="rounded bg-surface-2 px-1 py-0.5 font-mono text-xs">
            engineeringAssumptions.ts
          </code>
          , so these are the values the simulation actually runs on - not a summary that could drift
          away from them.
        </p>

        {ASSUMPTION_GROUPS.map((group) => {
          const rows = ASSUMPTIONS.filter((row) => row.group === group);
          if (rows.length === 0) return null;

          return (
            <section key={group} aria-labelledby={`assumptions-${group}`}>
              <h3 id={`assumptions-${group}`} className="mb-1.5 text-sm font-semibold">
                {group}
              </h3>
              <ul className="space-y-1.5">
                {rows.map((row) => (
                  <AssumptionItem key={row.id} row={row} />
                ))}
              </ul>
            </section>
          );
        })}

        <p className="text-xs text-muted-foreground">
          “Needs review” means an engineer has not signed the value off. “Fixed by method” marks a
          choice that belongs to the numerical method rather than to the building, so there is
          nothing to confirm.
        </p>
      </div>
    </div>
  );
}

/**
 * One assumption.
 *
 * The status is carried by a word and a symbol, never by colour alone — the
 * whole point of this page is to be readable by someone assessing how much to
 * trust the output.
 */
function AssumptionItem({ row }: { row: AssumptionRow }) {
  /*
   * Stacked on a narrow screen, one row from `sm` up.
   *
   * This used to be a single flex row with the label at `flex-1 min-w-0` and
   * the value and status badge at `shrink-0`. On a 320px phone that left the
   * label about 60px once the value and badge had taken their share, and
   * "Concrete - Mass per unit floor area" came out one word per line:
   *
   *     Concrete - Mass per unit floor area     600 kg/m2   [needs review]
   *     - Mass
   *     per unit
   *     floor
   *     area
   *
   * `min-w-0` is what let it shrink that far: a flex item refuses to shrink
   * below its longest word by default, and this asked it to.
   *
   * Below `sm` the label takes its own line and the value and badge sit
   * together underneath - the same answer the questionnaire settled on.
   * Above it, nothing changes.
   */
  return (
    <li className="flex flex-col gap-1 rounded-app border border-line px-3 py-2 sm:flex-row sm:items-baseline sm:gap-x-2">
      <span className="min-w-0 sm:flex-1">
        <span className="text-sm">{row.label}</span>
        <span className="block text-xs text-muted-foreground">{row.note}</span>
      </span>

      <span className="flex items-baseline gap-2">
        <span className="font-mono-nums text-sm tabular-nums">
          {row.value}
          {row.units !== '—' ? (
            <span className="ml-1 text-xs text-muted-foreground">{row.units}</span>
          ) : null}
        </span>

        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
            row.placeholder
              ? 'bg-accent-yellow/15 text-accent-yellow-text'
              : 'bg-surface-2 text-muted-foreground'
          }`}
        >
          <span aria-hidden="true">{row.placeholder ? '☐' : '☑'}</span>{' '}
          {row.placeholder ? 'needs review' : 'fixed by method'}
        </span>
      </span>
    </li>
  );
}

/* ------------------------------------------------------------------------- */

/**
 * Floor loads, in one page.
 *
 * The left panel is where a student changes a load; this is where they can see
 * what the change means and where the presets came from. The formula is shown
 * in the same units and order as the panel, so moving between the two does not
 * require re-reading the arithmetic.
 */
function FloorLoadsTab() {
  const useIds = OCCUPANCY_IDS.filter((id) => id !== 'custom');

  return (
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-3 text-sm">
      {/*
        Dead load and live load are defined separately, not in one sentence.
        The client's revision asked for this explicitly: the two ideas were
        running together in a single paragraph and readers were mixing them up.
        Each definition keeps its own info marker as well.
      */}
      <dl className="space-y-2">
        <div className="rounded-app border border-line px-3 py-2">
          <dt className="flex items-center gap-1.5 text-sm font-medium">
            Dead load
            <GlossaryIcon term="dead load" />
          </dt>
          <dd className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            The permanent weight of a floor: the slab itself, finishes, ceilings and fixed services.
            It always counts in full as earthquake weight.
          </dd>
        </div>
        <div className="rounded-app border border-line px-3 py-2">
          <dt className="flex items-center gap-1.5 text-sm font-medium">
            Live load
            <GlossaryIcon term="live load" />
          </dt>
          <dd className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            The movable weight on a floor: people, furniture, parked cars and stored goods. Only
            part of it is counted as weight that the earthquake has to move.
          </dd>
        </div>
      </dl>

      <div className="space-y-1 rounded-app border border-line bg-surface-2 px-3 py-2.5 font-mono text-xs">
        <p>W_i = (dead + ψ × live) × A</p>
        <p>m_i = W_i × 1000 / g</p>
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">
        <span className="font-medium text-foreground">ψ</span> (psi) is the live-load participation
        factor: the share of each floor&apos;s live load counted as earthquake weight. The rest of
        the live load is on the floor but is not counted.
      </p>

      <dl className="grid grid-cols-3 gap-2">
        <div className="rounded-app border border-line px-3 py-2">
          <dt className="flex items-center gap-1 text-[11px] tracking-wide text-muted-foreground uppercase">
            Dead load default
          </dt>
          <dd className="font-mono-nums mt-0.5 text-base font-semibold">
            {LOAD_ASSUMPTIONS.defaultDeadLoadKPa}
            <span className="ml-1 text-xs font-normal text-muted-foreground">kPa</span>
          </dd>
        </div>
        <div className="rounded-app border border-line px-3 py-2">
          <dt className="flex items-center gap-1 text-[11px] tracking-wide text-muted-foreground uppercase">
            ψ default
            <GlossaryIcon term="ψ" />
          </dt>
          <dd className="font-mono-nums mt-0.5 text-base font-semibold">
            {Math.round(LOAD_ASSUMPTIONS.liveLoadParticipation * 100)}
            <span className="ml-1 text-xs font-normal text-muted-foreground">% of live</span>
          </dd>
        </div>
        <div className="rounded-app border border-line px-3 py-2">
          <dt className="text-[11px] tracking-wide text-muted-foreground uppercase">Gravity</dt>
          <dd className="font-mono-nums mt-0.5 text-base font-semibold">
            {GRAVITY_MS2}
            <span className="ml-1 text-xs font-normal text-muted-foreground">m/s²</span>
          </dd>
        </div>
      </dl>

      <section aria-labelledby="occupancy-presets-heading">
        <h3 id="occupancy-presets-heading" className="mb-1.5 text-sm font-semibold">
          Occupancy presets
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <caption className="sr-only">
              Live-load presets for each floor use, in kilopascals
            </caption>
            <thead>
              <tr className="border-b border-line text-left text-muted-foreground">
                <th scope="col" className="py-1.5 pr-3 font-medium">
                  Use
                </th>
                <th scope="col" className="py-1.5 pr-3 text-right font-medium">
                  Live load
                </th>
                <th scope="col" className="py-1.5 font-medium">
                  What it covers
                </th>
              </tr>
            </thead>
            <tbody>
              {useIds.map((id) => {
                const preset = LOAD_ASSUMPTIONS.occupancies[id];
                return (
                  <tr key={id} className="border-b border-line last:border-0">
                    <th scope="row" className="py-2 pr-3 text-left font-normal">
                      {preset.label}
                    </th>
                    <td className="font-mono-nums py-2 pr-3 text-right">
                      {preset.liveKPa.toFixed(1)} kPa
                    </td>
                    <td className="py-2 text-muted-foreground">{preset.description}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">
          A custom floor has no preset: its live load is whatever value you type in.
        </p>
      </section>

      <div className="rounded-app border border-accent-yellow/40 bg-warning-bg px-3 py-2.5 text-xs leading-relaxed text-warning-text">
        <p className="font-semibold">Changing a load does not make the building stiffer.</p>
        <p className="mt-1">
          Stiffness is calibrated from the same all-Office reference building at the default ψ, and
          is recalculated only when the geometry, material or frame changes. A heavier floor gains
          mass; its springs stay the same. That separation is deliberate, so you can see what a load
          change alone does.
        </p>
      </div>

      <p className="text-xs text-muted-foreground">
        These presets are teaching defaults. They are close to common code values, but they are
        placeholders until the engineering adviser signs them off — and they are not a substitute
        for the loads a real building actually carries.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------------- */

function GlossaryTab() {
  const [query, setQuery] = useState('');

  const entries = useMemo(() => {
    const all = Object.entries(GLOSSARY).sort(([a], [b]) => a.localeCompare(b));
    const needle = query.trim().toLowerCase();
    if (!needle) return all;
    return all.filter(
      ([term, definition]) =>
        term.toLowerCase().includes(needle) || definition.toLowerCase().includes(needle),
    );
  }, [query]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="relative shrink-0">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search terms…"
          aria-label="Search glossary terms"
          className="pl-8"
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pr-3">
        {entries.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Nothing matches “{query}”.
          </p>
        ) : (
          <dl className="space-y-2">
            {entries.map(([term, definition]) => (
              <div key={term} className="rounded-app border border-line px-3 py-2">
                <dt className="text-sm font-medium">{term}</dt>
                <dd className="text-sm text-muted-foreground">{definition}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      <p className="text-xs text-muted-foreground" role="status" aria-live="polite">
        {entries.length} of {Object.keys(GLOSSARY).length} terms
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------------- */

/**
 * The compilation of formulas, on its own tab beside the Glossary.
 *
 * The client asked for this explicitly: the formulas used for interstory
 * drift, displacement and the rest, each with a one-sentence definition, drawn
 * properly instead of as text like `m_i = W_i · 1000 / g`, so a statistician
 * can verify the math and a civil engineer can review it. Every entry names its
 * symbols too, which is what makes it reviewable rather than merely readable.
 */
function FormulasTab() {
  return (
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-3 text-sm">
      <p className="text-muted-foreground">
        Every formula the simulation uses, with what each symbol means and one sentence on what it
        does.
      </p>

      {FORMULA_GROUPS.map((group) => {
        const groupFormulas = FORMULAS.filter((formula) => formula.group === group);
        if (groupFormulas.length === 0) return null;

        return (
          <section key={group} aria-labelledby={`formulas-${group}`}>
            <h3 id={`formulas-${group}`} className="mb-1.5 text-sm font-semibold">
              {group}
            </h3>
            <dl className="space-y-2">
              {groupFormulas.map((formula) => (
                <div key={formula.id} className="rounded-app border border-line px-3 py-2">
                  <dt className="text-sm font-medium">{formula.name}</dt>
                  <dd className="mt-1 text-sm text-muted-foreground">
                    <div className="overflow-x-auto rounded-app bg-surface-2 px-2.5 py-2">
                      <FormulaLine formula={formula} />
                    </div>
                    <p className="mt-1 text-[11px]">{formula.symbols}</p>
                    <p className="mt-1.5">{formula.definition}</p>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        );
      })}
    </div>
  );
}
