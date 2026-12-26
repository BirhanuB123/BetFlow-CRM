"use client";

import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/currency";
import { useTranslation } from "@/lib/i18n/language-context";

export type StageInfo = {
  badge: string;
  progressPercentage?: number;
};

export type StackingUnit = {
  id: string;
  unitNumber: string;
  type: string;
  status: string;
  price: string;
  area: number | null;
  stageInfo?: StageInfo;
};

export type StackingFloor = {
  id: string;
  floorNumber: number;
  name: string | null;
  units: StackingUnit[];
};

export type StackingBuilding = {
  id: string;
  name: string;
  project?: {
    id: string;
    name: string;
    constructionStage?: string;
    progressPercentage?: number;
    stageInfo?: StageInfo;
  } | null;
  floors: StackingFloor[];
};

/**
 * Unit states on the stacking plan.
 *
 * Sold reads navy rather than red: for a developer a sold unit is the goal,
 * and red is the colour this system reserves for something being wrong. The
 * tones match StatusPill so a unit looks the same wherever it appears, and
 * the legend above the building names every colour in words.
 */
const STATUS_TILE: Record<string, string> = {
  AVAILABLE:
    "bg-success/10 text-success-strong border-success/30 hover:bg-success/20",
  RESERVED:
    "bg-warning/10 text-warning-strong border-warning/30 hover:bg-warning/20",
  HELD: "bg-warning/10 text-warning-strong border-warning/30 hover:bg-warning/20",
  SOLD: "bg-info/10 text-info-strong border-info/30 hover:bg-info/20",
};

const LEGEND: Array<{ status: string; key: string; swatch: string }> = [
  {
    status: "AVAILABLE",
    key: "units.statusAvailable",
    swatch: "bg-success/20 border-success/40",
  },
  {
    status: "RESERVED",
    key: "units.statusReserved",
    swatch: "bg-warning/20 border-warning/40",
  },
  {
    status: "SOLD",
    key: "units.statusSold",
    swatch: "bg-info/20 border-info/40",
  },
];

/**
 * Names every colour used on the plan, so no state is carried by hue alone,
 * and carries the count per state when the caller has one.
 */
export function StackingLegend({
  counts,
}: {
  counts?: Partial<Record<string, number>>;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      {LEGEND.map(({ status, key, swatch }) => {
        const count = counts?.[status];
        return (
          <span
            key={key}
            className="flex items-center gap-1.5 text-xs text-muted-foreground"
          >
            <span className={cn("size-3 shrink-0 rounded-sm border", swatch)} />
            {t(key)}
            {count !== undefined ? (
              <span data-numeric className="font-medium text-foreground">
                {count}
              </span>
            ) : null}
          </span>
        );
      })}
    </div>
  );
}

type StackingPlanProps = {
  buildings: StackingBuilding[];
  /** Returns false for units filtered out by the controls above the plan. */
  matches?: (unit: StackingUnit, floorNumber: number) => boolean;
  /** Unit counts per status, shown beside each legend swatch. */
  counts?: Partial<Record<string, number>>;
  onSelectUnit: (unit: StackingUnit, floor: StackingFloor, building: StackingBuilding) => void;
};

/**
 * The building drawn as an elevation: highest floor at the top, ground at the
 * bottom, the way the building stands. Cells are small and uniform so the
 * stack reads as a shape and a tall tower still fits on one screen; the detail
 * for any one unit lives in the drawer that opens on click.
 */
export function StackingPlan({
  buildings,
  matches,
  counts,
  onSelectUnit,
}: StackingPlanProps) {
  const { t } = useTranslation();

  if (buildings.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-card p-12 text-center text-sm text-muted-foreground">
        {t("units.noStackingData")}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {buildings.map((b) => (
        <div key={b.id} className="rounded-xl border border-border bg-card p-5">
          <div className="mb-4 flex flex-col gap-3 border-b border-border pb-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-semibold text-foreground">
                    {b.name}
                  </h3>
                  {b.project?.stageInfo && (
                    <span className="inline-flex items-center rounded-full border border-info/20 bg-info/10 px-2.5 py-0.5 text-xs font-medium text-info-strong">
                      {b.project.stageInfo.badge}
                      {b.project.stageInfo.progressPercentage !== undefined
                        ? ` (${b.project.stageInfo.progressPercentage}%)`
                        : ""}
                    </span>
                  )}
                </div>
                {b.project?.name ? (
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {b.project.name}
                  </p>
                ) : null}
              </div>
              <span
                data-numeric
                className="shrink-0 self-start rounded-full border border-border px-3 py-1 text-xs font-medium whitespace-nowrap text-muted-foreground"
              >
                {b.floors.length} {t("units.floorsLabel")}
              </span>
            </div>
            <StackingLegend counts={counts} />
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-max divide-y divide-border rounded-lg border border-border">
              {[...b.floors]
                .sort((x, y) => y.floorNumber - x.floorNumber)
                .map((f) => {
                  const visible = matches
                    ? f.units.filter((u) => matches(u, f.floorNumber))
                    : f.units;
                  return (
                    <div
                      key={f.id}
                      className="flex items-stretch gap-3 bg-muted px-3 py-2"
                    >
                      {/* Sticky: on a phone the plan scrolls sideways, and
                          without this the floor label scrolls away with it,
                          leaving no way to tell which floor is on screen. */}
                      <div className="sticky left-0 z-10 flex w-24 shrink-0 items-center bg-muted pr-2 text-xs font-semibold text-foreground">
                        {f.name || `${t("units.floor")} ${f.floorNumber}`}
                      </div>
                      {/* nowrap, not wrap: a floor that wrapped onto a second
                          line destroyed the column alignment between floors,
                          which is the one thing a stacking plan exists to
                          show. Wide buildings scroll sideways as a whole
                          instead, keeping every unit 01 above the last. */}
                      <div className="flex flex-nowrap items-center gap-1.5">
                        {visible.length === 0 ? (
                          <span className="text-xs text-muted-foreground">
                            {t("units.noUnitsOnFloor")}
                          </span>
                        ) : (
                          visible.map((u) => (
                            <button
                              type="button"
                              key={u.id}
                              title={`${t("units.unitNumber")} ${u.unitNumber} · ${u.type} · ${formatCurrency(u.price)}`}
                              aria-label={`${t("units.unitNumber")} ${u.unitNumber}, ${u.type}, ${u.status.toLowerCase()}, ${formatCurrency(u.price)}`}
                              className={cn(
                                "flex h-12 w-20 cursor-pointer flex-col items-center justify-center rounded-md border px-1 transition-colors duration-150",
                                STATUS_TILE[u.status] ??
                                  "border-border bg-card text-foreground",
                              )}
                              onClick={() => onSelectUnit(u, f, b)}
                            >
                              <span
                                data-numeric
                                className="w-full truncate text-center text-xs font-semibold"
                              >
                                {u.unitNumber}
                              </span>
                              <span className="w-full truncate text-center text-xs opacity-80">
                                {u.area ? `${u.area} m²` : u.type}
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
