"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  ListChecks,
  MapPin,
  Phone,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  UserPlus,
} from "lucide-react";

import { AccessRestricted } from "@/components/ui/access-restricted";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { formatDuration } from "@/components/workspace/response-time-badge";
import {
  NextActionModal,
  type NextActionTarget,
} from "@/components/workspace/next-action-modal";
import { apiFetch, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/language-context";
import type {
  TodayAction,
  TodayItem,
  TodayItemKind,
  TodayQueue,
} from "@betflow/shared";

const KIND_ICON: Record<TodayItemKind, typeof Phone> = {
  OVERDUE_FOLLOW_UP: Phone,
  TASK: ClipboardList,
  MEETING: CalendarDays,
  SITE_VISIT: MapPin,
  NEW_LEAD: UserPlus,
  EXPIRING_HOLD: ShieldAlert,
};

const KIND_LABEL_KEY: Record<TodayItemKind, string> = {
  OVERDUE_FOLLOW_UP: "today.kindOverdueFollowUp",
  TASK: "today.kindTask",
  MEETING: "today.kindMeeting",
  SITE_VISIT: "today.kindSiteVisit",
  NEW_LEAD: "today.kindNewLead",
  EXPIRING_HOLD: "today.kindExpiringHold",
};

const ACTION_LABEL_KEY: Record<TodayAction, string> = {
  LOG_OUTCOME: "today.actionLogOutcome",
  COMPLETE_TASK: "today.actionCompleteTask",
  CONFIRM_VISIT: "today.actionConfirmVisit",
  CALL_LEAD: "today.actionCallLead",
  REVIEW_HOLD: "today.actionReviewHold",
  OPEN_RECORD: "today.actionOpenRecord",
};

/** Where a row's title links to. */
function hrefFor(item: TodayItem): string {
  switch (item.entityType) {
    case "Customer":
      return `/customers/${item.entityId}`;
    case "Reservation":
      return `/reservations/${item.entityId}`;
    case "Task":
      return "/tasks";
    case "Meeting":
      return "/meetings";
    case "SiteVisit":
      return "/site-visits";
    default:
      return "/pipeline?tab=leads";
  }
}

export function TodayView() {
  const { t } = useTranslation();
  const { success, error: toastError } = useToast();

  const [queue, setQueue] = useState<TodayQueue | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isForbidden, setIsForbidden] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [nextActionTarget, setNextActionTarget] =
    useState<NextActionTarget | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    setError(null);
    setIsForbidden(false);
    try {
      const data = await apiFetch<TodayQueue>("/workspace/today");
      setQueue(data);
    } catch (err) {
      if (err instanceof ApiError && err.isForbidden) {
        setIsForbidden(true);
      }
      setError(
        err instanceof Error ? err.message : t("today.loadFailed"),
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const totalOutstanding = useMemo(() => {
    if (!queue) return 0;
    return Object.values(queue.counts).reduce((sum, n) => sum + n, 0);
  }, [queue]);

  /** Optimistically drop a row, rolling back if the write fails. */
  const completeTask = async (item: TodayItem) => {
    setBusyId(item.id);
    const snapshot = queue;
    setQueue((prev) =>
      prev
        ? { ...prev, items: prev.items.filter((i) => i.id !== item.id) }
        : prev,
    );
    try {
      await apiFetch(`/tasks/${item.entityId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "DONE" }),
      });
      success(t("today.taskCompleted"));
      await load(true);
    } catch (err) {
      setQueue(snapshot);
      toastError(
        err instanceof Error ? err.message : t("today.actionFailed"),
      );
    } finally {
      setBusyId(null);
    }
  };

  const runPrimaryAction = (item: TodayItem) => {
    switch (item.primaryAction) {
      case "COMPLETE_TASK":
        void completeTask(item);
        return;
      case "LOG_OUTCOME":
      case "CONFIRM_VISIT":
      case "CALL_LEAD":
        if (item.contact) {
          setNextActionTarget({
            entityType: item.contact.entityType,
            entityId: item.contact.id,
            contactName: item.contact.name,
          });
        }
        return;
      default:
        return;
    }
  };

  if (isForbidden) {
    return (
      <AccessRestricted
        title={t("today.accessTitle")}
        description={t("today.accessMessage")}
        requiredPermission="leads.manage"
      />
    );
  }

  return (
    <section aria-labelledby="today-queue-title" className="space-y-3">
      <NextActionModal
        target={nextActionTarget}
        onClose={() => setNextActionTarget(null)}
        onSaved={() => void load(true)}
      />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="flex size-6 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <ListChecks className="size-3.5" aria-hidden />
            </span>
            <h2
              id="today-queue-title"
              className="text-sm font-semibold tracking-tight text-foreground"
            >
              {t("today.title")}
            </h2>
            {queue && totalOutstanding > 0 && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary tabular-nums">
                {totalOutstanding}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs font-medium text-muted-foreground">
            {queue?.scopedToTeam
              ? t("today.subtitleTeam")
              : t("today.subtitleMine")}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void load(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold text-muted-foreground transition-colors duration-150 hover:border-primary/40 hover:text-primary disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
        >
          <RefreshCw
            className={cn("size-3.5", refreshing && "animate-spin")}
            aria-hidden
          />
          {t("today.refresh")}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/20 bg-destructive/10 p-3.5 text-xs font-semibold text-destructive"
        >
          <span>{error}</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void load(true)}
            className="h-7 text-xs"
          >
            {t("common.retry")}
          </Button>
        </div>
      )}

      {loading ? (
        <TodaySkeleton />
      ) : !queue || queue.items.length === 0 ? (
        <EmptyState
          title={t("today.emptyTitle")}
          description={t("today.emptyDescription")}
          icon={CheckCircle2}
        />
      ) : (
        <ol className="overflow-hidden rounded-xl border border-border bg-card shadow-2xs divide-y divide-border">
          {queue.items.map((item) => (
            <TodayRow
              key={item.id}
              item={item}
              busy={busyId === item.id}
              onAction={() => runPrimaryAction(item)}
            />
          ))}
        </ol>
      )}
    </section>
  );
}

function TodayRow({
  item,
  busy,
  onAction,
}: {
  item: TodayItem;
  busy: boolean;
  onAction: () => void;
}) {
  const { t } = useTranslation();
  const Icon = KIND_ICON[item.kind];

  const urgencyTone =
    item.urgency === "OVERDUE"
      ? "bg-destructive/10 text-destructive"
      : item.urgency === "DUE_SOON"
        ? "bg-warning/10 text-warning-strong"
        : item.urgency === "WAITING"
          ? "bg-info/10 text-info-strong"
          : "bg-muted text-muted-foreground";

  const timing =
    item.overdueByMinutes !== null
      ? `${t("today.overdueBy")} ${formatDuration(item.overdueByMinutes, t)}`
      : item.waitingMinutes !== null
        ? `${t("workspace.waiting")} ${formatDuration(item.waitingMinutes, t)}`
        : item.dueAt
          ? new Date(item.dueAt).toLocaleTimeString(undefined, {
              hour: "numeric",
              minute: "2-digit",
            })
          : null;

  return (
    <li className="flex flex-col gap-2.5 p-3 transition-colors duration-150 hover:bg-muted sm:flex-row sm:items-center sm:gap-3 sm:p-3.5">
      <span
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-lg",
          urgencyTone,
        )}
        aria-hidden
      >
        <Icon className="size-4" />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <Link
            href={hrefFor(item)}
            className="truncate text-xs font-bold text-foreground hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 rounded"
          >
            {item.title}
          </Link>
          <span className="rounded-full bg-muted px-1.5 py-0.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">
            {t(KIND_LABEL_KEY[item.kind])}
          </span>
        </div>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-muted-foreground">
          {item.subtitle && <span className="truncate">{item.subtitle}</span>}
          {item.contact && item.subtitle !== item.contact.name && (
            <span className="truncate">{item.contact.name}</span>
          )}
          {timing && (
            <span
              className={cn(
                "inline-flex items-center gap-1 font-semibold",
                item.urgency === "OVERDUE" && "text-destructive",
                item.urgency === "DUE_SOON" && "text-warning-strong",
              )}
            >
              {item.urgency === "OVERDUE" ? (
                <AlertTriangle className="size-3 shrink-0" aria-hidden />
              ) : (
                <Clock className="size-3 shrink-0" aria-hidden />
              )}
              {timing}
            </span>
          )}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {item.contact?.phone && (
          <a
            href={`tel:${item.contact.phone}`}
            aria-label={`${t("today.actionCallLead")} ${item.contact.name}`}
            className="inline-flex size-8 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors duration-150 hover:border-success/40 hover:text-success-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
          >
            <Phone className="size-3.5" aria-hidden />
          </a>
        )}
        <Button
          size="sm"
          variant={item.urgency === "OVERDUE" ? "default" : "outline"}
          onClick={onAction}
          disabled={busy}
          className="h-8 w-full text-xs font-semibold sm:w-auto"
        >
          {busy ? (
            <RefreshCw className="size-3.5 animate-spin" aria-hidden />
          ) : (
            <CalendarCheck className="size-3.5 shrink-0" aria-hidden />
          )}
          <span className="ml-1.5">{t(ACTION_LABEL_KEY[item.primaryAction])}</span>
        </Button>
      </div>
    </li>
  );
}

function TodaySkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="overflow-hidden rounded-xl border border-border bg-card shadow-2xs divide-y divide-border"
    >
      <span className="sr-only">Loading</span>
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 p-3.5">
          <div className="size-8 shrink-0 animate-pulse rounded-lg bg-border" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-3 w-2/5 animate-pulse rounded bg-border" />
            <div className="h-2.5 w-1/4 animate-pulse rounded bg-muted" />
          </div>
          <div className="h-8 w-24 shrink-0 animate-pulse rounded-lg bg-muted" />
        </div>
      ))}
    </div>
  );
}
