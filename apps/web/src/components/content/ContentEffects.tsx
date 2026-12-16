import { useEffect } from 'react';

import { BRANDING } from '@/content/branding';
import { brandPalette, contentThemeCss } from '@/content/theme';

/* =========================================================================
   Content side effects
   -------------------------------------------------------------------------
   Title, description, the browser theme colour, the tab icon and the
   editable colours. Mounted once by both the simulator and the admin, and
   intentionally invisible.

   A custom logo image (revision 16) replaces the tab icon at runtime; the
   installed-app (PWA) icons remain build assets, which is stated in the
   admin so nobody expects them to change from a settings page.
   ========================================================================= */

function setMetaThemeColor(mediaFragment: string, content: string): void {
  let meta = document.querySelector<HTMLMetaElement>(
    `meta[name="theme-color"][media*="${mediaFragment}"]`,
  );
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.setAttribute('media', `(prefers-color-scheme: ${mediaFragment})`);
    document.head.appendChild(meta);
  }
  meta.content = content;
}

function setIcon(rels: string[], href: string): void {
  for (const rel of rels) {
    let link = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
    if (!link) continue;
    link.href = href;
    // A data URL needs no sizes/type contract, and a stale png type would
    // make some browsers ignore the icon entirely.
    if (href.startsWith('data:')) {
      link.removeAttribute('sizes');
      link.removeAttribute('type');
    }
  }
}

export function ContentEffects() {
  useEffect(() => {
    document.title = BRANDING.documentTitle;

    let description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!description) {
      description = document.createElement('meta');
      description.name = 'description';
      document.head.appendChild(description);
    }
    description.content = BRANDING.metaDescription;

    const palette = brandPalette(BRANDING);
    setMetaThemeColor('light', palette.light.primary);
    setMetaThemeColor('dark', palette.dark.primary);

    if (BRANDING.logoImage) {
      setIcon(['icon', 'apple-touch-icon'], BRANDING.logoImage);
    } else {
      setIcon(['icon'], '/favicon-32.png');
      setIcon(['apple-touch-icon'], '/apple-touch-icon.png');
    }

    const id = 'quakestudio-content-theme';
    let style = document.getElementById(id) as HTMLStyleElement | null;
    if (!style) {
      style = document.createElement('style');
      style.id = id;
      document.head.appendChild(style);
    }
    style.textContent = contentThemeCss(BRANDING);
  }, []);

  return null;
}
