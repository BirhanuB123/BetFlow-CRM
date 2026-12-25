"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Loader2,
  SquareStack,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { apiFetch, ApiError } from "@/lib/api";
import { formatCurrency } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/language-context";
import type { UnitMatch, UnitMatchResponse } from "@betflow/shared";

type Props = {
  entityType: "Lead" | "Customer";
  entityId: string;
  /** Opens the unit side panel when the host provides one. */
  onSelectUnit?: (match: UnitMatch) => void;
  className?: string;
};

/**
 * Available units that fit a buyer's stated preferences.
 *
 * Preferences come from the most recent site visit rather than a new form, so
 * this reads what the agent already captured during the visit.
 */
export function MatchingUnits({
  entityType,
  entityId,
  onSelectUnit,
  className,
}: Props) {
  const { t } = useTranslation();

  const [data, setData] = useState<UnitMatchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isForbidden, setIsForbidden] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setIsForbidden(false);
    try {
      setData(
        await apiFetch<UnitMatchResponse>(
          `/units/match/${entityType}/${entityId}`,
        ),
      );
    } catch (err) {
      if (err instanceof ApiError && err.isForbidden) setIsForbidden(true);
      setError(err instanceof Error ? err.message : t("unitMatch.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [entityType, entityId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section className={cn("space-y-3", className)}>
      <div className="flex items-center gap-2">
        <span className="flex size-6 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <SquareStack className="size-3.5" aria-hidden />
        </span>
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
          {t("unitMatch.title")}
        </h3>
        {data && data.matches.length > 0 && (
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-primary tabular-nums">
            {data.matches.length}
          </span>
        )}
      </div>

      {isForbidden ? (
        <p className="rounded-lg border border-warning/20 bg-warning/10 p-3 text-xs font-semibold text-warning-strong">
          {t("units.holdForbidden")}
        </p>
      ) : error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-xs font-semibold text-destructive"
        >
          <span>{error}</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void load()}
            className="h-7 text-xs"
          >
            {t("common.retry")}
          </Button>
        </div>
      ) : loading ? (
        <div role="status" aria-live="polite" className="space-y-2">
          <span className="sr-only">Loading</span>
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-14 animate-pulse rounded-lg bg-slate-100"
            />
          ))}
        </div>
      ) : !data?.preferences ? (
        <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 p-4 text-center text-xs text-slate-500">
          {t("unitMatch.noPreferences")}
        </p>
      ) : data.matches.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 p-4 text-center text-xs text-slate-500">
          {t("unitMatch.empty")}
        </p>
      ) : (
        <ul className="space-y-2">
          {data.matches.map((match) => (
            <li
              key={match.unitId}
              className="rounded-lg border border-slate-200 bg-white p-3 transition-colors hover:border-primary/40"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  {onSelectUnit ? (
                    <button
                      type="button"
                      onClick={() => onSelectUnit(match)}
                      className="rounded text-left text-xs font-bold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
                    >
                      {t("units.unitNumber")} {match.unitNumber}
                    </button>
                  ) : (
                    <p className="text-xs font-bold text-slate-900">
                      {t("units.unitNumber")} {match.unitNumber}
                    </p>
                  )}
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-slate-500">
                    <Building2 className="size-3 shrink-0" aria-hidden />
                    <span className="truncate">
                      {match.projectName} · {match.buildingName} ·{" "}
                      {t("units.floor")} {match.floorNumber}
                    </span>
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <p className="text-xs font-extrabold text-slate-900">
                    {formatCurrency(match.price)}
                  </p>
                  <p
                    className={cn(
                      "mt-0.5 inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                      match.matchScore >= 80
                        ? "bg-success/10 text-success-strong"
                        : match.matchScore >= 50
                          ? "bg-warning/10 text-warning-strong"
                          : "bg-slate-100 text-slate-500",
                    )}
                  >
                    {match.matchScore}% {t("unitMatch.score")}
                  </p>
                </div>
              </div>

              {(match.matchReasons.length > 0 ||
                match.matchWarnings.length > 0) && (
                <ul className="mt-2 space-y-0.5">
                  {match.matchReasons.map((reason) => (
                    <li
                      key={reason}
                      className="flex items-start gap-1.5 text-[11px] text-success-strong"
                    >
                      <CheckCircle2
                        className="mt-px size-3 shrink-0"
                        aria-hidden
                      />
                      <span>{reason}</span>
                    </li>
                  ))}
                  {match.matchWarnings.map((warning) => (
                    <li
                      key={warning}
                      className="flex items-start gap-1.5 text-[11px] text-warning-strong"
                    >
                      <AlertTriangle
                        className="mt-px size-3 shrink-0"
                        aria-hidden
                      />
                      <span>{warning}</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
