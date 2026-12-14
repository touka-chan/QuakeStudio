import { useEffect, useId, useState } from 'react';

import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { TermTip, type GlossaryTerm } from './Glossary';

/* =========================================================================
   FieldRow — the one control used by every numeric setting
   -------------------------------------------------------------------------
   Label on the left with its value right-aligned in mono, slider beneath, and
   an optional glossary tooltip. Keeping every setting on this one component
   is what makes the left panel feel consistent.

   The slider is keyboard operable and carries an accessible name and an
   aria-valuetext in real units ("3 metres"), not a raw number.

   EDITABLE VALUES

   Some settings are easier to type than to drag — a random seed is the first
   one: the slider is useful for exploring, but reproducing a run means typing
   the exact number the client's revision asked for. `editable` swaps the
   right-hand readout for a number input and keeps the slider underneath, so
   both ways of setting the value stay available.
   ========================================================================= */

export type FieldRowProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  /** Value shown to the user, already formatted. */
  display?: string;
  /** Appended after the display value, e.g. "m" or "g". */
  unit?: string;
  glossary?: GlossaryTerm;
  /** Long explanation shown in an info tooltip. */
  help?: string;
  disabled?: boolean;
  /** Non-blocking problem with this field. */
  error?: string;
  /** Show a number input beside the slider so the value can be typed. */
  editable?: boolean;
};

export function FieldRow({
  label,
  value,
  min,
  max,
  step,
  onChange,
  display,
  unit,
  glossary,
  help,
  disabled,
  error,
  editable,
}: FieldRowProps) {
  const id = useId();
  const inputId = `${id}-value`;

  const text = display ?? String(value);
  const unitSuffix = unit ? ` ${unit}` : '';

  /*
   * The input keeps its own text while it is being typed in.
   *
   * Writing straight from `value` would fight the user: clearing the box to
   * retype gives an empty string, which parses to 0, which snaps the slider to
   * its minimum mid-keystroke. Only a text that parses inside the documented
   * range is committed, and on blur an invalid one snaps back to the last
   * accepted value rather than leaving the field lying.
   */
  const [draft, setDraft] = useState(String(value));
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDraft(String(value));
  }, [value]);

  return (
    <div className={disabled ? 'opacity-50' : undefined}>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <label htmlFor={editable ? inputId : id} className="text-sm">
            {label}
          </label>
          <TermTip term={glossary} help={help} />
        </div>
        {editable ? (
          <span className="flex items-center gap-1">
            <Input
              id={inputId}
              type="number"
              inputMode="numeric"
              min={min}
              max={max}
              step={step}
              value={draft}
              disabled={disabled}
              onChange={(event) => {
                const next = event.target.value;
                setDraft(next);
                const parsed = Number(next);
                if (
                  next.trim() !== '' &&
                  Number.isFinite(parsed) &&
                  parsed >= min &&
                  parsed <= max
                ) {
                  onChange(parsed);
                }
              }}
              onBlur={() => {
                const parsed = Number(draft);
                if (
                  draft.trim() === '' ||
                  !Number.isFinite(parsed) ||
                  parsed < min ||
                  parsed > max
                ) {
                  setDraft(String(value));
                }
              }}
              className="h-7 w-24 text-right text-sm"
            />
            {unit ? <span className="text-xs text-muted-foreground">{unit}</span> : null}
          </span>
        ) : (
          <span
            className={`font-mono-nums text-sm ${error ? 'text-danger' : 'text-primary'}`}
            aria-live="polite"
          >
            {text}
            {unitSuffix}
          </span>
        )}
      </div>

      <Slider
        id={id}
        value={[value]}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onValueChange={(next) => onChange(next[0] ?? value)}
        aria-label={label}
        aria-valuetext={`${text}${unitSuffix}`}
        aria-invalid={error ? true : undefined}
      />

      {error ? (
        <p className="mt-1.5 text-xs text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
