"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CalendarCheck, Loader2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DualDatePicker } from "@/components/ui/dual-date-picker";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/language-context";
import type { LogNextActionInput, NextAction } from "@betflow/shared";

export type NextActionTarget = {
  entityType: "Lead" | "Customer";
  entityId: string;
  /** Contact name, shown so the agent knows who they are scheduling against. */
  contactName: string;
  /** Pre-fills the outcome box after logging an interaction. */
  outcome?: string;
};

type Props = {
  target: NextActionTarget | null;
  onClose: () => void;
  onSaved?: (next: NextAction) => void;
};

/** Quick-pick offsets, in days, for the common follow-up intervals. */
const QUICK_DAYS = [1, 3, 7] as const;

/**
 * The shared DualDatePicker exchanges calendar dates as `YYYY-MM-DD`, so the
 * form state keeps that shape and only gains a time on submit.
 */
function dayKey(daysFromNow: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Follow-ups default to 09:00 local on the chosen day. */
function toDueIso(day: string): string | null {
  const match = day.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const date = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    9,
    0,
    0,
    0,
  );
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/**
 * Prompts for the agreed next step after a call, meeting, or visit is logged.
 * Opening an external app is not proof of contact, so this also captures what
 * actually happened, which the API stores as a note alongside the task.
 */
export function NextActionModal({ target, onClose, onSaved }: Props) {
  const { t } = useTranslation();
  const { success, error: toastError } = useToast();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const firstFieldRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState("");
  const [dueDay, setDueDay] = useState(() => dayKey(1));
  const [outcome, setOutcome] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset whenever a new target opens the dialog.
  useEffect(() => {
    if (!target) return;
    setTitle("");
    setDueDay(dayKey(1));
    setOutcome(target.outcome ?? "");
    setError(null);
    firstFieldRef.current?.focus();
  }, [target]);

  // Escape closes; Tab is trapped inside the dialog.
  useEffect(() => {
    if (!target) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])',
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
  }, [target, onClose]);

  if (!target) return null;

  const submit = async () => {
    const trimmed = title.trim();
    if (!trimmed) {
      setError(t("workspace.nextActionTitleRequired"));
      return;
    }

    const dueDate = toDueIso(dueDay);
    if (!dueDate) {
      setError(t("workspace.nextActionDueRequired"));
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const payload: LogNextActionInput = {
        entityType: target.entityType,
        entityId: target.entityId,
        title: trimmed,
        dueDate,
        outcome: outcome.trim() || undefined,
      };
      const next = await apiFetch<NextAction>("/workspace/next-action", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      success(t("workspace.nextActionSaved"));
      onSaved?.(next);
      onClose();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : t("workspace.nextActionFailed");
      setError(message);
      toastError(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-border bg-card p-5 shadow-xl sm:rounded-xl"
      >
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-border pb-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <CalendarCheck className="size-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <h2
                id={titleId}
                className="truncate text-sm font-bold text-foreground"
              >
                {t("workspace.nextActionTitle")}
              </h2>
              <p className="truncate text-xs text-muted-foreground">
                {target.contactName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="rounded-lg p-1 text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label
              htmlFor="next-action-title"
              className="mb-1 block text-xs font-semibold text-foreground"
            >
              {t("workspace.nextStepLabel")}
            </label>
            <input
              id="next-action-title"
              ref={firstFieldRef}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={160}
              placeholder={t("workspace.nextStepPlaceholder")}
              className="h-9 w-full rounded-lg border border-border bg-card px-3 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"
            />
          </div>

          <div>
            <span className="mb-1 block text-xs font-semibold text-foreground">
              {t("workspace.dueLabel")}
            </span>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {QUICK_DAYS.map((days) => {
                const day = dayKey(days);
                return (
                  <button
                    key={days}
                    type="button"
                    aria-pressed={dueDay === day}
                    onClick={() => setDueDay(day)}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors duration-150",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1",
                      dueDay === day
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-muted text-muted-foreground hover:border-primary/40 hover:text-primary",
                    )}
                  >
                    {days === 1
                      ? t("workspace.tomorrow")
                      : `+${days}${t("workspace.dayShort")}`}
                  </button>
                );
              })}
            </div>
            <DualDatePicker
              id="next-action-due"
              value={dueDay}
              onChange={(day) => setDueDay(day)}
            />
          </div>

          <div>
            <label
              htmlFor="next-action-outcome"
              className="mb-1 block text-xs font-semibold text-foreground"
            >
              {t("workspace.outcomeLabel")}
            </label>
            <textarea
              id="next-action-outcome"
              value={outcome}
              onChange={(e) => setOutcome(e.target.value)}
              maxLength={2000}
              rows={3}
              placeholder={t("workspace.outcomePlaceholder")}
              className="w-full rounded-lg border border-border bg-card px-3 py-2 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-destructive/20 bg-destructive/10 p-2.5 text-xs font-semibold text-destructive"
            >
              {error}
            </p>
          )}
        </div>

        <div className="mt-5 flex items-center justify-end gap-2 border-t border-border pt-3">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="h-9 text-xs font-semibold"
          >
            {t("workspace.skipForNow")}
          </Button>
          <Button
            type="button"
            onClick={() => void submit()}
            disabled={saving}
            className="h-9 gap-1.5 text-xs font-semibold"
          >
            {saving && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
            {t("workspace.saveNextAction")}
          </Button>
        </div>
      </div>
    </div>
  );
}
