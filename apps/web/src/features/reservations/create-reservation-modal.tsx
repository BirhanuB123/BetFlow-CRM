import { useEffect, useState, type FormEvent } from "react";
import {
  Sparkles,
  Receipt,
  User,
  Building,
  Coins,
  CalendarDays,
  Banknote,
  AlertCircle,
  ShieldCheck,
} from "lucide-react";
import { formatCurrency } from "@/lib/currency";
import { OfflineDraftBanner } from "@/components/ui/offline-draft-banner";
import type { SubmitState } from "@/hooks/use-offline-form-draft";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";
import { formatDualDate } from "@betflow/shared";

type KycRequirement = {
  category: string;
  label: string;
  status: "VERIFIED" | "PENDING_REVIEW" | "EXPIRED" | "MISSING";
};

type KycStatusResult = {
  customerId: string;
  customerName: string;
  buyerType: "LOCAL" | "DIASPORA";
  isKycComplete: boolean;
  completionPercentage: number;
  verifiedCount: number;
  totalRequired: number;
  requirements: KycRequirement[];
};

export type CustomerOption = { id: string; firstName: string; lastName: string };
export type UnitOption = {
  id: string;
  unitNumber: string;
  type: string;
  price: string;
};

export type ReservationFormState = {
  reservationNumber: string;
  customerId: string;
  unitId: string;
  amount: string;
  holdPeriodDays: string;
  paymentMethod: string;
  receiptNumber: string;
  notes: string;
};

interface CreateReservationModalProps {
  form: ReservationFormState;
  setForm: (val: ReservationFormState) => void;
  onSubmit: (event: FormEvent) => void;
  customers: CustomerOption[];
  availableUnits: UnitOption[];
  saving: boolean;
  selectedUnitDetails: UnitOption | null;
  isOffline?: boolean;
  hasDraft?: boolean;
  onRestoreDraft?: () => void;
  onClearDraft?: () => void;
  submitState?: SubmitState;
  submitError?: string | null;
  attempts?: number;
  onRetry?: () => void;
  onDiscardQueued?: () => void;
}

export function CreateReservationModal({
  form,
  setForm,
  onSubmit,
  customers,
  availableUnits,
  saving,
  selectedUnitDetails,
  isOffline,
  hasDraft,
  onRestoreDraft,
  onClearDraft,
  submitState,
  submitError,
  attempts,
  onRetry,
  onDiscardQueued,
}: CreateReservationModalProps) {
  const [kycStatus, setKycStatus] = useState<KycStatusResult | null>(null);
  const [loadingKyc, setLoadingKyc] = useState(false);

  useEffect(() => {
    if (!form.customerId) {
      setKycStatus(null);
      return;
    }
    let active = true;
    setLoadingKyc(true);
    apiFetch<KycStatusResult>(`/documents/kyc-status/${form.customerId}`)
      .then((res) => {
        if (active) setKycStatus(res);
      })
      .catch(() => {
        if (active) setKycStatus(null);
      })
      .finally(() => {
        if (active) setLoadingKyc(false);
      });
    return () => {
      active = false;
    };
  }, [form.customerId]);

  // Derived in an effect rather than during render: Date.now() is impure, so
  // calling it inline both trips the React Compiler purity rule and risks an
  // SSR/client hydration mismatch on the rendered deadline.
  const [holdDeadline, setHoldDeadline] = useState<string | null>(null);

  useEffect(() => {
    if (!form.holdPeriodDays) {
      setHoldDeadline(null);
      return;
    }
    setHoldDeadline(
      formatDualDate(
        new Date(Date.now() + Number(form.holdPeriodDays) * 86_400_000),
      ),
    );
  }, [form.holdPeriodDays]);

  return (
    <form
      onSubmit={onSubmit}
      className="mt-6 rounded-xl border border-primary/20 bg-gradient-to-br from-[#233b66]/5 via-primary/10 to-slate-50/50 p-5 shadow-inner transition-all"
    >
      <OfflineDraftBanner
        isOffline={isOffline}
        hasDraft={hasDraft}
        onRestoreDraft={onRestoreDraft}
        onClearDraft={onClearDraft}
        submitState={submitState}
        submitError={submitError}
        attempts={attempts}
        onRetry={onRetry}
        onDiscardQueued={onDiscardQueued}
      />
      <div className="flex items-center justify-between border-b border-[#233b66]/10 pb-3 mb-4">
        <h3 className="text-xs font-bold text-[#233b66] uppercase tracking-wider flex items-center gap-2">
          <Sparkles className="size-4 text-[#233b66]" />
          Unit Lock & Holding Deposit Details
        </h3>
        {selectedUnitDetails && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-3 py-1 text-[11px] font-bold text-success-strong border border-success/20">
            <Building className="size-3" />
            Unit {selectedUnitDetails.unitNumber} ({selectedUnitDetails.type}) · {formatCurrency(selectedUnitDetails.price)}
          </span>
        )}
      </div>

      {/* Non-blocking KYC Warning / Status Banner */}
      {kycStatus && !kycStatus.isKycComplete && (
        <div className="mb-4 rounded-xl border border-warning/30 bg-warning/10 p-3 text-xs text-slate-800 flex items-start gap-2.5 shadow-2xs">
          <AlertCircle className="size-4 text-warning-strong shrink-0 mt-0.5" />
          <div className="flex-1 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="font-bold text-slate-900">
                Notice: Customer KYC Incomplete ({kycStatus.buyerType === "DIASPORA" ? "✈️ Diaspora Preset" : "🇪🇹 Local Preset"})
              </span>
              <span className="font-bold text-warning-strong text-[11px] bg-warning/20 px-2 py-0.5 rounded-md border border-warning/30">
                {kycStatus.verifiedCount}/{kycStatus.totalRequired} Verified
              </span>
            </div>
            <p className="text-[11px] text-slate-600">
              Unverified documents: {kycStatus.requirements.filter((r) => r.status !== "VERIFIED").map((r) => r.label).join(", ")}. You may proceed with unit holding, but documents should be verified before final contract signing.
            </p>
          </div>
        </div>
      )}

      {kycStatus && kycStatus.isKycComplete && (
        <div className="mb-4 rounded-xl border border-success/30 bg-success/10 p-2.5 text-xs text-success-strong flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-success-strong" />
            <span className="font-bold">
              ✓ Customer KYC Fully Verified ({kycStatus.buyerType === "DIASPORA" ? "Diaspora Preset" : "Local Preset"})
            </span>
          </div>
          <span className="text-[11px] font-semibold">100% Complete</span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
            <Receipt className="size-3.5 text-slate-400" />
            Reservation Code (Optional)
          </label>
          <input
            type="text"
            placeholder="e.g. BF-RES-2026-015 (Auto-generated)"
            value={form.reservationNumber}
            onChange={(e) =>
              setForm({ ...form, reservationNumber: e.target.value })
            }
            className="w-full h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[#233b66] focus:outline-none focus:ring-1 focus:ring-[#233b66] shadow-2xs"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
            <User className="size-3.5 text-slate-400" />
            Select Buyer / Customer *
          </label>
          <select
            required
            value={form.customerId}
            onChange={(e) =>
              setForm({ ...form, customerId: e.target.value })
            }
            className="w-full h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[#233b66] focus:outline-none focus:ring-1 focus:ring-[#233b66] shadow-2xs"
          >
            <option value="">Select customer…</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.firstName} {c.lastName}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
            <Building className="size-3.5 text-slate-400" />
            Select Available Unit *
          </label>
          <select
            required
            value={form.unitId}
            onChange={(e) => {
              const unit = availableUnits.find(
                (u) => u.id === e.target.value,
              );
              const suggestedDeposit =
                unit && unit.price
                  ? Math.round(Number(unit.price) * 0.05)
                  : "";
              setForm({
                ...form,
                unitId: e.target.value,
                amount: suggestedDeposit
                  ? String(suggestedDeposit)
                  : form.amount,
              });
            }}
            className="w-full h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[#233b66] focus:outline-none focus:ring-1 focus:ring-[#233b66] shadow-2xs"
          >
            <option value="">Select available unit…</option>
            {availableUnits.map((u) => (
              <option key={u.id} value={u.id}>
                Unit {u.unitNumber} · {u.type} ·{" "}
                {formatCurrency(u.price)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
            <Coins className="size-3.5 text-slate-400" />
            Reservation Deposit Amount (ETB) *
          </label>
          <input
            required
            type="number"
            min="0"
            placeholder="e.g. 250000"
            value={form.amount}
            onChange={(e) =>
              setForm({ ...form, amount: e.target.value })
            }
            className="w-full h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[#233b66] focus:outline-none focus:ring-1 focus:ring-[#233b66] shadow-2xs font-semibold"
          />
          {selectedUnitDetails && form.amount && (
            <p className="mt-1 text-[11px] text-[#233b66] font-medium">
              {(
                (Number(form.amount) /
                  Number(selectedUnitDetails.price)) *
                100
              ).toFixed(1)}
              % of total unit price
            </p>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
            <CalendarDays className="size-3.5 text-slate-400" />
            Hold Expiration Window
          </label>
          <select
            value={form.holdPeriodDays}
            onChange={(e) =>
              setForm({ ...form, holdPeriodDays: e.target.value })
            }
            className="w-full h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[#233b66] focus:outline-none focus:ring-1 focus:ring-[#233b66] shadow-2xs font-medium"
          >
            <option value="7">7 Days Standard Hold</option>
            <option value="14">
              14 Days Extended Hold (Recommended)
            </option>
            <option value="30">30 Days Diaspora Buyer Window</option>
          </select>
          {holdDeadline && (
            <p className="mt-1.5 text-[11px] font-medium text-[#233b66] bg-[#233b66]/5 px-2.5 py-1.5 rounded-lg border border-[#233b66]/10 flex items-center gap-1.5">
              <Sparkles className="size-3 text-[#233b66] shrink-0" />
              <span>Deadline: {holdDeadline}</span>
            </p>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
            <Banknote className="size-3.5 text-slate-400" />
            Deposit Payment Method
          </label>
          <select
            value={form.paymentMethod}
            onChange={(e) =>
              setForm({ ...form, paymentMethod: e.target.value })
            }
            className="w-full h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[#233b66] focus:outline-none focus:ring-1 focus:ring-[#233b66] shadow-2xs"
          >
            <option value="BANK_TRANSFER">
              CBE / Bank Transfer (የባንክ ሐዋላ)
            </option>
            <option value="TELEBIRR">Telebirr (ቴሌብር)</option>
            <option value="CBE_BIRR">CBE Birr (ሲቢኢ ብር)</option>
            <option value="CASH_DEPOSIT">
              Cash Deposit (በጥሬ ገንዘብ)
            </option>
            <option value="CHECK">Check (በቼክ)</option>
          </select>
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
            <Receipt className="size-3.5 text-slate-400" />
            Bank Receipt / Transaction Ref Number
          </label>
          <input
            type="text"
            placeholder="e.g. CBE Transaction Ref FT2620689431..."
            value={form.receiptNumber}
            onChange={(e) =>
              setForm({ ...form, receiptNumber: e.target.value })
            }
            className="w-full h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[#233b66] focus:outline-none focus:ring-1 focus:ring-[#233b66] shadow-2xs"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Special Notes / Hold Conditions
          </label>
          <input
            type="text"
            placeholder="e.g. Buyer pending diaspora mortgage pre-approval..."
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            className="w-full h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[#233b66] focus:outline-none focus:ring-1 focus:ring-[#233b66] shadow-2xs"
          />
        </div>
      </div>

      <div className="mt-5 flex flex-col sm:flex-row justify-end gap-2 border-t border-[#233b66]/10 pt-3">
        <button
          type="submit"
          disabled={saving}
          className="w-full sm:w-auto rounded-lg px-5 py-2.5 sm:py-2 text-xs font-semibold shadow-sm transition-all disabled:opacity-50 cursor-pointer text-center"
        >
          {saving ? "Locking Inventory..." : "Lock Unit & Issue Hold"}
        </button>
      </div>
    </form>
  );
}
