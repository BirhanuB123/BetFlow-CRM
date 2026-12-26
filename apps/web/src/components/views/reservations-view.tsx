"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FilePlus2,
  Plus,
  X,
  CheckCircle2,
  Clock,
  Eye,
  Lock,
  Search,
  FileSignature,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { TableSkeleton } from "@/components/ui/skeleton-loaders";
import { StatusPill } from "@/components/ui/status-pill";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api";
import { formatCurrency } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { useDebounce } from "@/hooks/use-debounce";
import { formatDate as fmtDate, daysRemaining } from "@/lib/date";
import { CreateReservationModal } from "@/features/reservations/create-reservation-modal";
import { useOfflineFormDraft } from "@/hooks/use-offline-form-draft";
import { ReservationVoucherModal } from "@/features/reservations/reservation-voucher-modal";
import { useTranslation } from "@/lib/i18n/language-context";

type ApiReservation = {
  id: string;
  reservationNumber: string | null;
  amount: string;
  holdPeriodDays: number;
  expiryDate: string | null;
  paymentMethod: string | null;
  receiptNumber: string | null;
  status: string;
  date: string;
  notes: string | null;
  customer: { id: string; firstName: string; lastName: string };
  unit: {
    id: string;
    unitNumber: string;
    type: string;
    status: string;
    price: string;
  };
  _count: { payments: number };
};

type CustomerOption = { id: string; firstName: string; lastName: string };
type UnitOption = {
  id: string;
  unitNumber: string;
  type: string;
  price: string;
};

const statusClass: Record<string, string> = {
  PENDING: "bg-warning/10 text-warning-strong border-warning/20 font-medium",
  APPROVED: "bg-success/10 text-success-strong border-success/20 font-bold",
  CONVERTED_TO_CONTRACT:
    "bg-primary/10 text-primary border-primary/20 font-bold",
  CANCELLED: "bg-destructive/10 text-destructive border-destructive/20",
  EXPIRED: "bg-muted text-muted-foreground border-border",
};

const paymentMethodLabels: Record<string, string> = {
  BANK_TRANSFER: "CBE / Bank Transfer (የባንክ ሐዋላ)",
  TELEBIRR: "Telebirr (ቴሌብር)",
  CBE_BIRR: "CBE Birr (ሲቢኢ ብር)",
  CASH_DEPOSIT: "Cash Deposit (በጥሬ ገንዘብ)",
  CHECK: "Check (በቼክ)",
};

function getInitials(firstName?: string, lastName?: string) {
  const f = firstName?.[0] ?? "";
  const l = lastName?.[0] ?? "";
  return (f + l).toUpperCase() || "CU";
}

export function ReservationsView() {
  const { t } = useTranslation();
  const router = useRouter();
  const { success, error: toastError } = useToast();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 200);
  const [reservations, setReservations] = useState<ApiReservation[]>([]);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [availableUnits, setAvailableUnits] = useState<UnitOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<
    "ALL" | "ACTIVE" | "APPROVED" | "EXPIRED" | "CANCELLED"
  >("ACTIVE");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeVoucher, setActiveVoucher] = useState<ApiReservation | null>(
    null,
  );

  /**
   * The reservation form submits through the offline draft queue: agents place
   * holds from site visits on weak connections, and losing a deposit entry to a
   * dropped request means re-keying it from paper.
   */
  const draft = useOfflineFormDraft("reservation-create", {
    reservationNumber: "",
    customerId: "",
    unitId: "",
    amount: "",
    holdPeriodDays: "14",
    paymentMethod: "BANK_TRANSFER",
    receiptNumber: "",
    notes: "",
  });
  const form = draft.formState;
  const setForm = draft.setFormState;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [reservationsData, customersData, unitsData] = await Promise.all([
        apiFetch<ApiReservation[]>("/reservations"),
        apiFetch<CustomerOption[]>("/customers/options"),
        apiFetch<UnitOption[]>("/units?status=AVAILABLE"),
      ]);
      setReservations(reservationsData);
      setCustomers(customersData);
      setAvailableUnits(unitsData);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load reservations",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
  }, [load]);

  const filteredReservations = useMemo(() => {
    if (!debouncedSearch.trim()) return reservations;
    const term = debouncedSearch.trim().toLowerCase();
    return reservations.filter((r) => {
      const buyer = `${r.customer.firstName} ${r.customer.lastName}`.toLowerCase();
      const unitNum = r.unit.unitNumber.toLowerCase();
      const code = (
        r.reservationNumber ?? `BF-RES-${r.id.slice(0, 8)}`
      ).toLowerCase();
      const receipt = (r.receiptNumber ?? "").toLowerCase();
      return (
        buyer.includes(term) ||
        unitNum.includes(term) ||
        code.includes(term) ||
        receipt.includes(term)
      );
    });
  }, [reservations, debouncedSearch]);

  const visible = useMemo(() => {
    if (filter === "ALL") return filteredReservations;
    if (filter === "ACTIVE") {
      return filteredReservations.filter(
        (r) => r.status === "PENDING" || r.status === "APPROVED",
      );
    }
    return filteredReservations.filter((r) => r.status === filter);
  }, [filteredReservations, filter]);

  const selectedUnitDetails = useMemo(() => {
    if (!form.unitId) return null;
    return availableUnits.find((u) => u.id === form.unitId) ?? null;
  }, [form.unitId, availableUnits]);

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      // Goes through the queue: offline it is held and replayed on reconnect,
      // and a failure keeps the entry retryable rather than discarding it.
      const sent = await draft.submit(async (data) => {
        await apiFetch<ApiReservation>("/reservations", {
          method: "POST",
          body: JSON.stringify({
            reservationNumber: data.reservationNumber || undefined,
            customerId: data.customerId,
            unitId: data.unitId,
            amount: data.amount,
            holdPeriodDays: Number(data.holdPeriodDays) || 14,
            paymentMethod: data.paymentMethod,
            receiptNumber: data.receiptNumber || undefined,
            notes: data.notes || undefined,
          }),
        });
      });

      if (sent) {
        setForm({
          reservationNumber: "",
          customerId: "",
          unitId: "",
          amount: "",
          holdPeriodDays: "14",
          paymentMethod: "BANK_TRANSFER",
          receiptNumber: "",
          notes: "",
        });
        setShowForm(false);
        success("Unit reservation created successfully. Inventory locked!");
        await load();
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to create reservation";
      setError(msg);
      toastError(msg);
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (id: string, status: string) => {
    setError(null);
    try {
      await apiFetch<ApiReservation>(`/reservations/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      if (status === "APPROVED") {
        success("Reservation approved and deposit confirmed!");
      } else if (status === "CANCELLED") {
        success("Reservation hold released. Unit restored to available stock.");
      }
      await load();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to update reservation";
      setError(msg);
      toastError(msg);
    }
  };

  return (
    <div className="space-y-6">

      {/* Section Header & Toolbar */}
      <section className="rounded-xl border border-border bg-card p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-[#233b66]">
                <FilePlus2 className="size-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-foreground">
                  {t("reservations.title")}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {t("reservations.subtitle")}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Search Bar */}
            <div className="relative min-w-[240px] flex-1 sm:flex-none">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder={t("reservations.searchReservations")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-9.5 w-full rounded-lg border border-border bg-muted pl-9 pr-8 text-xs text-foreground placeholder:text-muted-foreground focus:border-[#233b66] focus:bg-card focus:outline-none focus:ring-1 focus:ring-[#233b66] transition-colors duration-150"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-muted-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center rounded-lg border border-border bg-muted p-1">
              {(
                [
                  { id: "ACTIVE", label: t("reservations.activeReservations") },
                  { id: "APPROVED", label: t("siteVisits.statusCompleted") },
                  { id: "EXPIRED", label: t("reservations.expiredReservations") },
                  { id: "ALL", label: t("reservations.allReservations") },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={cn(
                    "rounded-md px-3 py-1 text-xs font-bold transition-colors duration-150 cursor-pointer",
                    filter === item.id
                      ? "bg-card text-[#233b66]"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <Button
              onClick={() => setShowForm(true)}
              disabled={availableUnits.length === 0 || customers.length === 0}
              className="h-9.5 font-semibold text-xs px-4 gap-1.5"
            >
              <Plus className="size-4" />
              {t("reservations.newReservation")}
            </Button>
          </div>
        </div>

        {availableUnits.length === 0 && !loading && (
          <div className="mt-4 rounded-lg border border-warning/20 bg-warning/10 p-3 text-xs font-semibold text-warning-strong flex items-center justify-between">
            <span>
              Notice: All units are currently reserved or sold. No AVAILABLE inventory available to lock.
            </span>
            <Link
              href="/units"
              className="text-[#233b66] underline hover:text-[#1a2d50]"
            >
              View Stacking Matrix →
            </Link>
          </div>
        )}
      </section>

      {/* New Reservation Modal */}
      {showForm && (
        <CreateReservationModal
          form={form}
          setForm={setForm}
          customers={customers}
          availableUnits={availableUnits}
          selectedUnitDetails={selectedUnitDetails}
          saving={saving}
          onSubmit={handleCreate}
          isOffline={draft.isOffline}
          hasDraft={draft.hasDraft}
          onRestoreDraft={() => draft.restoreDraft()}
          onClearDraft={draft.clearDraft}
          submitState={draft.submitState}
          submitError={draft.submitError}
          attempts={draft.attempts}
          onRetry={() => void draft.retry()}
          onDiscardQueued={draft.discardQueued}
        />
      )}

      {error && (
        <div className="rounded-xl border border-destructive/20 bg-destructive/10 p-4 text-xs font-semibold text-destructive shadow-2xs">
          {error}
        </div>
      )}

      {/* Main Table Section */}
      <section className="rounded-xl border border-border bg-card overflow-hidden">
        {loading ? (
          <TableSkeleton rows={5} cols={6} />
        ) : visible.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title={t("reservations.noReservationsFound")}
              description={t("reservations.subtitle")}
              actionText={t("reservations.newReservation")}
              onAction={() => setShowForm(true)}
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-muted text-foreground font-bold uppercase tracking-wider text-xs">
                  <tr>
                    <th className="px-4 py-3">{t("reservations.unitNumber")}</th>
                    <th className="px-4 py-3">{t("reservations.buyerName")}</th>
                    <th className="px-4 py-3">{t("units.type")}</th>
                    <th className="px-4 py-3">{t("reservations.depositPaid")}</th>
                    <th className="px-4 py-3">{t("reservations.expiryDate")}</th>
                    <th className="px-4 py-3">{t("dashboard.status")}</th>
                    <th className="px-4 py-3 text-right">{t("actions.status")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-medium">
                  {visible.map((reservation) => {
                    const daysLeft = daysRemaining(reservation.expiryDate);
                    const isActive =
                      reservation.status === "PENDING" ||
                      reservation.status === "APPROVED";

                    return (
                      <tr
                        key={reservation.id}
                        className="transition-colors duration-150 hover:bg-muted group"
                      >
                        {/* Ref / Code */}
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="flex size-7 items-center justify-center rounded-lg bg-muted text-foreground font-semibold text-xs">
                              #
                            </div>
                            <div>
                              <Link
                                href={`/reservations/${reservation.id}`}
                                className="font-semibold text-[#233b66] hover:underline"
                              >
                                {reservation.reservationNumber ||
                                  `BF-RES-${reservation.id.slice(0, 8)}`}
                              </Link>
                              <p className="text-xs text-muted-foreground">
                                {fmtDate(reservation.date)}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Buyer */}
                        <td className="px-4 py-3">
                          <Link
                            href={`/customers/${reservation.customer.id}`}
                            className="flex items-center gap-2 group/buyer"
                          >
                            <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[#233b66] font-bold text-xs">
                              {getInitials(
                                reservation.customer.firstName,
                                reservation.customer.lastName,
                              )}
                            </div>
                            <div>
                              <p className="font-bold text-foreground group-hover/buyer:text-[#233b66] group-hover/buyer:underline transition-colors duration-150">
                                {reservation.customer.firstName}{" "}
                                {reservation.customer.lastName}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                Property Buyer
                              </p>
                            </div>
                          </Link>
                        </td>

                        {/* Unit */}
                        <td className="px-4 py-3">
                          <div>
                            <span className="inline-flex items-center gap-1 font-bold text-foreground bg-muted border border-border px-2 py-0.5 rounded text-xs">
                              🏢 Unit {reservation.unit.unitNumber}
                            </span>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {reservation.unit.type} · Total{" "}
                              {formatCurrency(reservation.unit.price)}
                            </p>
                          </div>
                        </td>

                        {/* Amount */}
                        <td className="px-4 py-3">
                          <div>
                            <span className="font-semibold text-success-strong text-xs block">
                              {formatCurrency(reservation.amount)}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {paymentMethodLabels[
                                reservation.paymentMethod || ""
                              ] ||
                                reservation.paymentMethod ||
                                "Bank Transfer"}
                              {reservation.receiptNumber
                                ? ` (Rec: ${reservation.receiptNumber})`
                                : ""}
                            </span>
                          </div>
                        </td>

                        {/* Expiry Window */}
                        <td className="px-4 py-3">
                          {isActive ? (
                            <div>
                              <div className="flex items-center gap-1.5">
                                <Clock className="size-3.5 text-warning-strong" />
                                <span
                                  className={cn(
                                    "font-bold text-xs",
                                    daysLeft !== null && daysLeft <= 3
                                      ? "text-destructive"
                                      : "text-foreground",
                                  )}
                                >
                                  {daysLeft !== null
                                    ? daysLeft < 0
                                      ? "Hold Expired"
                                      : `${daysLeft} Days Remaining`
                                    : `${reservation.holdPeriodDays} Days`}
                                </span>
                              </div>
                              <p className="text-xs text-muted-foreground mt-0.5">
                                Deadline: {fmtDate(reservation.expiryDate)}
                              </p>
                            </div>
                          ) : (
                            <span className="text-muted-foreground text-xs">
                              Hold Released / Closed
                            </span>
                          )}
                        </td>

                        {/* Status */}
                        <td className="px-4 py-3">
                          <StatusPill status={reservation.status} />
                        </td>

                        {/* Actions */}
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Link
                              href={`/reservations/${reservation.id}`}
                              className="rounded-lg bg-muted p-1.5 text-muted-foreground hover:bg-primary hover:text-primary-foreground transition-colors duration-150 inline-flex items-center justify-center"
                              title="View Full Reservation Details & Documents"
                            >
                              <Eye className="size-3.5" />
                            </Link>

                            {reservation.status === "PENDING" && (
                              <Button
                                size="xs"
                                onClick={() =>
                                  changeStatus(reservation.id, "APPROVED")
                                }
                                className="h-7 text-xs px-2.5 shadow-2xs gap-1"
                              >
                                <CheckCircle2 className="size-3" />
                                Approve
                              </Button>
                            )}

                            {reservation.status === "APPROVED" && (
                              <Button
                                size="xs"
                                onClick={() => {
                                  router.push(
                                    `/transactions?tab=contracts&unitId=${reservation.unit.id}&customerId=${reservation.customer.id}&reservationId=${reservation.id}`,
                                  );
                                }}
                                className="h-7 text-xs px-2.5 shadow-2xs gap-1"
                                title="Convert this hold into a legal Sales Contract"
                              >
                                <FileSignature className="size-3" />
                                Create Contract
                              </Button>
                            )}

                            {isActive && (
                              <Button
                                size="xs"
                                variant="outline"
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      "Release this unit hold and return unit to available inventory?",
                                    )
                                  ) {
                                    void changeStatus(
                                      reservation.id,
                                      "CANCELLED",
                                    );
                                  }
                                }}
                                className="border-destructive/20 text-destructive hover:bg-destructive/10 h-7 text-xs px-2"
                              >
                                Release
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Hold Voucher Modal */}
      {activeVoucher && (
        <ReservationVoucherModal
          voucher={activeVoucher}
          onClose={() => setActiveVoucher(null)}
        />
      )}
    </div>
  );
}
