"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  Building2,
  Calculator,
  FileDown,
  Layers,
  Loader2,
  Lock,
  Ruler,
  ShieldAlert,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { HoldCountdown } from "@/components/workspace/hold-countdown";
import { useToast } from "@/components/ui/toast";
import { apiFetch, ApiError, API_BASE_URL, getSession } from "@/lib/api";
import { formatCurrency } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/language-context";
import type { CostSheet, ContactOption } from "@betflow/shared";

export type PanelUnit = {
  id: string;
  unitNumber: string;
  type: string;
  status: string;
  price: string;
  area: number | null;
  floorNumber?: number;
  floorName?: string | null;
  buildingName?: string;
  projectName?: string;
};

type ActiveHold = {
  id: string;
  expiryDate: string | null;
  holdPeriodDays: number;
  status: string;
  customerName: string | null;
};

type Props = {
  unit: PanelUnit | null;
  onClose: () => void;
  /** Called after a hold is placed so the board can refresh. */
  onChanged?: () => void;
};

const STATUS_TONE: Record<string, string> = {
  AVAILABLE: "bg-success/10 text-success-strong border-success/30",
  RESERVED: "bg-warning/10 text-warning-strong border-warning/30",
  SOLD: "bg-destructive/10 text-destructive border-destructive/30",
};

/**
 * Side panel for one unit: details, the active hold with its countdown, placing
 * a new hold, and the cost sheet.
 */
export function UnitPanel({ unit, onClose, onChanged }: Props) {
  const { t } = useTranslation();
  const { success, error: toastError } = useToast();
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const [hold, setHold] = useState<ActiveHold | null>(null);
  const [loadingHold, setLoadingHold] = useState(false);
  const [customers, setCustomers] = useState<ContactOption[]>([]);
  const [holdCustomerId, setHoldCustomerId] = useState("");
  const [holdDays, setHoldDays] = useState(14);
  const [holdAmount, setHoldAmount] = useState("");
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isForbidden, setIsForbidden] = useState(false);

  const [costSheet, setCostSheet] = useState<CostSheet | null>(null);
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const loadHold = useCallback(async () => {
    if (!unit) return;
    setLoadingHold(true);
    setError(null);
    setIsForbidden(false);
    try {
      const rows = await apiFetch<
        Array<{
          id: string;
          status: string;
          expiryDate: string | null;
          holdPeriodDays: number;
          unit?: { id: string };
          customer?: { firstName: string; lastName: string };
        }>
      >("/reservations");

      const active =
        rows.find(
          (r) =>
            r.unit?.id === unit.id &&
            ["PENDING", "APPROVED"].includes(r.status),
        ) ?? null;

      setHold(
        active
          ? {
              id: active.id,
              expiryDate: active.expiryDate,
              holdPeriodDays: active.holdPeriodDays,
              status: active.status,
              customerName: active.customer
                ? `${active.customer.firstName} ${active.customer.lastName}`.trim()
                : null,
            }
          : null,
      );
    } catch (err) {
      if (err instanceof ApiError && err.isForbidden) setIsForbidden(true);
      setError(err instanceof Error ? err.message : t("units.holdLoadFailed"));
    } finally {
      setLoadingHold(false);
    }
  }, [unit, t]);

  useEffect(() => {
    if (!unit) return;
    setCostSheet(null);
    setHoldAmount("");
    setHoldCustomerId("");
    void loadHold();
    closeRef.current?.focus();

    apiFetch<ContactOption[]>("/customers/options")
      .then(setCustomers)
      .catch(() => setCustomers([]));
  }, [unit, loadHold]);

  // Escape closes; Tab is trapped inside the panel.
  useEffect(() => {
    if (!unit) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [unit, onClose]);

  if (!unit) return null;

  const placeHold = async () => {
    if (!holdCustomerId) {
      setError(t("holds.customerRequired"));
      return;
    }
    setPlacing(true);
    setError(null);
    try {
      await apiFetch("/reservations", {
        method: "POST",
        body: JSON.stringify({
          customerId: holdCustomerId,
          unitId: unit.id,
          amount: Number(holdAmount) || 0,
          holdPeriodDays: holdDays,
        }),
      });
      success(t("holds.placed"));
      await loadHold();
      onChanged?.();
    } catch (err) {
      // A losing race reports "unit is reserved, not available" from the API's
      // row lock — surface it verbatim rather than a generic failure.
      const message =
        err instanceof Error ? err.message : t("holds.placeFailed");
      setError(message);
      toastError(message);
      onChanged?.();
    } finally {
      setPlacing(false);
    }
  };

  const loadCostSheet = async () => {
    setLoadingSheet(true);
    setError(null);
    try {
      setCostSheet(await apiFetch<CostSheet>(`/units/${unit.id}/cost-sheet`));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t("costSheet.loadFailed"),
      );
    } finally {
      setLoadingSheet(false);
    }
  };

  /**
   * The PDF endpoint is a POST returning a binary body, so it is fetched
   * directly rather than through apiFetch, which assumes JSON.
   */
  const downloadPdf = async () => {
    setDownloading(true);
    setError(null);
    try {
      const token = getSession()?.accessToken;
      const res = await fetch(`${API_BASE_URL}/units/${unit.id}/cost-sheet`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          downPaymentPercent: 30,
          installmentsCount: 8,
          handoverPercent: 10,
        }),
      });
      if (!res.ok) {
        throw new Error(await res.text().catch(() => "") || t("costSheet.loadFailed"));
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `cost-sheet-unit-${unit.unitNumber}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      success(t("costSheet.issued"));
    } catch (err) {
      const message =
        err instanceof Error ? err.message : t("costSheet.loadFailed");
      setError(message);
      toastError(message);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          "absolute inset-x-0 bottom-0 flex max-h-[90vh] flex-col rounded-t-2xl border-border bg-card shadow-2xl",
          "sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-full sm:max-w-md sm:rounded-none sm:border-l",
        )}
      >
        <header className="flex items-start justify-between gap-3 border-b border-border p-4">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="truncate text-sm font-semibold text-foreground"
            >
              {t("units.unitNumber")} {unit.unitNumber}
            </h2>
            <p className="mt-1 flex flex-wrap items-center gap-1.5">
              <span
                className={cn(
                  "rounded-full border px-2 py-0.5 text-xs font-bold uppercase tracking-wide",
                  STATUS_TONE[unit.status] ??
                    "border-border bg-muted text-muted-foreground",
                )}
              >
                {unit.status}
              </span>
              <span className="text-xs font-medium text-muted-foreground">
                {unit.type}
              </span>
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="rounded-lg p-1 text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="size-4" aria-hidden />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
          {isForbidden && (
            <p className="flex items-center gap-1.5 rounded-lg border border-warning/20 bg-warning/10 p-3 text-xs font-semibold text-warning-strong">
              <ShieldAlert className="size-3.5 shrink-0" aria-hidden />
              {t("units.holdForbidden")}
            </p>
          )}

          {error && !isForbidden && (
            <p
              role="alert"
              className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-xs font-semibold text-destructive"
            >
              {error}
            </p>
          )}

          <div className="rounded-xl bg-muted p-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t("units.price")}
            </p>
            <p className="mt-0.5 text-lg font-semibold text-foreground">
              {formatCurrency(unit.price)}
            </p>
          </div>

          <dl className="space-y-1.5 text-xs">
            <Detail
              icon={Building2}
              label={t("units.building")}
              value={
                [unit.projectName, unit.buildingName]
                  .filter(Boolean)
                  .join(" · ") || "—"
              }
            />
            <Detail
              icon={Layers}
              label={t("units.floor")}
              value={unit.floorName || `${unit.floorNumber ?? "—"}`}
            />
            <Detail
              icon={Ruler}
              label={t("units.area")}
              value={unit.area ? `${unit.area} m²` : "—"}
            />
          </dl>

          {/* Active hold */}
          <section className="rounded-xl border border-border p-3">
            <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <Lock className="size-3.5 text-muted-foreground" aria-hidden />
              {t("holds.title")}
            </h3>

            {loadingHold ? (
              <div className="mt-2 h-4 w-32 animate-pulse rounded bg-border" />
            ) : hold ? (
              <div className="mt-2 space-y-1.5">
                <HoldCountdown expiryDate={hold.expiryDate} />
                <p className="text-xs text-muted-foreground">
                  {hold.customerName ?? t("holds.unknownCustomer")} ·{" "}
                  {hold.holdPeriodDays} {t("holds.days")} · {hold.status}
                </p>
              </div>
            ) : unit.status === "AVAILABLE" ? (
              <div className="mt-2.5 space-y-2">
                <label
                  htmlFor="hold-customer"
                  className="block text-xs font-semibold text-muted-foreground"
                >
                  {t("holds.customer")}
                </label>
                <select
                  id="hold-customer"
                  value={holdCustomerId}
                  onChange={(e) => setHoldCustomerId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-border bg-card px-2 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"
                >
                  <option value="">{t("holds.selectCustomer")}</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.firstName} {c.lastName}
                    </option>
                  ))}
                </select>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor="hold-days"
                      className="block text-xs font-semibold text-muted-foreground"
                    >
                      {t("holds.period")}
                    </label>
                    <select
                      id="hold-days"
                      value={holdDays}
                      onChange={(e) => setHoldDays(Number(e.target.value))}
                      className="h-9 w-full rounded-lg border border-border bg-card px-2 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"
                    >
                      <option value={7}>7 {t("holds.days")}</option>
                      <option value={14}>14 {t("holds.days")}</option>
                      <option value={30}>30 {t("holds.days")}</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="hold-amount"
                      className="block text-xs font-semibold text-muted-foreground"
                    >
                      {t("holds.deposit")}
                    </label>
                    <input
                      id="hold-amount"
                      type="number"
                      min="0"
                      step="0.01"
                      value={holdAmount}
                      onChange={(e) => setHoldAmount(e.target.value)}
                      className="h-9 w-full rounded-lg border border-border bg-card px-2 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"
                    />
                  </div>
                </div>

                <Button
                  onClick={() => void placeHold()}
                  disabled={placing || !holdCustomerId}
                  className="h-9 w-full gap-1.5 text-xs font-semibold"
                >
                  {placing && (
                    <Loader2 className="size-3.5 animate-spin" aria-hidden />
                  )}
                  {t("holds.place")}
                </Button>
              </div>
            ) : (
              <p className="mt-2 text-xs text-muted-foreground">
                {t("holds.notAvailable")}
              </p>
            )}
          </section>

          {/* Cost sheet */}
          <section className="rounded-xl border border-border p-3">
            <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <Calculator className="size-3.5 text-muted-foreground" aria-hidden />
              {t("costSheet.title")}
            </h3>

            {costSheet ? (
              <div className="mt-2 space-y-1 text-xs">
                {costSheet.buyerLines.map((line) => (
                  <div
                    key={line.code}
                    className="flex items-baseline justify-between gap-2"
                  >
                    <span
                      className={cn(
                        "min-w-0 truncate",
                        line.unconfirmed
                          ? "text-warning-strong"
                          : "text-muted-foreground",
                      )}
                      title={line.legalBasis}
                    >
                      {line.label}
                    </span>
                    <span className="shrink-0 font-semibold text-slate-800">
                      {line.kind === "EXEMPT"
                        ? t("costSheet.exempt")
                        : formatCurrency(line.amount)}
                    </span>
                  </div>
                ))}
                <div className="mt-1.5 flex items-baseline justify-between border-t border-border pt-1.5">
                  <span className="font-bold text-foreground">
                    {t("costSheet.total")}
                  </span>
                  <span className="font-semibold text-primary">
                    {formatCurrency(costSheet.totalPayableByBuyer)}
                  </span>
                </div>
                {costSheet.unconfirmedCodes.length > 0 && (
                  <p className="mt-1.5 rounded border border-warning/20 bg-warning/10 p-1.5 text-xs font-medium text-warning-strong">
                    {t("costSheet.unconfirmedNotice")}
                  </p>
                )}
              </div>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void loadCostSheet()}
                disabled={loadingSheet}
                className="mt-2 h-8 w-full gap-1.5 text-xs font-semibold"
              >
                {loadingSheet && (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden />
                )}
                {t("costSheet.preview")}
              </Button>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={() => void downloadPdf()}
              disabled={downloading}
              className="mt-2 h-8 w-full gap-1.5 text-xs font-semibold"
            >
              {downloading ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
              ) : (
                <FileDown className="size-3.5" aria-hidden />
              )}
              {t("costSheet.download")}
            </Button>
          </section>
        </div>
      </div>
    </div>
  );
}

function Detail({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Building2;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <dt className="flex shrink-0 items-center gap-1.5 text-muted-foreground">
        <Icon className="size-3.5" aria-hidden />
        <span className="sr-only">{label}</span>
      </dt>
      <dd className="min-w-0 truncate text-foreground">{value}</dd>
    </div>
  );
}
