import { Button } from '@/components/ui/button';
import { FieldRow } from './FieldRow';
import {
  FAULT_DISTANCE_KM,
  MAGNITUDE,
  SITE_DEFAULTS,
  SOIL_TYPES,
  estimatePgaG,
} from '@/config/engineeringAssumptions';
import { sideIndex, type CompareSide } from '@/store/compareStore';
import { useConfigStore } from '@/store/configStore';

/* =========================================================================
   Site & ground controls
   -------------------------------------------------------------------------
   The four site inputs the client's revision asked for, split by what they
   belong to:

     • soil type and foundation are properties of the BUILDING, so they live
       on the Building tab (BuildingControls);
     • fault distance is a property of the site, and magnitude of the
       EARTHQUAKE, so both live here, under the motion controls.

   WHAT THEY DO

   Fault distance and magnitude only produce an ESTIMATE of shaking strength.
   The user may apply it to the strength slider with one click; nothing changes
   the motion silently. That is deliberate: the relation is a placeholder and
   an invented number must never look like a computed result.

   ⚠️ Every factor behind these controls is a PLACEHOLDER pending engineer
   review, and the assumptions page lists them.
   ========================================================================= */

export function SiteGroundControls({ side = 'A' }: { side?: CompareSide }) {
  const index = sideIndex(side);
  const building = useConfigStore((s) =>
    index === 0 ? s.displayBuilding : (s.displayCompareBuildings[index - 1] ?? s.displayBuilding),
  );
  const motion = useConfigStore((s) => s.displayMotion);
  const setBuilding = useConfigStore((s) => s.setBuilding);
  const setCompareBuilding = useConfigStore((s) => s.setCompareBuilding);
  const setMotion = useConfigStore((s) => s.setMotion);

  const faultDistanceKm = building.faultDistanceKm ?? FAULT_DISTANCE_KM.default;
  const magnitude = motion.magnitude ?? MAGNITUDE.default;
  const estimate = estimatePgaG(magnitude, faultDistanceKm);
  const soil = SOIL_TYPES[building.soilType ?? SITE_DEFAULTS.soilType];

  const apply = (patch: Partial<typeof building>) =>
    index === 0 ? setBuilding(patch) : setCompareBuilding(index - 1, patch);

  return (
    <div className="space-y-5">
      <FieldRow
        label="Fault distance"
        value={faultDistanceKm}
        min={FAULT_DISTANCE_KM.min}
        max={FAULT_DISTANCE_KM.max}
        step={FAULT_DISTANCE_KM.step}
        onChange={(value) => apply({ faultDistanceKm: value })}
        display={String(faultDistanceKm)}
        unit="km"
        glossary="fault distance"
        help="Distance from the building to the nearest fault. A closer fault shakes the building harder."
        editable
      />

      <FieldRow
        label="Earthquake magnitude"
        value={magnitude}
        min={MAGNITUDE.min}
        max={MAGNITUDE.max}
        step={MAGNITUDE.step}
        onChange={(value) => setMotion({ magnitude: value })}
        display={magnitude.toFixed(1)}
        glossary="magnitude"
        help="The earthquake's size. A larger magnitude releases more energy and usually shakes the ground harder."
      />

      <div className="rounded-app border border-line bg-surface-2 px-3 py-2.5 text-xs">
        <p>
          Estimated shaking strength:{' '}
          <span className="font-mono-nums font-semibold text-foreground">
            {estimate.toFixed(2)} g
          </span>
        </p>
        <p className="mt-1 leading-relaxed text-muted-foreground">
          From magnitude {magnitude.toFixed(1)} at {faultDistanceKm} km. A placeholder relation
          pending engineer review — it only suggests a value, it never changes the motion by itself.
        </p>
        <Button
          className="mt-2"
          size="sm"
          variant="outline"
          onClick={() => setMotion({ pgaG: estimate })}
        >
          Use {estimate.toFixed(2)} g as the strength
        </Button>
      </div>

      <p className="rounded-app border border-dashed border-line px-3 py-2 text-xs leading-relaxed text-muted-foreground">
        <span className="font-medium text-foreground">{soil.label}</span> soil multiplies the
        shaking by ×{soil.shakingFactor.toFixed(2)}. Soil and foundation are set on the Building
        tab.
      </p>
    </div>
  );
}
