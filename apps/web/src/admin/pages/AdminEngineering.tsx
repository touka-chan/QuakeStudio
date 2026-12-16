import React, { useEffect, useState } from 'react';

import { engineeringContentSchema } from '@/content/schema';
import {
  FOUNDATION_TYPE_IDS,
  GROUND_MOTION_PRESET_IDS,
  MATERIAL_IDS,
  OCCUPANCY_IDS,
  SOIL_TYPE_IDS,
  type EngineeringContent,
  type FoundationTypeContent,
  type FoundationTypeId,
  type GroundMotionPresetId,
  type MaterialId,
  type SiteContent,
  type SoilTypeContent,
  type SoilTypeId,
} from '@/content/types';
import { buildDefaultEngineeringContent } from '@/content/engineeringDefaults';
import { placeholderCount } from '@/config/assumptionCatalogue';
import { useAdminContent } from '../AdminContext';
import { showSaved } from '../adminToast';
import { AdminInput, AdminSelect, Field, IssueList, SectionCard } from '../AdminForms';
import { AdminBadge, AdminButton, AdminTabNav } from '../AdminUI';

type TabId = 'structure' | 'ground-motion' | 'floor-loads' | 'damping' | 'site';

function titleCase(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function AdminEngineering({ onNavigate }: { onNavigate: (to: string) => void }) {
  const { content, update, errors } = useAdminContent();
  const [draft, setDraft] = useState(content.engineering);
  const [speedsText, setSpeedsText] = useState(content.engineering.playback.speeds.join(', '));
  const [localErrors, setLocalErrors] = useState<{ path: string; message: string }[]>([]);
  const [activeTab, setActiveTab] = useState<TabId>('floor-loads');

  useEffect(() => {
    // The provider can replace the document after a reload or a server restore.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDraft(content.engineering);
    setSpeedsText(content.engineering.playback.speeds.join(', '));
  }, [content.engineering]);

  const approved = 0;
  const pending = placeholderCount();
  /*
   * A document saved before site factors existed has no `site`. The admin
   * shows the compiled defaults so the fields are never blank, and the first
   * edit writes the whole object into the draft.
   */
  const site = draft.site ?? buildDefaultEngineeringContent().site!;

  function updateSite(patch: (current: SiteContent) => SiteContent) {
    setDraft((current) => ({
      ...current,
      site: patch(current.site ?? buildDefaultEngineeringContent().site!),
    }));
  }

  function updateSoil(id: SoilTypeId, patch: Partial<SoilTypeContent>) {
    updateSite((current) => ({
      ...current,
      soilTypes: { ...current.soilTypes, [id]: { ...current.soilTypes[id], ...patch } },
    }));
  }

  function updateFoundation(id: FoundationTypeId, patch: Partial<FoundationTypeContent>) {
    updateSite((current) => ({
      ...current,
      foundationTypes: {
        ...current.foundationTypes,
        [id]: { ...current.foundationTypes[id], ...patch },
      },
    }));
  }

  function updateSiteRange(
    field: 'faultDistanceKm' | 'magnitude',
    patch: Partial<SiteContent['faultDistanceKm']>,
  ) {
    updateSite((current) => ({ ...current, [field]: { ...current[field], ...patch } }));
  }

  function updateGroundMotion(patch: Partial<EngineeringContent['groundMotion']>) {
    setDraft((current) => ({
      ...current,
      groundMotion: { ...current.groundMotion, ...patch },
    }));
  }

  function updateGroundMotionRange(
    field: 'pgaG' | 'frequencyHz',
    patch: Partial<EngineeringContent['groundMotion']['pgaG']>,
  ) {
    setDraft((current) => ({
      ...current,
      groundMotion: {
        ...current.groundMotion,
        [field]: { ...current.groundMotion[field], ...patch },
      },
    }));
  }

  function updateMaterial(
    id: MaterialId,
    patch: Partial<EngineeringContent['materials'][MaterialId]>,
  ) {
    setDraft((current) => ({
      ...current,
      materials: { ...current.materials, [id]: { ...current.materials[id], ...patch } },
    }));
  }

  function updatePreset(
    id: GroundMotionPresetId,
    patch: Partial<{ label: string; description: string }>,
  ) {
    setDraft((current) => ({
      ...current,
      groundMotionPresets: {
        ...current.groundMotionPresets,
        [id]: { ...current.groundMotionPresets[id], ...patch },
      },
    }));
  }

  function save(event: React.FormEvent) {
    event.preventDefault();
    const speeds = speedsText.split(',').map((item) => Number(item.trim()));
    if (speeds.some((value) => Number.isNaN(value))) {
      setLocalErrors([
        {
          path: 'playback.speeds',
          message: 'Playback speeds must be numbers separated by commas.',
        },
      ]);
      return;
    }
    const nextDraft = { ...draft, playback: { ...draft.playback, speeds } };
    const parsed = engineeringContentSchema.safeParse(nextDraft);
    if (!parsed.success) {
      setLocalErrors(
        parsed.error.issues.map((item) => ({ path: item.path.join('.'), message: item.message })),
      );
      return;
    }
    setLocalErrors([]);
    update((document) => {
      document.engineering = parsed.data;
    });
    showSaved();
  }

  const tabs: { id: TabId; label: string }[] = [
    { id: 'structure', label: 'Structure' },
    { id: 'ground-motion', label: 'Ground motion' },
    { id: 'floor-loads', label: 'Floor loads' },
    { id: 'damping', label: 'Damping & period' },
    { id: 'site', label: 'Site factors' },
  ];

  return (
    <div className="space-y-4">
      {/* Banner */}
      <div className="rounded-card border border-warning/40 bg-warning-bg px-4 py-3 text-sm text-warning-text">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className="flex size-5 shrink-0 items-center justify-center rounded-full border border-warning/50 text-[10px] font-bold text-warning-text/70"
            aria-hidden="true"
          >
            !
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-medium">
              Every value here is a placeholder pending engineer review.
            </p>
            <p className="mt-0.5 text-xs leading-5">
              Publishing is allowed, but values stay marked “Needs review” until the adviser
              confirms them.
            </p>
          </div>
          <AdminButton variant="secondary" size="sm" onClick={() => onNavigate('review')}>
            Review now
          </AdminButton>
        </div>
      </div>

      {/* Tabs + page action */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <AdminTabNav tabs={tabs} active={activeTab} onSelect={(id) => setActiveTab(id as TabId)} />
        <AdminButton variant="secondary" size="sm" onClick={save}>
          Save changes
        </AdminButton>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        {/* Main column */}
        <div className="min-w-0 space-y-4">
          <IssueList issues={[...localErrors, ...errors]} />

          <form onSubmit={save}>
            {activeTab === 'floor-loads' && (
              <>
                <SectionCard
                  title="Occupancy presets"
                  description="Live load, dead load, counted share and review status for each occupancy type."
                >
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                        <tr className="border-b border-line">
                          <th className="p-2.5 text-left">Use of floor</th>
                          <th className="p-2.5 text-right">Live (kPa)</th>
                          <th className="p-2.5 text-right">Dead (kPa)</th>
                          <th className="p-2.5 text-right">Counted</th>
                          <th className="p-2.5 text-left">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {OCCUPANCY_IDS.map((id) => (
                          <tr
                            key={id}
                            className="border-b border-line bg-surface/50 hover:bg-surface-2 transition-colors"
                          >
                            <td className="p-2.5">
                              <p className="font-medium">{titleCase(id)}</p>
                              {draft.occupancies[id]?.label &&
                              draft.occupancies[id].label.toLowerCase() !== id.toLowerCase() ? (
                                <p className="text-[11px] text-muted-foreground">
                                  {draft.occupancies[id].label}
                                </p>
                              ) : null}
                            </td>
                            <td className="p-2.5 text-right font-mono-nums">
                              {draft.occupancies[id]?.liveKPa ?? '—'}
                            </td>
                            <td className="p-2.5 text-right font-mono-nums">
                              {draft.loadAssumptions.defaultDeadLoadKPa}
                            </td>
                            <td className="p-2.5 text-right font-mono-nums">25%</td>
                            <td className="p-2.5">
                              <AdminBadge tone="warning">Needs review</AdminBadge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </SectionCard>

                <SectionCard
                  title="Default settings"
                  description="Starting dead load, live load share, and gravity value."
                >
                  <div className="grid gap-4 md:grid-cols-3">
                    <Field label="Live load counted as weight">
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.01}
                        value={draft.loadAssumptions.liveLoadParticipation}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            loadAssumptions: {
                              ...draft.loadAssumptions,
                              liveLoadParticipation: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full accent-primary"
                      />
                      <p className="mt-1 text-xs text-muted-foreground tabular">
                        {Math.round(draft.loadAssumptions.liveLoadParticipation * 100)}%
                      </p>
                    </Field>
                    <Field label="Starting dead load (kPa)">
                      <AdminInput
                        value={draft.loadAssumptions.defaultDeadLoadKPa}
                        disabled
                        className="bg-surface-2/50 text-muted-foreground"
                      />
                    </Field>
                    <Field label="Gravity (m/s²)">
                      <AdminInput
                        value={draft.loadAssumptions.gravityMs2}
                        disabled
                        className="bg-surface-2/50 text-muted-foreground"
                      />
                    </Field>
                  </div>
                  <p className="mt-3 text-xs leading-5 text-muted-foreground">
                    Starting value in the simulator: users can change it later. About 3/5 for a 150
                    mm slab plus 1.2 for finishes.
                  </p>
                </SectionCard>
              </>
            )}

            {activeTab === 'structure' && (
              <div className="space-y-4">
                <SectionCard
                  title="Materials"
                  description="Material properties: label, damping, period coefficients."
                >
                  <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
                    {['Concrete', 'Steel', 'Composite', 'Wood'].map((label) => (
                      <Field key={label} label={label}>
                        <AdminInput
                          disabled
                          value={label === 'Concrete' ? '5% damping, Ct 0.07' : '—'}
                          className="bg-surface-2/40 text-muted-foreground"
                        />
                      </Field>
                    ))}
                  </div>
                </SectionCard>
                <SectionCard title="Frame types" description="Stiffness factor per frame system.">
                  <div className="grid gap-3 md:grid-cols-2">
                    {['Moment frame', 'Braced frame'].map((label) => (
                      <Field key={label} label={label}>
                        <AdminInput
                          disabled
                          value={label === 'Moment frame' ? '1.0' : '0.8'}
                          className="bg-surface-2/40 text-muted-foreground"
                        />
                      </Field>
                    ))}
                  </div>
                </SectionCard>
              </div>
            )}
            {activeTab === 'ground-motion' && (
              <div className="space-y-4">
                <SectionCard
                  title="Shaking limits"
                  description="Strength and frequency range offered in the simulator."
                >
                  <div className="grid gap-4 md:grid-cols-2">
                    {(['pgaG', 'frequencyHz'] as const).map((field) => (
                      <div key={field}>
                        <p className="mb-2 text-sm font-medium">
                          {field === 'pgaG' ? 'Strength (g)' : 'Frequency (Hz)'}
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          {(['min', 'max', 'step', 'default'] as const).map((key) => (
                            <Field key={key} label={titleCase(key)}>
                              <AdminInput
                                type="number"
                                step="any"
                                value={draft.groundMotion[field][key]}
                                onChange={(event) =>
                                  updateGroundMotionRange(field, {
                                    [key]: Number(event.target.value),
                                  })
                                }
                              />
                            </Field>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </SectionCard>

                <SectionCard
                  title="Motion details"
                  description="Seed, timestep, taper, random-motion band and impulse length."
                >
                  <div className="grid gap-4 md:grid-cols-3">
                    <Field label="Default seed">
                      <AdminInput
                        type="number"
                        value={draft.groundMotion.defaultSeed}
                        onChange={(event) =>
                          updateGroundMotion({ defaultSeed: Number(event.target.value) })
                        }
                      />
                    </Field>
                    <Field label="Sample step (s)">
                      <AdminInput
                        type="number"
                        step="0.001"
                        value={draft.groundMotion.sampleDtS}
                        onChange={(event) =>
                          updateGroundMotion({ sampleDtS: Number(event.target.value) })
                        }
                      />
                    </Field>
                    <Field label="Taper (s)">
                      <AdminInput
                        type="number"
                        step="0.1"
                        value={draft.groundMotion.taperDurationS}
                        onChange={(event) =>
                          updateGroundMotion({ taperDurationS: Number(event.target.value) })
                        }
                      />
                    </Field>
                    <Field label="Random band low (Hz)">
                      <AdminInput
                        type="number"
                        step="0.1"
                        value={draft.groundMotion.randomBandHz.low}
                        onChange={(event) =>
                          updateGroundMotion({
                            randomBandHz: {
                              ...draft.groundMotion.randomBandHz,
                              low: Number(event.target.value),
                            },
                          })
                        }
                      />
                    </Field>
                    <Field label="Random band high (Hz)">
                      <AdminInput
                        type="number"
                        step="0.1"
                        value={draft.groundMotion.randomBandHz.high}
                        onChange={(event) =>
                          updateGroundMotion({
                            randomBandHz: {
                              ...draft.groundMotion.randomBandHz,
                              high: Number(event.target.value),
                            },
                          })
                        }
                      />
                    </Field>
                    <Field label="Impulse duration (s)">
                      <AdminInput
                        type="number"
                        step="0.01"
                        value={draft.groundMotion.impulseDurationS}
                        onChange={(event) =>
                          updateGroundMotion({ impulseDurationS: Number(event.target.value) })
                        }
                      />
                    </Field>
                  </div>
                </SectionCard>

                <SectionCard
                  title="Presets"
                  description="The label and description each preset shows in the simulator."
                >
                  <div className="space-y-3">
                    {GROUND_MOTION_PRESET_IDS.map((id) => (
                      <div key={id} className="grid gap-3 md:grid-cols-[10rem_1fr]">
                        <Field label={titleCase(id)}>
                          <AdminInput
                            value={draft.groundMotionPresets[id].label}
                            onChange={(event) => updatePreset(id, { label: event.target.value })}
                          />
                        </Field>
                        <Field label="Description">
                          <AdminInput
                            value={draft.groundMotionPresets[id].description}
                            onChange={(event) =>
                              updatePreset(id, { description: event.target.value })
                            }
                          />
                        </Field>
                      </div>
                    ))}
                  </div>
                </SectionCard>
              </div>
            )}

            {activeTab === 'damping' && (
              <SectionCard
                title="Damping and period per material"
                description="Damping ratio and the Ct / x coefficients in T₁ = Ct · Hˣ."
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                        <th className="p-2.5 text-left">Material</th>
                        <th className="p-2.5 text-left">Damping ratio</th>
                        <th className="p-2.5 text-left">Ct</th>
                        <th className="p-2.5 text-left">x</th>
                      </tr>
                    </thead>
                    <tbody>
                      {MATERIAL_IDS.map((id) => (
                        <tr key={id} className="border-b border-line">
                          <td className="p-2.5 font-medium">{draft.materials[id].label}</td>
                          <td className="p-2.5">
                            <AdminInput
                              type="number"
                              step="0.001"
                              min="0.001"
                              max="0.2"
                              value={draft.materials[id].dampingRatio}
                              onChange={(event) =>
                                updateMaterial(id, { dampingRatio: Number(event.target.value) })
                              }
                            />
                          </td>
                          <td className="p-2.5">
                            <AdminInput
                              type="number"
                              step="0.001"
                              value={draft.materials[id].periodCt}
                              onChange={(event) =>
                                updateMaterial(id, { periodCt: Number(event.target.value) })
                              }
                            />
                          </td>
                          <td className="p-2.5">
                            <AdminInput
                              type="number"
                              step="0.05"
                              value={draft.materials[id].periodExponentX}
                              onChange={(event) =>
                                updateMaterial(id, { periodExponentX: Number(event.target.value) })
                              }
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-3 text-xs leading-5 text-muted-foreground">
                  The period estimate uses the same Ct and x for every material at the moment. That
                  is a known weakness flagged for the engineering adviser.
                </p>
              </SectionCard>
            )}

            {activeTab === 'site' && (
              <div className="space-y-4">
                <SectionCard
                  title="Soil types"
                  description="Shaking multiplier, plus how this soil carries each foundation kind. The foundation's effective stiffness is its own factor times the matching soil factor below."
                >
                  <div className="space-y-3">
                    {SOIL_TYPE_IDS.map((id) => (
                      <div key={id} className="space-y-2 rounded-app border border-line p-3">
                        <div className="grid gap-3 md:grid-cols-[7rem_1fr_8rem]">
                          <Field label="Label">
                            <AdminInput
                              value={site.soilTypes[id].label}
                              onChange={(event) => updateSoil(id, { label: event.target.value })}
                            />
                          </Field>
                          <Field label="Description">
                            <AdminInput
                              value={site.soilTypes[id].description}
                              onChange={(event) =>
                                updateSoil(id, { description: event.target.value })
                              }
                            />
                          </Field>
                          <Field label="Shaking ×">
                            <AdminInput
                              type="number"
                              step="0.05"
                              min="0.1"
                              value={site.soilTypes[id].shakingFactor}
                              onChange={(event) =>
                                updateSoil(id, { shakingFactor: Number(event.target.value) })
                              }
                            />
                          </Field>
                        </div>
                        <div className="grid gap-3 md:grid-cols-2">
                          {FOUNDATION_TYPE_IDS.map((foundationId) => (
                            <Field
                              key={foundationId}
                              label={`${site.foundationTypes[foundationId].label} on this soil ×`}
                            >
                              <AdminInput
                                type="number"
                                step="0.05"
                                min="0.1"
                                value={site.soilTypes[id].foundationFactors[foundationId]}
                                onChange={(event) =>
                                  updateSoil(id, {
                                    foundationFactors: {
                                      ...site.soilTypes[id].foundationFactors,
                                      [foundationId]: Number(event.target.value),
                                    },
                                  })
                                }
                              />
                            </Field>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </SectionCard>

                <SectionCard
                  title="Foundation types"
                  description="Base stiffness multiplier on rock. The soil factors above scale it per soil — a shallow foundation on clay ends up softer than this base value."
                >
                  <div className="space-y-3">
                    {FOUNDATION_TYPE_IDS.map((id) => (
                      <div key={id} className="grid gap-3 md:grid-cols-[7rem_1fr_8rem]">
                        <Field label="Label">
                          <AdminInput
                            value={site.foundationTypes[id].label}
                            onChange={(event) =>
                              updateFoundation(id, { label: event.target.value })
                            }
                          />
                        </Field>
                        <Field label="Description">
                          <AdminInput
                            value={site.foundationTypes[id].description}
                            onChange={(event) =>
                              updateFoundation(id, { description: event.target.value })
                            }
                          />
                        </Field>
                        <Field label="Stiffness ×">
                          <AdminInput
                            type="number"
                            step="0.05"
                            min="0.1"
                            value={site.foundationTypes[id].stiffnessFactor}
                            onChange={(event) =>
                              updateFoundation(id, {
                                stiffnessFactor: Number(event.target.value),
                              })
                            }
                          />
                        </Field>
                      </div>
                    ))}
                  </div>
                </SectionCard>

                <SectionCard
                  title="Defaults and limits"
                  description="What a new building starts with, and the range offered for fault distance and magnitude."
                >
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Default soil">
                      <AdminSelect
                        value={site.defaults.soilType}
                        onChange={(event) =>
                          updateSite((current) => ({
                            ...current,
                            defaults: {
                              ...current.defaults,
                              soilType: event.target.value as SoilTypeId,
                            },
                          }))
                        }
                      >
                        {SOIL_TYPE_IDS.map((id) => (
                          <option key={id} value={id}>
                            {site.soilTypes[id].label}
                          </option>
                        ))}
                      </AdminSelect>
                    </Field>
                    <Field label="Default foundation">
                      <AdminSelect
                        value={site.defaults.foundationType}
                        onChange={(event) =>
                          updateSite((current) => ({
                            ...current,
                            defaults: {
                              ...current.defaults,
                              foundationType: event.target.value as FoundationTypeId,
                            },
                          }))
                        }
                      >
                        {FOUNDATION_TYPE_IDS.map((id) => (
                          <option key={id} value={id}>
                            {site.foundationTypes[id].label}
                          </option>
                        ))}
                      </AdminSelect>
                    </Field>
                  </div>

                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    {(['faultDistanceKm', 'magnitude'] as const).map((field) => (
                      <div key={field}>
                        <p className="mb-2 text-sm font-medium">
                          {field === 'faultDistanceKm' ? 'Fault distance (km)' : 'Magnitude'}
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          {(['min', 'max', 'step', 'default'] as const).map((key) => (
                            <Field key={key} label={titleCase(key)}>
                              <AdminInput
                                type="number"
                                step="any"
                                value={site[field][key]}
                                onChange={(event) =>
                                  updateSiteRange(field, { [key]: Number(event.target.value) })
                                }
                              />
                            </Field>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </SectionCard>

                <p className="rounded-app border border-warning/40 bg-warning-bg px-3 py-2 text-xs leading-5 text-warning-text">
                  These factors are placeholders until the engineering adviser signs them off. They
                  stay marked for review like every other coefficient.
                </p>
              </div>
            )}
          </form>
        </div>

        {/* Right sidebar */}
        <aside className="space-y-4">
          <SectionCard
            title="Live check"
            description="Current simulator readout."
            className="bg-surface/80"
          >
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-app bg-surface-2 p-2.5 text-center">
                <p className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
                  Dead
                </p>
                <p className="text-sm font-semibold">
                  {draft.loadAssumptions.defaultDeadLoadKPa} kPa
                </p>
              </div>
              <div className="rounded-app bg-surface-2 p-2.5 text-center">
                <p className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
                  Live
                </p>
                <p className="text-sm font-semibold">
                  {(draft.loadAssumptions.defaultDeadLoadKPa + 25).toFixed(1)} kPa
                </p>
              </div>
              <div className="rounded-app bg-surface-2 p-2.5 text-center">
                <p className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
                  Counted
                </p>
                <p className="text-sm font-semibold">25%</p>
              </div>
            </div>
            <div className="mt-3 rounded-app bg-surface-2 p-2.5 text-xs leading-5 text-muted-foreground font-mono">
              (Dead + 25% × Live) × area = weight in kN
            </div>
          </SectionCard>

          <SectionCard
            title="Adviser review"
            description="Values still needing a qualified engineer sign-off."
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-sm font-medium">{approved} of 4 approved</p>
              <AdminBadge tone="warning">{pending} need review</AdminBadge>
            </div>
            <ul className="space-y-2 text-sm">
              <li className="flex items-center gap-2 text-muted-foreground">
                <span
                  className="flex size-4 shrink-0 items-center justify-center rounded-full border border-line text-[10px] text-muted-foreground/60"
                  aria-hidden="true"
                >
                  ○
                </span>
                Code basis (NSCP 2015)
              </li>
              <li className="flex items-center gap-2 text-muted-foreground">
                <span
                  className="flex size-4 shrink-0 items-center justify-center rounded-full border border-line text-[10px] text-muted-foreground/60"
                  aria-hidden="true"
                >
                  ○
                </span>
                Live-load values per use
              </li>
              <li className="flex items-center gap-2 text-muted-foreground">
                <span
                  className="flex size-4 shrink-0 items-center justify-center rounded-full border border-line text-[10px] text-muted-foreground/60"
                  aria-hidden="true"
                >
                  ○
                </span>
                25% counted as weight
              </li>
              <li className="flex items-center gap-2 text-muted-foreground">
                <span
                  className="flex size-4 shrink-0 items-center justify-center rounded-full border border-line text-[10px] text-muted-foreground/60"
                  aria-hidden="true"
                >
                  ○
                </span>
                Starting dead load, 4.8 kPa
              </li>
            </ul>
            <div className="mt-3 border-t border-line pt-3">
              <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-[0.14em]">
                Assigned adviser
              </p>
              <p className="mt-0.5 text-sm">Name or email (not set)</p>
            </div>
            <AdminButton
              variant="primary"
              className="mt-4 w-full"
              onClick={() => onNavigate('review')}
            >
              Request adviser review
            </AdminButton>
          </SectionCard>
        </aside>
      </div>
    </div>
  );
}
