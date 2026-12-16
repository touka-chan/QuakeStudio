import { OCCUPANCY_COLORS, OCCUPANCY_IDS } from '@/config/engineeringAssumptions';
import { DRIFT_BANDS } from '@/lib/driftScale';

/* =========================================================================
   Content-driven theme CSS.

   The admin-editable colours are layered on top of tokens.css at runtime:
   occupancy slab tints, drift bands, and — since revision 17 — the brand
   colours. The brand primary/accent are chosen once (for light mode); their
   dark-mode counterparts are derived by inverting lightness, and the
   foreground text colour on the primary is whichever of white/black reads
   better, so a brand colour can never silently produce unreadable buttons.

   Data-viz colours (drift bands, chart series) are NOT derived: hue carries
   meaning there, so they stay exactly what the admin set per band.
   ========================================================================= */

type Rgb = { r: number; g: number; b: number };
type Hsl = { h: number; s: number; l: number };

export function hexToRgb(hex: string): Rgb {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return { r: 0, g: 0, b: 0 };
  const value = parseInt(match[1]!, 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

function rgbToHsl({ r, g, b }: Rgb): Hsl {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
  else if (max === gn) h = ((bn - rn) / d + 2) * 60;
  else h = ((rn - gn) / d + 4) * 60;
  return { h, s, l };
}

function hslToHex({ h, s, l }: Hsl): string {
  const hue = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;
  let rn = 0;
  let gn = 0;
  let bn = 0;
  if (hue < 60) [rn, gn, bn] = [c, x, 0];
  else if (hue < 120) [rn, gn, bn] = [x, c, 0];
  else if (hue < 180) [rn, gn, bn] = [0, c, x];
  else if (hue < 240) [rn, gn, bn] = [0, x, c];
  else if (hue < 300) [rn, gn, bn] = [x, 0, c];
  else [rn, gn, bn] = [c, 0, x];
  const to = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${to(rn)}${to(gn)}${to(bn)}`;
}

/** Dark-mode partner of a brand colour: same hue, lightness inverted into a readable band. */
export function deriveDarkColor(hex: string): string {
  const { h, s, l } = rgbToHsl(hexToRgb(hex));
  const darkL = Math.min(0.82, Math.max(0.55, 1 - l));
  return hslToHex({ h, s, l: darkL });
}

/** Accent colour dark enough to read as text on a light surface. */
export function readableAccentText(hex: string, darkMode: boolean): string {
  const { h, s, l } = rgbToHsl(hexToRgb(hex));
  return darkMode
    ? hslToHex({ h, s, l: Math.min(0.85, Math.max(0.72, l)) })
    : hslToHex({ h, s, l: Math.min(l, 0.34) });
}

function luminance({ r, g, b }: Rgb): number {
  const channel = (v: number) => {
    const n = v / 255;
    return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(aHex: string, bHex: string): number {
  const a = luminance(hexToRgb(aHex));
  const b = luminance(hexToRgb(bHex));
  const [hi, lo] = a >= b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

/** White or near-black, whichever reads better on this background. */
export function readableForeground(backgroundHex: string): string {
  return contrastRatio(backgroundHex, '#ffffff') >= contrastRatio(backgroundHex, '#0f172a')
    ? '#ffffff'
    : '#0f172a';
}

export type BrandPalette = {
  light: { primary: string; primaryForeground: string; accent: string; accentText: string };
  dark: { primary: string; primaryForeground: string; accent: string; accentText: string };
};

/** The full brand palette for both themes, derived from the two admin picks. */
export function brandPalette(brand: { brandPrimary?: string; brandAccent?: string }): BrandPalette {
  const primary = brand.brandPrimary ?? '#15803d';
  const accent = brand.brandAccent ?? '#ca8a04';
  const darkPrimary = deriveDarkColor(primary);
  const darkAccent = deriveDarkColor(accent);
  return {
    light: {
      primary,
      primaryForeground: readableForeground(primary),
      accent,
      accentText: readableAccentText(accent, false),
    },
    dark: {
      primary: darkPrimary,
      primaryForeground: readableForeground(darkPrimary),
      accent: darkAccent,
      accentText: readableAccentText(darkAccent, true),
    },
  };
}

export function contentThemeCss(brand?: { brandPrimary?: string; brandAccent?: string }): string {
  const light: string[] = [];
  const dark: string[] = [];
  const palette = brandPalette(brand ?? {});

  light.push(`--primary: ${escape(palette.light.primary)};`);
  light.push(`--primary-fg: ${escape(palette.light.primaryForeground)};`);
  light.push(`--accent-yellow: ${escape(palette.light.accent)};`);
  light.push(`--accent-yellow-text: ${escape(palette.light.accentText)};`);
  dark.push(`--primary: ${escape(palette.dark.primary)};`);
  dark.push(`--primary-fg: ${escape(palette.dark.primaryForeground)};`);
  dark.push(`--accent-yellow: ${escape(palette.dark.accent)};`);
  dark.push(`--accent-yellow-text: ${escape(palette.dark.accentText)};`);

  for (const id of OCCUPANCY_IDS) {
    light.push(`--load-${id}: ${escape(OCCUPANCY_COLORS[id].colorLight)};`);
    dark.push(`--load-${id}: ${escape(OCCUPANCY_COLORS[id].colorDark)};`);
  }

  DRIFT_BANDS.forEach((band, index) => {
    light.push(`--drift-${index + 1}: ${escape(band.colorLight)};`);
    dark.push(`--drift-${index + 1}: ${escape(band.colorDark)};`);
  });

  return `:root {\n  ${light.join('\n  ')}\n}\n.dark {\n  ${dark.join('\n  ')}\n}\n`;
}

function escape(value: string): string {
  return value.replace(/[<>&]/g, '');
}
