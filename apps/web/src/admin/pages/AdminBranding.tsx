import React from 'react';
import { useEffect, useState } from 'react';

import { brandingSchema } from '@/content/schema';
import { brandPalette, contrastRatio } from '@/content/theme';
import { LOGO_ICONS } from '@/content/types';
import { useAdminContent } from '../AdminContext';
import { showSaved } from '../adminToast';
import {
  AdminInput,
  AdminSelect,
  AdminTextarea,
  Field,
  IssueList,
  SaveButton,
  SectionCard,
} from '../AdminForms';

export function AdminBranding() {
  const { content, update, errors } = useAdminContent();
  const [draft, setDraft] = useState(content.branding);
  const [localErrors, setLocalErrors] = useState<{ path: string; message: string }[]>([]);
  const [logoError, setLogoError] = useState<string | null>(null);

  // The provider can replace the document after a reload or a server restore.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setDraft(content.branding), [content.branding]);

  const palette = brandPalette(draft);

  function issue(path: string) {
    return (
      localErrors.find((item) => item.path === path)?.message ||
      errors.find((item) => item.path === path)?.message
    );
  }

  async function onLogoFile(file: File | undefined) {
    setLogoError(null);
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setLogoError('Choose a PNG, JPEG or WebP image.');
      return;
    }
    if (file.size > 2_000_000) {
      setLogoError('That image is over 2 MB. Choose a smaller one.');
      return;
    }
    try {
      const dataUrl = await downscaleLogo(file);
      if (dataUrl.length > 200_000) {
        setLogoError('That image is still too large after resizing. Try a simpler logo.');
        return;
      }
      setDraft((current) => ({ ...current, logoImage: dataUrl }));
    } catch {
      setLogoError('That image could not be read. Try a different file.');
    }
  }

  function save(event: React.FormEvent) {
    event.preventDefault();
    const parsed = brandingSchema.safeParse(draft);
    if (!parsed.success) {
      setLocalErrors(
        parsed.error.issues.map((item) => ({
          path: item.path.join('.'),
          message: item.message,
        })),
      );
      return;
    }
    setLocalErrors([]);
    update((document) => {
      document.branding = parsed.data;
    });
    showSaved();
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <IssueList issues={[...localErrors, ...errors]} />

      <SectionCard title="Identity" description="The name and icon students see across the app.">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="App name" error={issue('appName')}>
            <AdminInput
              value={draft.appName}
              onChange={(event) => setDraft({ ...draft, appName: event.target.value })}
            />
          </Field>
          <Field label="Document title" error={issue('documentTitle')}>
            <AdminInput
              value={draft.documentTitle}
              onChange={(event) => setDraft({ ...draft, documentTitle: event.target.value })}
            />
          </Field>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Field
            label="Logo glyph"
            error={issue('logoIcon')}
            hint="Used when no custom logo image is uploaded below. The installed-app icon is a build asset and does not change here."
          >
            <AdminSelect
              value={draft.logoIcon}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  logoIcon: event.target.value as typeof draft.logoIcon,
                })
              }
            >
              {LOGO_ICONS.map((icon) => (
                <option key={icon} value={icon}>
                  {icon}
                </option>
              ))}
            </AdminSelect>
          </Field>
          <Field label="Meta description" error={issue('metaDescription')}>
            <AdminInput
              value={draft.metaDescription}
              onChange={(event) => setDraft({ ...draft, metaDescription: event.target.value })}
            />
          </Field>
        </div>
        <div className="mt-4 border-t border-line pt-4">
          <Field
            label="Custom logo image"
            hint="Replaces the glyph in the app mark and the browser-tab icon. Resized to at most 256 px, so large files are fine."
          >
            <div className="flex flex-wrap items-center gap-3">
              <div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-app bg-primary text-primary-foreground">
                {draft.logoImage ? (
                  <img src={draft.logoImage} alt="Custom logo" className="size-full object-cover" />
                ) : (
                  <span className="px-1 text-center text-[10px] leading-tight break-words">
                    {draft.logoIcon}
                  </span>
                )}
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-app border border-line px-3 py-2 text-sm hover:bg-surface-2">
                Upload logo
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={(event) => {
                    void onLogoFile(event.target.files?.[0]);
                    event.target.value = '';
                  }}
                />
              </label>
              {draft.logoImage ? (
                <button
                  type="button"
                  className="text-sm text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                  onClick={() => setDraft({ ...draft, logoImage: null })}
                >
                  Remove custom logo
                </button>
              ) : null}
            </div>
            {logoError ? <p className="mt-2 text-sm text-destructive">{logoError}</p> : null}
            {issue('logoImage') ? (
              <p className="mt-2 text-sm text-destructive">{issue('logoImage')}</p>
            ) : null}
          </Field>
        </div>
      </SectionCard>

      <SectionCard
        title="Colours"
        description="The main website colours. Dark mode is derived automatically by inverting lightness, and button text colour is chosen for readability."
      >
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Primary colour" error={issue('brandPrimary')}>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={draft.brandPrimary}
                onChange={(event) => setDraft({ ...draft, brandPrimary: event.target.value })}
                className="size-9 shrink-0 cursor-pointer rounded-app border border-line bg-transparent p-0.5"
                aria-label="Pick the primary colour"
              />
              <AdminInput
                value={draft.brandPrimary}
                onChange={(event) => setDraft({ ...draft, brandPrimary: event.target.value })}
              />
            </div>
          </Field>
          <Field label="Accent colour" error={issue('brandAccent')}>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={draft.brandAccent}
                onChange={(event) => setDraft({ ...draft, brandAccent: event.target.value })}
                className="size-9 shrink-0 cursor-pointer rounded-app border border-line bg-transparent p-0.5"
                aria-label="Pick the accent colour"
              />
              <AdminInput
                value={draft.brandAccent}
                onChange={(event) => setDraft({ ...draft, brandAccent: event.target.value })}
              />
            </div>
          </Field>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {(
            [
              ['Light mode', palette.light],
              ['Dark mode (derived)', palette.dark],
            ] as const
          ).map(([label, colours]) => (
            <div key={label} className="rounded-app border border-line p-3">
              <p className="mb-2 text-xs font-medium text-muted-foreground">{label}</p>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="rounded-app px-3 py-1.5 text-sm font-medium"
                  style={{ backgroundColor: colours.primary, color: colours.primaryForeground }}
                >
                  Button
                </span>
                <span
                  className="size-8 rounded-app"
                  style={{ backgroundColor: colours.accent }}
                  aria-label="Accent swatch"
                />
                <span className="text-sm font-medium" style={{ color: colours.accentText }}>
                  Accent text
                </span>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Button text contrast{' '}
                {contrastRatio(colours.primary, colours.primaryForeground).toFixed(1)}:1
                {contrastRatio(colours.primary, colours.primaryForeground) < 4.5
                  ? ' — low. Pick a darker or lighter primary.'
                  : ''}
              </p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs leading-5 text-muted-foreground">
          Drift-band and chart colours stay fixed: their hues carry meaning, so they do not follow
          the brand colours.
        </p>
      </SectionCard>

      <SectionCard
        title="Disclaimers"
        description="Keep the educational-only message clear wherever it appears."
      >
        <div className="space-y-4">
          <Field label="Short disclaimer" error={issue('disclaimerShort')}>
            <AdminTextarea
              value={draft.disclaimerShort}
              onChange={(event) => setDraft({ ...draft, disclaimerShort: event.target.value })}
              className="min-h-20"
            />
          </Field>
          <Field label="Long disclaimer" error={issue('disclaimerLong')}>
            <AdminTextarea
              value={draft.disclaimerLong}
              onChange={(event) => setDraft({ ...draft, disclaimerLong: event.target.value })}
              className="min-h-32"
            />
          </Field>
        </div>
      </SectionCard>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-surface p-3 shadow-sm">
        <p className="text-xs text-muted-foreground">
          Branding changes apply after the simulator reloads.
        </p>
        <SaveButton>Save branding</SaveButton>
      </div>
    </form>
  );
}

/**
 * Shrink an uploaded logo to at most 256 px on its longest side and encode it
 * as PNG. The content document lives in localStorage (≈5 MB shared with saved
 * content), so the logo must be tens of kilobytes, not the megabytes a phone
 * photo arrives as. PNG keeps transparency for wordmarks.
 */
async function downscaleLogo(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('image unreadable'));
      img.src = url;
    });
    const scale = Math.min(1, 256 / Math.max(image.naturalWidth, image.naturalHeight));
    if (!(scale > 0)) throw new Error('image has no size');
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('canvas unavailable');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}
