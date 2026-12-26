"use client";

import { AlertTriangle, CalendarCheck, Plus } from "lucide-react";

import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/language-context";
import { formatDualDate, type NextAction } from "@betflow/shared";

type Props = {
  nextAction: NextAction | null | undefined;
  /** Opens the next-step prompt. Omit to render the flag read-only. */
  onSchedule?: () => void;
  className?: string;
};

/**
 * The agreed next step on a record, or a visible flag when nothing is
 * scheduled — the "flag open leads with no next action" half of the brief.
 */
export function NextActionCell({ nextAction, onSchedule, className }: Props) {
  const { t } = useTranslation();

  if (!nextAction) {
    if (!onSchedule) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-warning/20 bg-warning/10 px-2 py-0.5 text-xs font-semibold text-warning-strong">
          <AlertTriangle className="size-3 shrink-0" aria-hidden />
          {t("workspace.noNextAction")}
        </span>
      );
    }

    return (
      <button
        type="button"
        onClick={onSchedule}
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-warning/20 bg-warning/10 px-2 py-0.5 text-xs font-semibold text-warning-strong transition-colors duration-150 hover:bg-warning/20",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1",
          className,
        )}
      >
        <Plus className="size-3 shrink-0" aria-hidden />
        {t("workspace.setNextAction")}
      </button>
    );
  }

  const due = nextAction.dueAt ? new Date(nextAction.dueAt) : null;
  const dueLabel = due ? formatDualDate(due) : t("workspace.noDueDate");

  return (
    <span
      className={cn(
        "inline-flex max-w-[220px] items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold",
        nextAction.overdue
          ? "border-destructive/20 bg-destructive/10 text-destructive"
          : "border-info/20 bg-info/10 text-info-strong",
        className,
      )}
      title={`${nextAction.title} — ${dueLabel}`}
    >
      {nextAction.overdue ? (
        <AlertTriangle className="size-3 shrink-0" aria-hidden />
      ) : (
        <CalendarCheck className="size-3 shrink-0" aria-hidden />
      )}
      <span className="truncate">{nextAction.title}</span>
    </span>
  );
}
