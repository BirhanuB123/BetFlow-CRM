"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import {
  AlertTriangle,
  Clock,
  Plus,
  X,
  Search,
  GripVertical,
  Trash2,
  Pencil,
} from "lucide-react";

import { CrmTable } from "@/components/tables/crm-table";
import { AvatarName } from "@/components/ui/avatar";
import { MoveStageMenu } from "@/components/workspace/move-stage-menu";
import { Button } from "@/components/ui/button";
import { StatCard, StatRow } from "@/components/ui/stat-card";
import { PipelineSkeleton } from "@/components/ui/skeleton-loaders";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api";
import { currentCurrency, formatCurrency } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/language-context";
import type {
  DealStage as Stage,
  ApiDeal,
  CustomerOption,
  NewDeal,
} from "@betflow/shared";

function formatValue(value: string | number) {
  return formatCurrency(value);
}

/**
 * Days the deal has spent in its current stage, flagged once it goes stale, so
 * a board full of cards shows at a glance which ones have stopped moving.
 */
function StageAge({
  daysInStage,
  isStale,
}: {
  daysInStage?: number;
  isStale?: boolean;
}) {
  const { t } = useTranslation();
  if (daysInStage === undefined) return null;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-xs font-semibold tabular-nums",
        isStale
          ? "border-destructive/30 bg-destructive/10 text-destructive"
          : "border-border bg-muted text-muted-foreground",
      )}
      title={
        isStale ? t("pipeline.staleHint") : t("pipeline.daysInStageHint")
      }
    >
      {isStale && <AlertTriangle className="size-2.5 shrink-0" aria-hidden />}
      <Clock className="size-2.5 shrink-0" aria-hidden />
      {daysInStage}
      {t("workspace.dayShort")}
      {isStale && <span className="ml-0.5">{t("pipeline.stale")}</span>}
    </span>
  );
}

export function DealsView() {
  const { t } = useTranslation();
  const { success, error: toastError } = useToast();
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void | Promise<void>;
  }>({
    isOpen: false,
    title: "",
    message: "",
    onConfirm: () => {},
  });
  const [deals, setDeals] = useState<ApiDeal[]>([]);
  const [stages, setStages] = useState<Stage[]>([]);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draggingDealId, setDraggingDealId] = useState<string | null>(null);
  const [movingDealId, setMovingDealId] = useState<string | null>(null);
  const [form, setForm] = useState<NewDeal>({
    name: "",
    value: "",
    customerId: "",
    stageId: "",
  });
  const [editingDeal, setEditingDeal] = useState<{
    id: string;
    name: string;
    value: string;
    customerId: string;
    stageId: string;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dealsData, stagesData, customersData] = await Promise.all([
        apiFetch<ApiDeal[]>("/deals"),
        apiFetch<Stage[]>("/deals/stages"),
        apiFetch<CustomerOption[]>("/customers/options"),
      ]);
      setDeals(dealsData);
      setStages(stagesData);
      setCustomers(customersData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load deals");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredDeals = useMemo(() => {
    if (!search.trim()) return deals;
    const term = search.trim().toLowerCase();
    return deals.filter((d) => {
      const nameMatch = d.name.toLowerCase().includes(term);
      const custMatch = `${d.customer.firstName} ${d.customer.lastName}`
        .toLowerCase()
        .includes(term);
      return nameMatch || custMatch;
    });
  }, [deals, search]);

  const dealsByStage = useMemo(() => {
    const map = new Map<string, ApiDeal[]>();
    for (const stage of stages) map.set(stage.id, []);
    for (const deal of filteredDeals) {
      const bucket = map.get(deal.stage.id);
      if (bucket) bucket.push(deal);
      else map.set(deal.stage.id, [deal]);
    }
    return map;
  }, [filteredDeals, stages]);

  // Economic metrics calculations
  const totalPipelineVolume = useMemo(() => {
    return filteredDeals.reduce((sum, d) => sum + (Number(d.value) || 0), 0);
  }, [filteredDeals]);

  const weightedForecastVolume = useMemo(() => {
    return filteredDeals.reduce((sum, d) => {
      const val = Number(d.value) || 0;
      const prob = (d.stage?.probability ?? 0) / 100;
      return sum + val * prob;
    }, 0);
  }, [filteredDeals]);

  const avgDealValue = useMemo(() => {
    return filteredDeals.length > 0
      ? Math.round(totalPipelineVolume / filteredDeals.length)
      : 0;
  }, [filteredDeals, totalPipelineVolume]);

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await apiFetch<ApiDeal>("/deals", {
        method: "POST",
        body: JSON.stringify({
          name: form.name,
          value: form.value,
          customerId: form.customerId,
          stageId: form.stageId,
        }),
      });
      setForm({ name: "", value: "", customerId: "", stageId: "" });
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create deal");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateDeal = async (event: FormEvent) => {
    event.preventDefault();
    if (!editingDeal) return;
    setSaving(true);
    setError(null);
    try {
      await apiFetch<ApiDeal>(`/deals/${editingDeal.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: editingDeal.name,
          value: editingDeal.value,
          customerId: editingDeal.customerId,
          stageId: editingDeal.stageId,
        }),
      });
      setEditingDeal(null);
      success("Deal updated successfully");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update deal");
      toastError("Failed to update deal");
    } finally {
      setSaving(false);
    }
  };

  /**
   * Moves a deal between stages optimistically, restoring the previous board on
   * failure.
   *
   * The card jumps immediately so the gesture feels committed, then the server
   * confirms. A failure puts the exact prior state back and says why, instead of
   * refetching and leaving the agent to work out whether the move landed.
   */
  const moveStage = async (dealId: string, stageId: string) => {
    const targetStage = stages.find((s) => s.id === stageId);
    const current = deals.find((d) => d.id === dealId);
    if (!targetStage || !current || current.stage.id === stageId) return;

    setError(null);
    setMovingDealId(dealId);

    // Snapshot for rollback — the whole list, so a concurrent edit elsewhere in
    // this render is not clobbered by a partial restore.
    const snapshot = deals;

    setDeals((prev) =>
      prev.map((d) =>
        d.id === dealId
          ? {
              ...d,
              stage: targetStage,
              // The deal has just entered this stage, so its age resets.
              stageEnteredAt: new Date().toISOString(),
              daysInStage: 0,
              isStale: false,
            }
          : d,
      ),
    );

    try {
      await apiFetch(`/deals/${dealId}/stage`, {
        method: "PATCH",
        body: JSON.stringify({ stageId }),
      });
      success(`${current.name} → ${targetStage.name}`);
    } catch (err) {
      setDeals(snapshot);
      const message =
        err instanceof Error ? err.message : "Failed to move deal";
      setError(message);
      toastError(message);
    } finally {
      setMovingDealId(null);
    }
  };

  const handleDeleteDeal = (dealId: string) => {
    setConfirmModal({
      isOpen: true,
      title: "Delete Deal",
      message:
        "Are you sure you want to delete this deal opportunity? This action cannot be undone.",
      onConfirm: async () => {
        try {
          setDeals((prev) => prev.filter((d) => d.id !== dealId));
          await apiFetch(`/deals/${dealId}`, { method: "DELETE" });
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
          success("Deal deleted successfully");
        } catch (err) {
          setError(
            err instanceof Error ? err.message : "Failed to delete deal",
          );
          toastError("Failed to delete deal");
          await load();
        }
      },
    });
  };

  return (
    <div className="space-y-6">
      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        onConfirm={confirmModal.onConfirm}
        onClose={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
      />

      {/* Edit Deal Modal */}
      {editingDeal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-border bg-card p-6 shadow-xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-border pb-3 mb-4">
              <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                <Pencil className="size-4 text-primary" />
                Edit Deal Opportunity
              </h3>
              <button
                type="button"
                onClick={() => setEditingDeal(null)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateDeal} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-foreground mb-1">
                  Opportunity Name *
                </label>
                <input
                  required
                  value={editingDeal.name}
                  onChange={(e) =>
                    setEditingDeal({ ...editingDeal, name: e.target.value })
                  }
                  placeholder="e.g. Saron Taddesse - Penthouse Deal"
                  className="w-full h-9 rounded-lg border border-border bg-card px-3 text-xs outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1">
                  Deal Value Amount ({currentCurrency()}) *
                </label>
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  value={editingDeal.value}
                  onChange={(e) =>
                    setEditingDeal({ ...editingDeal, value: e.target.value })
                  }
                  placeholder="Payment / deal value amount"
                  className="w-full h-9 rounded-lg border border-border bg-card px-3 text-xs outline-none focus:border-primary font-mono font-bold text-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1">
                  Associated Client / Customer *
                </label>
                <select
                  required
                  aria-label="Customer option"
                  value={editingDeal.customerId}
                  onChange={(e) =>
                    setEditingDeal({
                      ...editingDeal,
                      customerId: e.target.value,
                    })
                  }
                  className="w-full h-9 rounded-lg border border-border bg-card px-3 text-xs outline-none focus:border-primary"
                >
                  <option value="">Select customer…</option>
                  {customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.firstName} {customer.lastName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1">
                  Pipeline Stage *
                </label>
                <select
                  required
                  aria-label="Stage option"
                  value={editingDeal.stageId}
                  onChange={(e) =>
                    setEditingDeal({
                      ...editingDeal,
                      stageId: e.target.value,
                    })
                  }
                  className="w-full h-9 rounded-lg border border-border bg-card px-3 text-xs outline-none focus:border-primary"
                >
                  <option value="">Select stage…</option>
                  {stages.map((stage) => (
                    <option key={stage.id} value={stage.id}>
                      {stage.name} ({stage.probability}% win probability)
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingDeal(null)}
                  className="h-9 text-xs font-semibold"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={saving}
                  className="h-9 text-xs font-semibold"
                >
                  {saving ? "Saving Changes…" : "Update Deal"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Metric Summary Cards */}
      <StatRow>
        <StatCard
          label="Total Pipeline Volume"
          value={formatValue(totalPipelineVolume)}
          detail={`${filteredDeals.length} active opportunities`}
          color="indigo"
        />
        <StatCard
          label="Weighted Forecast Volume"
          value={formatValue(weightedForecastVolume)}
          detail="Adjusted for stage probability"
          color="emerald"
        />
        <StatCard
          label="Average Deal Size"
          value={formatValue(avgDealValue)}
          detail="Average deal value"
          color="blue"
        />
      </StatRow>

      {/* Toolbar: Search + View Toggle + Action */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex h-9 w-full items-center gap-2 rounded-lg border border-border bg-card px-3 text-muted-foreground sm:w-80">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            aria-label="Search deals"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by deal or customer name…"
            className="w-full bg-transparent text-xs text-slate-800 outline-none placeholder:text-muted-foreground"
          />
        </label>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Button
            onClick={() => setShowForm((value) => !value)}
            disabled={customers.length === 0 || stages.length === 0}
            className="w-full sm:w-auto h-9 text-xs font-semibold"
          >
            {showForm ? (
              <X className="size-4 mr-1.5 shrink-0" />
            ) : (
              <Plus className="size-4 mr-1.5 shrink-0" />
            )}
            <span>{showForm ? "Cancel" : "New Deal Opportunity"}</span>
          </Button>
        </div>
      </div>

      {/* Create Deal Form */}
      {showForm && (
        <form
          onSubmit={handleCreate}
          className="grid gap-3.5 rounded-xl border border-primary/10 bg-primary/5 p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <input
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Deal Opportunity Name *"
            className="h-9 rounded-lg border border-border bg-card px-3 text-xs outline-none focus:border-primary"
          />
          <input
            required
            type="number"
            min="0"
            step="0.01"
            value={form.value}
            onChange={(e) => setForm({ ...form, value: e.target.value })}
            placeholder={`Deal Value (${currentCurrency()}) *`}
            className="h-9 rounded-lg border border-border bg-card px-3 text-xs outline-none focus:border-primary"
          />
          <select
            required
            aria-label="Customer option"
            value={form.customerId}
            onChange={(e) => setForm({ ...form, customerId: e.target.value })}
            className="h-9 rounded-lg border border-border bg-card px-3 text-xs outline-none focus:border-primary"
          >
            <option value="">Select customer…</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.firstName} {customer.lastName}
              </option>
            ))}
          </select>
          <select
            required
            aria-label="Stage option"
            value={form.stageId}
            onChange={(e) => setForm({ ...form, stageId: e.target.value })}
            className="h-9 rounded-lg border border-border bg-card px-3 text-xs outline-none focus:border-primary"
          >
            <option value="">Select stage…</option>
            {stages.map((stage) => (
              <option key={stage.id} value={stage.id}>
                {stage.name} ({stage.probability}%)
              </option>
            ))}
          </select>
          <div className="col-span-full flex justify-end gap-2 pt-1">
            <Button
              type="submit"
              disabled={saving}
              className="h-9 text-xs font-semibold"
            >
              {saving ? "Saving Deal…" : "Save Opportunity"}
            </Button>
          </div>
        </form>
      )}

      {error && (
        <p className="rounded-lg border border-destructive/20 bg-destructive/10 p-3.5 text-xs font-semibold text-destructive">
          {error}
        </p>
      )}

      {loading ? (
        <PipelineSkeleton columns={4} />
      ) : (
        <>
          <div className="flex flex-col md:flex-row md:overflow-x-auto gap-4 pb-2">
            {stages.map((stage) => {
              const stageDeals = dealsByStage.get(stage.id) ?? [];
              const stageTotalVal = stageDeals.reduce(
                (acc, d) => acc + (Number(d.value) || 0),
                0,
              );

              return (
                <section
                  key={stage.id}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const dealId =
                      e.dataTransfer.getData("text/plain") || draggingDealId;
                    if (dealId) {
                      void moveStage(dealId, stage.id);
                      setDraggingDealId(null);
                    }
                  }}
                  className="flex w-full flex-col rounded-xl border border-border bg-muted p-3 md:w-72 md:min-w-72 md:shrink-0"
                >
                  {/* Stage header: the name, how many, and how much. The total
                      sits on its own line — beside the name it squeezed the
                      stage down to "Offer and negot…" in a 288px column. */}
                  <div className="mb-3 border-b border-border px-1 pb-2.5">
                    <div className="flex items-center gap-2">
                      <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
                        {stage.name}
                      </h2>
                      <span
                        data-numeric
                        className="inline-flex shrink-0 items-center justify-center rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-primary"
                      >
                        {stageDeals.length}
                      </span>
                    </div>
                    <div className="mt-1 flex items-baseline justify-between gap-2">
                      <p className="min-w-0 truncate text-xs text-muted-foreground">
                        {t("deals.winProbability")}{" "}
                        <span data-numeric className="font-medium text-foreground">
                          {stage.probability}%
                        </span>
                      </p>
                      <span
                        data-numeric
                        className="shrink-0 text-sm font-semibold whitespace-nowrap text-foreground"
                      >
                        {formatValue(stageTotalVal)}
                      </span>
                    </div>
                  </div>

                  {/* Stage Cards */}
                  <div className="space-y-3 flex-1">
                    {stageDeals.length > 0 ? (
                      stageDeals.map((deal) => (
                        <article
                          key={deal.id}
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData("text/plain", deal.id);
                            setDraggingDealId(deal.id);
                          }}
                          className={cn(
                            "group relative cursor-grab rounded-xl border border-border bg-card p-3.5 transition-colors duration-150 hover:border-brand-100 active:cursor-grabbing",
                            draggingDealId === deal.id &&
                              "border-dashed border-primary opacity-50",
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <GripVertical
                                className="size-4 shrink-0 text-muted-foreground"
                                aria-hidden="true"
                              />
                              <h3 className="truncate text-sm font-semibold text-foreground">
                                {deal.name}
                              </h3>
                            </div>
                            {/* Always visible: these were revealed on hover,
                                which never happens on a phone. */}
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingDeal({
                                    id: deal.id,
                                    name: deal.name,
                                    value: deal.value,
                                    customerId: deal.customer.id,
                                    stageId: deal.stage.id,
                                  })
                                }
                                className="cursor-pointer p-0.5 text-muted-foreground transition-colors duration-150 hover:text-primary"
                                title={t("deals.editDeal")}
                                aria-label={t("deals.editDeal")}
                              >
                                <Pencil className="size-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteDeal(deal.id)}
                                className="cursor-pointer p-0.5 text-muted-foreground transition-colors duration-150 hover:text-danger"
                                title={t("deals.deleteDeal")}
                                aria-label={t("deals.deleteDeal")}
                              >
                                <Trash2 className="size-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>

                          <p className="mt-2 truncate text-xs text-muted-foreground">
                            {deal.customer.firstName} {deal.customer.lastName}
                            {deal.unit
                              ? ` · ${t("deals.unit")} ${deal.unit.unitNumber}`
                              : ""}
                          </p>

                          {/* Stacked, not side by side: in a 288px column the
                              two amounts competed, the deal value broke across
                              lines and the forecast lost its own label, leaving
                              two unlabelled numbers. */}
                          <div className="mt-3.5 border-t border-border pt-2.5">
                            <p
                              data-numeric
                              className="text-sm font-semibold whitespace-nowrap text-foreground"
                            >
                              {formatValue(deal.value)}
                            </p>
                            {/* A derived projection, not a status, so it does
                                not borrow the success colour. */}
                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                              <span data-numeric>
                                {formatValue(
                                  Math.round(
                                    (Number(deal.value) || 0) *
                                      (stage.probability / 100),
                                  ),
                                )}
                              </span>{" "}
                              {t("deals.forecast")}
                            </p>
                          </div>

                          {/* How long this deal has sat here. Dragging is
                              unreliable on touch, so the menu below is the
                              dependable way to move it. */}
                          <div className="mt-2 flex items-center justify-between gap-2">
                            <StageAge
                              daysInStage={deal.daysInStage}
                              isStale={deal.isStale}
                            />
                          </div>

                          <MoveStageMenu
                            className="mt-2"
                            stages={stages}
                            currentStageId={deal.stage.id}
                            dealName={deal.name}
                            busy={movingDealId === deal.id}
                            onMove={(stageId) => moveStage(deal.id, stageId)}
                          />
                        </article>
                      ))
                    ) : (
                      <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                        {t("deals.dropHere")}
                      </div>
                    )}
                  </div>
                </section>
              );
            })}
          </div>

          {/* Opportunity Table View */}
          <section className="mt-6 overflow-hidden rounded-xl border border-border bg-card">
            <div className="border-b border-border p-5">
              <h2 className="text-sm font-semibold text-foreground">
                {t("deals.forecastTable")}
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {t("deals.forecastTableHint")}
              </p>
            </div>
            {filteredDeals.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">
                {t("deals.noneFound")}
              </p>
            ) : (
              <CrmTable
                numericColumns={[3, 5, 6]}
                columns={[
                  t("deals.dealName"),
                  t("deals.customer"),
                  t("deals.unit"),
                  t("deals.value"),
                  t("deals.stage"),
                  t("deals.winProbShort"),
                  t("deals.weightedValue"),
                  t("deals.actions"),
                ]}
                rows={filteredDeals.map((deal) => {
                  const val = Number(deal.value) || 0;
                  const weighted = Math.round(
                    val * ((deal.stage?.probability ?? 0) / 100),
                  );
                  const customerName =
                    `${deal.customer?.firstName ?? ""} ${deal.customer?.lastName ?? ""}`.trim();
                  return [
                    <span key="name" className="font-medium text-primary">
                      {deal.name}
                    </span>,
                    customerName ? (
                      <AvatarName key="customer" name={customerName} />
                    ) : (
                      "—"
                    ),
                    deal.unit ? `${t("deals.unit")} ${deal.unit.unitNumber}` : "—",
                    formatValue(deal.value),
                    <span
                      key="stage"
                      className="inline-flex items-center rounded-full border border-brand-100 bg-brand-50 px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-primary"
                    >
                      {deal.stage?.name}
                    </span>,
                    `${deal.stage?.probability ?? 0}%`,
                    <span key="weighted" className="font-medium text-foreground">
                      {formatValue(weighted)}
                    </span>,
                    <div key="actions" className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setEditingDeal({
                            id: deal.id,
                            name: deal.name,
                            value: deal.value,
                            customerId: deal.customer?.id ?? "",
                            stageId: deal.stage?.id ?? "",
                          })
                        }
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground transition-colors duration-150 hover:bg-brand-50 hover:text-primary"
                      >
                        <Pencil className="size-3" aria-hidden="true" />
                        <span>{t("actions.edit")}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDeal(deal.id)}
                        aria-label={t("deals.deleteDeal")}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-danger/20 bg-danger/10 px-2.5 py-1 text-xs font-medium text-danger transition-colors duration-150 hover:bg-danger/20"
                      >
                        <Trash2 className="size-3" aria-hidden="true" />
                      </button>
                    </div>,
                  ];
                })}
              />
            )}
          </section>
        </>
      )}
    </div>
  );
}
