import { Check, RotateCcw } from 'lucide-react';

import { TermTip, type GlossaryTerm } from './Glossary';
import { FieldRow } from './FieldRow';
import {
  DEFAULT_BUILDING,
  FOUNDATION_TYPES,
  FOUNDATION_TYPE_IDS,
  FRAME_TYPES,
  GEOMETRY,
  MATERIALS,
  SITE_DEFAULTS,
  SOIL_TYPES,
  SOIL_TYPE_IDS,
  effectiveFoundationStiffnessFactor,
  type FoundationTypeId,
  type FrameTypeId,
  type MaterialId,
  type SoilTypeId,
} from '@/config/engineeringAssumptions';
import { useConfigStore } from '@/store/configStore';
import { sideIndex, type CompareSide } from '@/store/compareStore';

/* =========================================================================
   Building controls — Step 1
   -------------------------------------------------------------------------
   Sliders for the four dimensions, then material and frame type as segmented
   choice groups (a dropdown would hide the options behind a click).

   Every field validates as you type. The brief asks for inline, friendly
   errors, so the message is the one a student can act on, not a Zod dump.
   ========================================================================= */

const MATERIAL_IDS = Object.keys(MATERIALS) as MaterialId[];
const FRAME_IDS: FrameTypeId[] = ['moment', 'braced'];

const FRAME_HELP: Record<FrameTypeId, string> = {
  moment: 'Rigid corners join beams and columns. The frame bends rather than folding inward.',
  braced: 'Diagonal braces stiffen the frame, so it resists sideways movement much more strongly.',
};

/**
 * One line per material, shown under the group for the selected one.
 *
 * The damping percentage is on each button and in the tooltip, so this line
 * explains what that number DOES - a student reading "5%" alone learns
 * nothing about why concrete settles faster than steel.
 */
const MATERIAL_HELP: Record<MaterialId, string> = {
  concrete: 'Heavy and strongly damped, so the shaking settles quickly.',
  steel: 'Light with little damping, so it sways longer after shaking.',
  composite: 'Between concrete and steel in both weight and damping.',
  wood: 'The lightest material, and the most damped.',
};

/**
 * What the badge number on each option means.
 *
 * The badges are short by design - "5%", "×2.0" - so the caption under the
 * group spells them out once. Without this the numbers are just decoration:
 * a student can read "Soft soil ×1.35" and still not know 1.35 of what.
 */
const HINT_NOTES = {
  damping: 'The % is the damping ratio: how quickly the shaking dies away.',
  frameStiffness: 'The × is the stiffness multiplier: a higher number means a stiffer frame.',
  shaking: 'The × is the shaking multiplier: a higher number means stronger shaking.',
  baseStiffness: 'The × is the stiffness multiplier: a higher number means a stiffer base.',
} as const;

/**
 * Building controls for one side of the comparison.
 *
 * In single mode `side` is always 'A' and the controls write to building A.
 * In comparison mode the controls write to whichever side the user is editing,
 * so the same sliders drive every building without duplicating the UI.
 *
 * The side's own index is what indexes the store, so B, C and D are the same
 * code path rather than three near-copies of it.
 */
export function BuildingControls({ side = 'A' }: { side?: CompareSide }) {
  const index = sideIndex(side);
  const building = useConfigStore((s) =>
    index === 0 ? s.displayBuilding : (s.displayCompareBuildings[index - 1] ?? s.displayBuilding),
  );
  const setBuilding = useConfigStore((s) => s.setBuilding);
  const setCompareBuilding = useConfigStore((s) => s.setCompareBuilding);

  const apply = (patch: Partial<typeof building>) =>
    index === 0 ? setBuilding(patch) : setCompareBuilding(index - 1, patch);

  const heightM = building.floors * building.floorHeightM;

  return (
    <div className="space-y-5">
      <FieldRow
        label="Floors"
        value={building.floors}
        min={GEOMETRY.minFloors}
        max={GEOMETRY.maxFloors}
        step={1}
        onChange={(floors) => apply({ floors })}
        display={String(building.floors)}
        help={`How many storeys the building has. Between ${GEOMETRY.minFloors} and ${GEOMETRY.maxFloors}.`}
      />

      <FieldRow
        label="Floor height"
        value={building.floorHeightM}
        min={GEOMETRY.floorHeightM.min}
        max={GEOMETRY.floorHeightM.max}
        step={GEOMETRY.floorHeightM.step}
        onChange={(floorHeightM) => apply({ floorHeightM })}
        display={building.floorHeightM.toFixed(1)}
        unit="m"
        help="Height from one floor to the next. Taller floors make the building taller overall."
      />

      <FieldRow
        label="Width"
        value={building.widthM}
        min={GEOMETRY.widthM.min}
        max={GEOMETRY.widthM.max}
        step={GEOMETRY.widthM.step}
        onChange={(widthM) => apply({ widthM })}
        display={building.widthM.toFixed(0)}
        unit="m"
        help="The front-to-back size shown in the 3D view."
      />

      <FieldRow
        label="Depth"
        value={building.depthM}
        min={GEOMETRY.depthM.min}
        max={GEOMETRY.depthM.max}
        step={GEOMETRY.depthM.step}
        onChange={(depthM) => apply({ depthM })}
        display={building.depthM.toFixed(0)}
        unit="m"
        help="How far the building extends away from you."
      />

      <ChoiceGroup
        legend="Material"
        options={MATERIAL_IDS.map((id) => ({
          value: id,
          label: MATERIALS[id].label,
          hint: `${Math.round(MATERIALS[id].dampingRatio * 100)}%`,
        }))}
        value={building.material}
        onChange={(material) => apply({ material: material as MaterialId })}
        optionHelp={Object.fromEntries(
          MATERIAL_IDS.map((id) => [id, `${MATERIAL_HELP[id]} ${HINT_NOTES.damping}`]),
        )}
        glossary="damping"
      />

      <ChoiceGroup
        legend="Frame type"
        options={FRAME_IDS.map((id) => ({
          value: id,
          label: FRAME_TYPES[id].label,
          hint: `×${FRAME_TYPES[id].stiffnessFactor.toFixed(1)}`,
        }))}
        value={building.frameType}
        onChange={(frameType) => apply({ frameType: frameType as FrameTypeId })}
        optionHelp={Object.fromEntries(
          FRAME_IDS.map((id) => [id, `${FRAME_HELP[id]} ${HINT_NOTES.frameStiffness}`]),
        )}
        glossary={building.frameType === 'moment' ? 'moment frame' : 'braced frame'}
      />

      {/*
        A divider, because everything above belongs to the building and
        everything below to the ground it stands on. The two were mixed in one
        column with no cue that soil is a SITE property.
      */}
      <div className="flex items-center gap-2 pt-1" aria-hidden="true">
        <span className="h-px flex-1 bg-line" />
        <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
          Site
        </span>
        <span className="h-px flex-1 bg-line" />
      </div>

      {/*
        Soil and foundation joined the building panel with the client's
        site-factor revision. Each group shows ONE caption: the selected
        option's description. The placeholder warning that used to repeat
        under both groups is stated once, below them.
      */}
      <ChoiceGroup
        legend="Soil type"
        options={SOIL_TYPE_IDS.map((id) => ({
          value: id,
          label: SOIL_TYPES[id].label,
          hint: `×${SOIL_TYPES[id].shakingFactor.toFixed(2)}`,
        }))}
        value={building.soilType ?? SITE_DEFAULTS.soilType}
        onChange={(soilType) => apply({ soilType: soilType as SoilTypeId })}
        optionHelp={Object.fromEntries(
          SOIL_TYPE_IDS.map((id) => [id, `${SOIL_TYPES[id].description} ${HINT_NOTES.shaking}`]),
        )}
        glossary="soil type"
      />

      <ChoiceGroup
        legend="Foundation"
        options={FOUNDATION_TYPE_IDS.map((id) => ({
          value: id,
          label: FOUNDATION_TYPES[id].label,
          // The × on a foundation is the value for the soil selected above:
          // soil and foundation work as a pair, so the same shallow footing
          // is softer on clay than on rock. Showing the bare foundation
          // factor would promise stiffness the pairing does not deliver.
          hint: `×${effectiveFoundationStiffnessFactor(building.soilType ?? SITE_DEFAULTS.soilType, id).toFixed(2)}`,
        }))}
        value={building.foundationType ?? SITE_DEFAULTS.foundationType}
        onChange={(foundationType) => apply({ foundationType: foundationType as FoundationTypeId })}
        optionHelp={Object.fromEntries(
          FOUNDATION_TYPE_IDS.map((id) => [
            id,
            `${FOUNDATION_TYPES[id].description} On ${SOIL_TYPES[building.soilType ?? SITE_DEFAULTS.soilType].label.toLowerCase()} soil its stiffness here is ×${effectiveFoundationStiffnessFactor(building.soilType ?? SITE_DEFAULTS.soilType, id).toFixed(2)}. ${HINT_NOTES.baseStiffness}`,
          ]),
        )}
        glossary="foundation"
      />

      <p className="text-xs text-muted-foreground">
        Soil and foundation work together: the foundation × already reflects the soil selected above
        — a shallow foundation on clay or organic soil is softer, while a deep foundation reaches
        past weak surface soil. Soil and foundation factors are placeholders pending engineer
        review.
      </p>

      <p className="rounded-app bg-surface-2 px-3 py-2 text-xs text-muted-foreground">
        Total height <span className="font-mono-nums text-foreground">{heightM.toFixed(1)} m</span>{' '}
        · <span className="font-mono-nums text-foreground">{building.floors}</span> floors · floor
        area{' '}
        <span className="font-mono-nums text-foreground">
          {(building.widthM * building.depthM).toFixed(0)} m²
        </span>
      </p>

      <button
        type="button"
        onClick={() =>
          apply({
            material: DEFAULT_BUILDING.material,
            frameType: DEFAULT_BUILDING.frameType,
            soilType: SITE_DEFAULTS.soilType,
            foundationType: SITE_DEFAULTS.foundationType,
          })
        }
        className="flex items-center gap-1 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
      >
        <RotateCcw className="size-3" aria-hidden="true" />
        Reset material, frame and site
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------------- */

type ChoiceOption = { value: string; label: string; hint?: string };

function ChoiceGroup({
  legend,
  options,
  value,
  onChange,
  help,
  optionHelp,
  glossary,
}: {
  legend: string;
  options: ChoiceOption[];
  value: string;
  onChange: (value: string) => void;
  help?: string;
  optionHelp?: Record<string, string>;
  /** Glossary term behind the ⓘ beside the legend. */
  glossary?: GlossaryTerm;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 flex items-center gap-1.5 text-sm">
        {legend}
        <TermTip term={glossary} />
      </legend>
      <div
        role="radiogroup"
        aria-label={legend}
        className="flex flex-wrap gap-1 overflow-hidden rounded-app bg-surface-2 p-1"
      >
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              title={optionHelp?.[option.value]}
              onClick={() => onChange(option.value)}
              // Sized to its own label, then given a share of whatever is
              // left over.
              //
              // This used to be `basis-[calc(50%-2px)] sm:basis-[calc(25%-3px)]`,
              // which picks a column count from the VIEWPORT width. That is the
              // wrong question: on the desktop layout this group sits in a fixed
              // 287px sidebar, so `sm:` (a 640px viewport) forced 4 columns of
              // 67px into 287px. "Composite" alone needs 66px of text plus 16px
              // of padding, so it overflowed - and since the group clips with
              // `overflow-hidden`, the last label was cut off at the edge.
              //
              // `grow` with `basis-auto`, NOT `flex-1`: `flex-1` is
              // `flex: 1 1 0%`, a basis of zero, so every button still grows to
              // exactly the same width and the labels still do not fit. With
              // `basis-auto` each button starts at its own label width and
              // `grow` hands out the remainder.
              //
              // The row now fits by construction and wraps only when the labels
              // genuinely cannot - decided by the space available rather than by
              // a breakpoint guess about the viewport.
              // `min-h-11` on a coarse pointer.
              //
              // These measured 31px tall, just under the 40px floor the audit
              // reports. A segmented control is allowed to be chunky, so rather
              // than shrugging at it, the height goes to the 44px standard
              // only where a finger is actually the input. `pointer: coarse`
              // rather than a width breakpoint, because a touchscreen laptop is
              // wide and still touch-driven.
              className={`min-w-0 grow basis-auto rounded-app px-2 py-1.5 text-center text-sm transition-colors pointer-coarse:min-h-11 ${
                selected
                  ? 'bg-primary font-medium text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {/*
                Check + label + optional number. The check makes the selection
                readable without relying on the green fill alone, and the
                hint puts the factor (×1.35, 5%) where the choice is made
                instead of burying it in prose below.

                The check SLOT is always there, empty when not selected: the
                button's width must not change when it becomes selected, or
                the row rewraps and the whole group jumps (Wood alone on its
                own full-width row, etc.).
              */}
              <span className="flex min-w-0 items-center justify-center gap-1">
                <span
                  aria-hidden="true"
                  className="inline-flex size-3 shrink-0 items-center justify-center"
                >
                  {selected ? <Check className="size-3" /> : null}
                </span>
                <span className="truncate">{option.label}</span>
                {option.hint ? (
                  <span className="shrink-0 text-[10px] font-normal opacity-80">{option.hint}</span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
      {/*
        ONE caption, never two stacked paragraphs.

        The selected option's definition stays on screen, not only in a hover
        title. The client's revision asked for it plainly: not everyone knows a
        tooltip is there, so the moment/braced explanation must be readable
        without discovering the hover.

        When a group has both an option description and a general note, the
        option description wins: two lines of grey text under one control read
        as duplicated copy, which is exactly what the client's "organize the
        descriptions" revision pointed at. A general note that still matters is
        stated once for the whole section instead.
      */}
      {(optionHelp?.[value] ?? help) ? (
        <p className="mt-1.5 text-xs text-muted-foreground">{optionHelp?.[value] ?? help}</p>
      ) : null}
    </fieldset>
  );
}
