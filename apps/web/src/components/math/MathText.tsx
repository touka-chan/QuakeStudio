import type { ReactNode } from 'react';

/* =========================================================================
   Math text
   -------------------------------------------------------------------------
   A dependency-free way to draw a formula properly instead of writing it as
   code-like text. The client's revision was explicit: `m_i = W_i · 1000 / g`
   is not acceptable in the reference section, and `m = (y₂ − y₁)/(x₂ − x₁)`
   is. These primitives are the smallest set that covers every formula the
   engine actually uses:

     MathExpr  the line itself, in a serif face
     V         a variable (italic, as math convention)
     Sub/Sup   subscripts and superscripts
     Frac      a stacked fraction with a real rule between numerator and
               denominator

   Numbers and units stay upright; only variables are italic. That is the
   convention a reviewer expects, and it is what makes the formulas read as
   math rather than as emphasized prose.
   ========================================================================= */

/** One formula line. `block` lets it sit on its own row in a list. */
export function MathExpr({ children, block }: { children: ReactNode; block?: boolean }) {
  /*
   * No text colour of its own, on purpose. The same expression is drawn on a
   * normal surface and inside a tooltip, and a tooltip inverts the colours
   * (light background in dark mode). Forcing `text-foreground` made the
   * formula white-on-white inside the tooltip while the explanation beside it
   * stayed readable. Inheriting is what keeps both readable.
   */
  return (
    <span className={`font-serif text-[15px] leading-loose ${block ? 'block' : ''}`}>
      {children}
    </span>
  );
}

/** A variable name: italic, the way math is typeset. */
export function V({ children }: { children: ReactNode }) {
  return <span className="italic">{children}</span>;
}

export function Sub({ children }: { children: ReactNode }) {
  return <sub className="text-[0.7em]">{children}</sub>;
}

export function Sup({ children }: { children: ReactNode }) {
  return <sup className="text-[0.7em]">{children}</sup>;
}

/** A stacked fraction: numerator over denominator with a rule between. */
export function Frac({ num, den }: { num: ReactNode; den: ReactNode }) {
  return (
    <span className="mx-1 inline-flex flex-col items-center align-middle leading-tight">
      <span className="border-b border-current px-1.5 pb-0.5">{num}</span>
      <span className="px-1.5 pt-0.5">{den}</span>
    </span>
  );
}
