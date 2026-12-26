"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Calculator, Grid, Table as TableIcon, X, SquareStack } from "lucide-react";

import { CrmTable } from "@/components/tables/crm-table";
import {
  StackingPlan,
  type StackingBuilding,
  type StackingUnit,
} from "@/components/inventory/stacking-plan";
import { Button } from "@/components/ui/button";
import { CardSkeleton, TableSkeleton } from "@/components/ui/skeleton-loaders";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import {
  UnitPanel,
  type PanelUnit,
} from "@/components/workspace/unit-panel";
import { useInventorySocket } from "@/hooks/use-inventory-socket";
import { apiFetch } from "@/lib/api";
import { formatCurrency } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/language-context";
import type { PaymentPlanCalculation } from "@betflow/shared";

const UNIT_STATUSES = ["AVAILABLE", "RESERVED", "SOLD"] as const;
type UnitStatus = (typeof UNIT_STATUSES)[number];

type StageInfo = {
  stageKey: string;
  label: string;
  badge: string;
  isMilestoneReady: boolean;
  progressPercentage: number;
};

type ApiUnit = {
  id: string;
  unitNumber: string;
  type: string;
  status: string;
  price: string;
  area: number | null;
  stageInfo?: StageInfo;
  floor: {
    id: string;
    floorNumber: number;
    name: string | null;
    building: {
      id: string;
      name: string;
      project: {
        id: string;
        name: string;
        constructionStage?: string;
        progressPercentage?: number;
      };
    };
  };
  _count: { deals: number; reservations: number; contracts: number };
};

/**
 * Table-row tone for a unit's status. Kept in step with the stacking plan:
 * sold is navy, not red, because a sold unit is the goal rather than a fault.
 */
const statusClass: Record<string, string> = {
  AVAILABLE: "bg-success/10 text-success-strong border-success/30",
  RESERVED: "bg-warning/10 text-warning-strong border-warning/30",
  HELD: "bg-warning/10 text-warning-strong border-warning/30",
  SOLD: "bg-info/10 text-info-strong border-info/30",
};


function formatPrice(value: string | number) {
  return formatCurrency(value);
}

/** A labelled filter control, so every input has a visible, associated label. */
function FilterField({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label
        htmlFor={htmlFor}
        className="text-xs font-medium text-muted-foreground"
      >
        {label}
      </label>
      {children}
    </div>
  );
}

interface UnitsViewProps {
  projectId?: string;
}

export function UnitsView({ projectId }: UnitsViewProps) {
  const { t } = useTranslation();
  const { error: toastError } = useToast();
  const [units, setUnits] = useState<ApiUnit[]>([]);
  const [stackingPlan, setStackingPlan] = useState<StackingBuilding[]>([]);
  const [viewMode, setViewMode] = useState<"STACKING_PLAN" | "TABLE">(
    "STACKING_PLAN",
  );
  const [filter, setFilter] = useState<UnitStatus | "ALL">("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Stacking plan filters.
  const [maxBudget, setMaxBudget] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [minArea, setMinArea] = useState("");
  const [maxArea, setMaxArea] = useState("");
  const [floorFilter, setFloorFilter] = useState("ALL");
  const [panelUnit, setPanelUnit] = useState<PanelUnit | null>(null);

  // Selected unit for Payment Plan Modal
  const [calcUnit, setCalcUnit] = useState<ApiUnit | StackingUnit | null>(null);
  const [downpaymentPct, setDownpaymentPct] = useState<number>(30);
  const [months, setMonths] = useState<number>(24);
  const [planCalc, setPlanCalc] = useState<PaymentPlanCalculation | null>(null);
  const [calculating, setCalculating] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [unitsData, stackingData] = await Promise.all([
        apiFetch<ApiUnit[]>("/units"),
        apiFetch<StackingBuilding[]>("/units/stacking-plan"),
      ]);

      let filteredUnits = unitsData;
      let filteredStacking = stackingData;

      if (projectId) {
        filteredUnits = unitsData.filter(
          (u) => u.floor?.building?.project?.id === projectId,
        );
        filteredStacking = stackingData.filter(
          (b) => b.project?.id === projectId,
        );
      }

      setUnits(filteredUnits);
      setStackingPlan(filteredStacking);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("units.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [projectId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(() => {
    const result: Record<UnitStatus, number> = {
      AVAILABLE: 0,
      RESERVED: 0,
      SOLD: 0,
    };
    for (const unit of units) {
      if (unit.status in result) result[unit.status as UnitStatus] += 1;
    }
    return result;
  }, [units]);

  /** Distinct unit types and floors present in the loaded inventory. */
  const typeOptions = useMemo(
    () => [...new Set(units.map((u) => u.type))].sort(),
    [units],
  );

  const floorOptions = useMemo(() => {
    const floors = new Set<number>();
    for (const b of stackingPlan) {
      for (const f of b.floors) floors.add(f.floorNumber);
    }
    return [...floors].sort((a, b) => a - b);
  }, [stackingPlan]);

  /**
   * One predicate shared by the stacking plan and the table, so both views
   * always agree about what the active filters mean.
   */
  const matchesFilters = useCallback(
    (unit: {
      status: string;
      type: string;
      price: string;
      area: number | null;
    }, floorNumber?: number) => {
      if (filter !== "ALL" && unit.status !== filter) return false;
      if (typeFilter !== "ALL" && unit.type !== typeFilter) return false;

      const budget = Number(maxBudget);
      if (maxBudget && Number.isFinite(budget) && Number(unit.price) > budget) {
        return false;
      }

      const min = Number(minArea);
      if (minArea && Number.isFinite(min) && (unit.area ?? 0) < min) {
        return false;
      }

      const max = Number(maxArea);
      if (maxArea && Number.isFinite(max) && (unit.area ?? Infinity) > max) {
        return false;
      }

      if (
        floorFilter !== "ALL" &&
        floorNumber !== undefined &&
        floorNumber !== Number(floorFilter)
      ) {
        return false;
      }

      return true;
    },
    [filter, typeFilter, maxBudget, minArea, maxArea, floorFilter],
  );

  const visible = useMemo(
    () =>
      units.filter((u) => matchesFilters(u, u.floor?.floorNumber)),
    [units, matchesFilters],
  );

  const activeFilterCount =
    (filter !== "ALL" ? 1 : 0) +
    (typeFilter !== "ALL" ? 1 : 0) +
    (floorFilter !== "ALL" ? 1 : 0) +
    (maxBudget ? 1 : 0) +
    (minArea ? 1 : 0) +
    (maxArea ? 1 : 0);

  const clearFilters = () => {
    setFilter("ALL");
    setTypeFilter("ALL");
    setFloorFilter("ALL");
    setMaxBudget("");
    setMinArea("");
    setMaxArea("");
  };

  /**
   * Live inventory updates. A hold placed or expiring elsewhere now repaints
   * this board instead of leaving a stale status until a manual reload.
   */
  const { connected: liveConnected } = useInventorySocket(
    useCallback(
      (change) => {
        setUnits((prev) =>
          prev.map((u) =>
            u.id === change.unitId ? { ...u, status: change.status } : u,
          ),
        );
        setStackingPlan((prev) =>
          prev.map((building) => ({
            ...building,
            floors: building.floors.map((floor) => ({
              ...floor,
              units: floor.units.map((u) =>
                u.id === change.unitId ? { ...u, status: change.status } : u,
              ),
            })),
          })),
        );
        setPanelUnit((prev) =>
          prev && prev.id === change.unitId
            ? { ...prev, status: change.status }
            : prev,
        );
      },
      [],
    ),
  );

  const overrideStatus = async (unitId: string, status: string) => {
    setError(null);
    try {
      await apiFetch(`/units/${unitId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update unit");
    }
  };

  const handleCalculatePlan = useCallback(async () => {
    if (!calcUnit) return;
    setCalculating(true);
    setPlanError(null);
    try {
      const res = await apiFetch<PaymentPlanCalculation>(
        `/units/${calcUnit.id}/calculate-plan`,
        {
          method: "POST",
          body: JSON.stringify({
            downpaymentPercentage: downpaymentPct,
            installmentMonths: months,
          }),
        },
      );
      setPlanCalc(res);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to calculate plan";
      setPlanError(message);
      setPlanCalc(null);
      toastError(message);
    } finally {
      setCalculating(false);
    }
  }, [calcUnit, downpaymentPct, months, toastError]);

  useEffect(() => {
    if (calcUnit) {
      void handleCalculatePlan();
    } else {
      setPlanCalc(null);
      setPlanError(null);
    }
  }, [calcUnit, handleCalculatePlan]);

  return (
    <div className="space-y-6">
      <UnitPanel
        unit={panelUnit}
        onClose={() => setPanelUnit(null)}
        onChanged={() => void load()}
      />

      {/* Top Header & View Mode Selector */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between bg-card p-4 rounded-xl border border-border shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={viewMode === "STACKING_PLAN" ? "default" : "outline"}
            onClick={() => setViewMode("STACKING_PLAN")}
            className="h-9 gap-1.5 text-xs font-semibold"
          >
            <Grid className="size-4" aria-hidden="true" />
            {t("units.viewPlan")}
          </Button>
          <Button
            variant={viewMode === "TABLE" ? "default" : "outline"}
            onClick={() => setViewMode("TABLE")}
            className="h-9 gap-1.5"
          >
            <TableIcon className="size-4" aria-hidden="true" />
            {t("units.viewTable")}
          </Button>
        </div>

        {/* The status legend lives with the drawing, inside StackingPlan, so
            it is never separated from the colours it explains. What belongs
            here is the connection state, which applies to both views. */}
        <span
          className={cn(
            "flex items-center gap-1.5 text-xs",
            liveConnected ? "text-success-strong" : "text-muted-foreground",
          )}
        >
          <span
            className={cn(
              "size-2 rounded-full",
              liveConnected ? "bg-success" : "bg-border",
            )}
            aria-hidden
          />
          {liveConnected
            ? t("unitFilters.liveConnected")
            : t("unitFilters.liveDisconnected")}
        </span>
      </div>

      {/* Filters: budget, type, area, floor and status */}
      <div className="rounded-xl border border-border bg-card p-3 shadow-2xs">
        <div className="flex flex-wrap items-end gap-2.5">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            {t("unitFilters.title")}
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-primary px-1.5 text-xs font-bold text-primary-foreground">
                {activeFilterCount}
              </span>
            )}
          </span>

          <FilterField label={t("unitFilters.budget")} htmlFor="f-budget">
            <input
              id="f-budget"
              type="number"
              min="0"
              inputMode="numeric"
              value={maxBudget}
              onChange={(e) => setMaxBudget(e.target.value)}
              className="h-8 w-28 rounded-lg border border-border bg-card px-2 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"
            />
          </FilterField>

          <FilterField label={t("unitFilters.type")} htmlFor="f-type">
            <select
              id="f-type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="h-8 rounded-lg border border-border bg-card px-2 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"
            >
              <option value="ALL">{t("unitFilters.allTypes")}</option>
              {typeOptions.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </FilterField>

          <FilterField label={t("unitFilters.minArea")} htmlFor="f-min-area">
            <input
              id="f-min-area"
              type="number"
              min="0"
              inputMode="numeric"
              value={minArea}
              onChange={(e) => setMinArea(e.target.value)}
              className="h-8 w-20 rounded-lg border border-border bg-card px-2 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"
            />
          </FilterField>

          <FilterField label={t("unitFilters.maxArea")} htmlFor="f-max-area">
            <input
              id="f-max-area"
              type="number"
              min="0"
              inputMode="numeric"
              value={maxArea}
              onChange={(e) => setMaxArea(e.target.value)}
              className="h-8 w-20 rounded-lg border border-border bg-card px-2 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"
            />
          </FilterField>

          <FilterField label={t("unitFilters.floor")} htmlFor="f-floor">
            <select
              id="f-floor"
              value={floorFilter}
              onChange={(e) => setFloorFilter(e.target.value)}
              className="h-8 rounded-lg border border-border bg-card px-2 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"
            >
              <option value="ALL">{t("unitFilters.allFloors")}</option>
              {floorOptions.map((floor) => (
                <option key={floor} value={floor}>
                  {floor}
                </option>
              ))}
            </select>
          </FilterField>

          <FilterField label={t("unitFilters.status")} htmlFor="f-status">
            <select
              id="f-status"
              value={filter}
              onChange={(e) => setFilter(e.target.value as UnitStatus | "ALL")}
              className="h-8 rounded-lg border border-border bg-card px-2 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"
            >
              <option value="ALL">{t("unitFilters.allStatuses")}</option>
              {UNIT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </FilterField>

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={clearFilters}
              className="h-8 rounded-lg border border-border px-2.5 text-xs font-semibold text-muted-foreground transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
            >
              {t("unitFilters.clear")}
            </button>
          )}

          <span className="ml-auto text-xs font-semibold text-muted-foreground tabular-nums">
            {visible.length} {t("unitFilters.resultCount")}
          </span>
        </div>
      </div>

      {error && (
        <p className="rounded-md border border-destructive/20 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          {error}
        </p>
      )}

      {/* 1. INTERACTIVE STACKING PLAN VIEW */}
      {viewMode === "STACKING_PLAN" ? (
        <section className="space-y-6">
          {loading ? (
            <div className="p-4">
              <CardSkeleton count={3} />
            </div>
          ) : stackingPlan.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-12 text-center text-sm text-muted-foreground">
              {t("units.noStackingData")}
            </div>
          ) : (
            <StackingPlan
              buildings={stackingPlan}
              counts={counts}
              matches={(u, floorNumber) => matchesFilters(u, floorNumber)}
              onSelectUnit={(u, f, b) =>
                setPanelUnit({
                  id: u.id,
                  unitNumber: u.unitNumber,
                  type: u.type,
                  status: u.status,
                  price: u.price,
                  area: u.area,
                  floorNumber: f.floorNumber,
                  floorName: f.name,
                  buildingName: b.name,
                  projectName: b.project?.name,
                })
              }
            />
          )}
        </section>
      ) : (
        /* 2. INVENTORY TABLE VIEW */
        <section className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between gap-4 border-b border-border p-5">
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                {t("units.availabilityTitle")}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t("units.availabilityHint")}
              </p>
            </div>
            {/* Status now lives in the shared filter bar above, which both this
                table and the stacking plan read from. */}
            <span className="text-xs font-semibold text-muted-foreground tabular-nums">
              {visible.length} {t("unitFilters.resultCount")}
            </span>
          </div>

          {loading ? (
            <div className="p-4">
              <TableSkeleton rows={6} cols={6} />
            </div>
          ) : visible.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title={t("units.noUnitsTitle")}
                description={
                  activeFilterCount === 0
                    ? t("units.noUnitsDescription")
                    : t("unitFilters.noMatches")
                }
                actionText={
                  activeFilterCount > 0 ? t("unitFilters.clear") : undefined
                }
                onAction={clearFilters}
                icon={SquareStack}
              />
            </div>
          ) : (
            <CrmTable
              numericColumns={[5, 6]}
              columns={[
                t("units.unitNumber"),
                t("units.projectStage"),
                t("units.building"),
                t("units.floor"),
                t("units.type"),
                t("units.area"),
                t("units.price"),
                t("dashboard.status"),
                t("units.plan"),
                t("units.override"),
              ]}
              rows={visible.map((unit) => [
                <button
                  key="unit"
                  type="button"
                  onClick={() =>
                    setPanelUnit({
                      id: unit.id,
                      unitNumber: unit.unitNumber,
                      type: unit.type,
                      status: unit.status,
                      price: unit.price,
                      area: unit.area,
                      floorNumber: unit.floor.floorNumber,
                      floorName: unit.floor.name,
                      buildingName: unit.floor.building.name,
                      projectName: unit.floor.building.project.name,
                    })
                  }
                  className="rounded font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
                >
                  {unit.unitNumber}
                </button>,
                <div key="project-stage">
                  <div className="font-medium text-slate-800">{unit.floor.building.project.name}</div>
                  {unit.stageInfo && (
                    <div className="text-xs font-semibold text-info-strong">
                      {unit.stageInfo.badge} ({unit.stageInfo.progressPercentage}%)
                    </div>
                  )}
                </div>,
                unit.floor.building.name,
                unit.floor.name ?? `Floor ${unit.floor.floorNumber}`,
                unit.type,
                unit.area ? `${unit.area} m²` : "—",
                formatPrice(unit.price),
                <span
                  key="status"
                  className={cn(
                    "inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold",
                    statusClass[unit.status] ?? "bg-muted text-foreground",
                  )}
                >
                  {unit.status}
                </span>,
                <Button
                  key="plan"
                  size="xs"
                  variant="outline"
                  onClick={() => setCalcUnit(unit)}
                  className="gap-1 text-xs"
                >
                  <Calculator className="size-3" /> Estimate
                </Button>,
                <select
                  key="override"
                  value={unit.status}
                  onChange={(e) => void overrideStatus(unit.id, e.target.value)}
                  className="rounded border border-border px-1.5 py-0.5 text-xs font-medium"
                >
                  {UNIT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>,
              ])}
            />
          )}
        </section>
      )}

      {/* Payment Plan Estimator Modal */}
      {calcUnit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="relative w-full max-w-md max-h-[90vh] overflow-y-auto rounded-xl border border-border bg-card p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <Calculator className="size-5 text-primary" />
                <h3 className="text-base font-bold text-foreground">
                  Unit {calcUnit.unitNumber} Payment Estimator
                </h3>
              </div>
              <button
                type="button"
                aria-label={t("actions.close")}
                onClick={() => setCalcUnit(null)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="flex justify-between items-center rounded-lg bg-muted p-3">
                <span className="text-muted-foreground font-medium">Total Unit Price:</span>
                <span className="text-sm font-semibold text-foreground">{formatPrice(calcUnit.price)}</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">
                  Downpayment Percentage ({downpaymentPct}%)
                </label>
                <input
                  type="range"
                  min="10"
                  max="50"
                  step="5"
                  value={downpaymentPct}
                  onChange={(e) => setDownpaymentPct(Number(e.target.value))}
                  className="w-full accent-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">
                  Installment Term Months ({months} Months)
                </label>
                <input
                  type="range"
                  min="6"
                  max="48"
                  step="6"
                  value={months}
                  onChange={(e) => setMonths(Number(e.target.value))}
                  className="w-full accent-primary"
                />
              </div>

              {planError && (
                <p
                  role="alert"
                  className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-xs font-semibold text-destructive"
                >
                  {t("units.planFailed")}
                </p>
              )}

              {calculating && !planCalc && !planError && (
                <div
                  role="status"
                  aria-live="polite"
                  className="rounded-xl border border-primary/20 bg-primary/5 p-4"
                >
                  <div className="h-3 w-2/3 animate-pulse rounded bg-primary/20" />
                  <div className="mt-2 h-3 w-1/2 animate-pulse rounded bg-primary/20" />
                  <div className="mt-2 h-3 w-3/5 animate-pulse rounded bg-primary/20" />
                </div>
              )}

              {planCalc && (
                <dl className="space-y-2 rounded-xl border border-border bg-brand-50 p-4 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">
                      {t("units.downPayment")}
                    </dt>
                    <dd data-numeric className="font-semibold text-foreground">
                      {formatPrice(planCalc.downPaymentAmount || 0)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">
                      {t("units.handoverAmount")}
                    </dt>
                    <dd data-numeric className="font-semibold text-foreground">
                      {formatPrice(planCalc.handoverAmount || 0)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-t border-border pt-2">
                    <dt className="font-semibold text-foreground">
                      {t("units.installmentAmount")}
                    </dt>
                    <dd data-numeric className="font-semibold text-foreground">
                      {formatPrice(planCalc.installmentAmount || 0)}
                    </dd>
                  </div>
                </dl>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCalcUnit(null)}
              >
                {t("actions.close")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
