import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { MetricInfo } from '@/components/charts/MetricCard';
import { FORMULA_GROUPS, FORMULAS, formulaById } from '@/config/formulas';

/* ==========================================================================
   The ⓘ on a result card.

   The client's revision said the green info icons showed nothing when hovered
   or clicked, and asked for the formula behind each value plus a short
   explanation. Radix tooltips do not open in jsdom, so the tooltip BODY is
   tested directly: that is the part that carries the revision.
   ========================================================================== */

describe('metric info', () => {
  it('shows the formula behind the number, then the explanation', () => {
    render(<MetricInfo formulaId="peak-displacement" help="The furthest any floor moved." />);

    // δ is the peak-displacement symbol.
    expect(screen.getByText('δ')).toBeInTheDocument();
    // …and the symbols are named, so the formula is readable, not just shown.
    expect(screen.getByText(/largest floor displacement/i)).toBeInTheDocument();
    expect(screen.getByText(/the furthest any floor moved/i)).toBeInTheDocument();
  });

  it('puts the formula first and the explanation after it', () => {
    const { container } = render(
      <MetricInfo formulaId="fundamental-period" help="How long one sway takes." />,
    );
    const text = container.textContent ?? '';
    expect(text.indexOf('ω')).toBeLessThan(text.indexOf('How long one sway takes'));
  });

  it('falls back to the explanation alone when there is no formula', () => {
    render(<MetricInfo help="Just an explanation." />);
    expect(screen.getByText('Just an explanation.')).toBeInTheDocument();
  });

  it('has a formula for every metric card that asks for one', () => {
    // These are the ids ResultsPanel passes to the three headline cards.
    for (const id of ['peak-displacement', 'max-drift', 'fundamental-period']) {
      expect(formulaById(id), `${id} is missing from the formula catalogue`).toBeDefined();
    }
  });

  it('gives every formula a name, a definition and a rendered group', () => {
    const ids = FORMULAS.map((formula) => formula.id);
    expect(new Set(ids).size, 'formula ids must be unique').toBe(ids.length);

    for (const formula of FORMULAS) {
      expect(formula.name.trim(), `${formula.id} needs a name`).not.toBe('');
      expect(formula.definition.trim(), `${formula.id} needs a definition`).not.toBe('');
      expect(formula.symbols.trim(), `${formula.id} needs its symbols named`).not.toBe('');
      expect(FORMULA_GROUPS, `${formula.id} is in an unrendered group`).toContain(formula.group);
    }
  });
});
