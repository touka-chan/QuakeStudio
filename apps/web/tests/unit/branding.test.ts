import { describe, expect, it } from 'vitest';

import { brandingSchema } from '@/content/schema';
import {
  brandPalette,
  contentThemeCss,
  contrastRatio,
  deriveDarkColor,
  readableForeground,
} from '@/content/theme';

/* ==========================================================================
   Revisions 16/17 — custom logo and brand colours.

   The promises: a document saved before these fields existed still parses
   (the logo falls back to the glyph, colours to the compiled palette), a
   dark-mode partner colour is derived rather than stored, and button text
   always gets the more readable of black/white.
   ========================================================================== */

const baseBranding = {
  appName: 'QuakeStudio',
  documentTitle: 'QuakeStudio',
  metaDescription: 'An educational simulator.',
  logoIcon: 'building',
  disclaimerShort: 'Short.',
  disclaimerLong: 'Long disclaimer.',
};

describe('branding schema migration', () => {
  it('fills logo and colour defaults for a pre-revision document', () => {
    const parsed = brandingSchema.safeParse(baseBranding);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.logoImage).toBeNull();
      expect(parsed.data.brandPrimary).toBe('#15803d');
      expect(parsed.data.brandAccent).toBe('#ca8a04');
    }
  });

  it('accepts a small logo data URL and rejects anything else', () => {
    const ok = brandingSchema.safeParse({
      ...baseBranding,
      logoImage: 'data:image/png;base64,iVBORw0KGgo=',
    });
    expect(ok.success).toBe(true);

    const bad = brandingSchema.safeParse({
      ...baseBranding,
      logoImage: 'https://example.com/logo.png',
    });
    expect(bad.success).toBe(false);
  });
});

describe('brand palette derivation', () => {
  it('derives a lighter dark-mode primary with readable foreground', () => {
    const dark = deriveDarkColor('#15803d');
    expect(dark).not.toBe('#15803d');
    const palette = brandPalette({ brandPrimary: '#15803d', brandAccent: '#ca8a04' });
    expect(palette.dark.primary).toBe(dark);
    expect(
      contrastRatio(palette.dark.primary, palette.dark.primaryForeground),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(palette.light.primary, palette.light.primaryForeground),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it('chooses black or white text by contrast, never by habit', () => {
    expect(readableForeground('#15803d')).toBe('#ffffff');
    expect(readableForeground('#facc15')).toBe('#0f172a');
    expect(readableForeground('#ffffff')).toBe('#0f172a');
  });

  it('emits the brand variables into the runtime theme CSS', () => {
    const css = contentThemeCss({ brandPrimary: '#1d4ed8', brandAccent: '#b45309' });
    expect(css).toContain('--primary: #1d4ed8;');
    expect(css).toContain(`--primary: ${deriveDarkColor('#1d4ed8')};`);
    expect(css).toContain('--accent-yellow: #b45309;');
  });
});
