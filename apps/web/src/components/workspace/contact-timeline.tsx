"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CalendarDays,
  FileText,
  GitBranch,
  History,
  Loader2,
  MapPin,
  MessageSquare,
  Phone,
  StickyNote,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { apiFetch, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/language-context";
import type {
  ContactTimeline as TimelineData,
  TimelineEvent,
  TimelineEventKind,
} from "@betflow/shared";

const KIND_ICON: Record<TimelineEventKind, typeof Phone> = {
  CALL: Phone,
  SMS: MessageSquare,
  MEETING: CalendarDays,
  SITE_VISIT: MapPin,
  NOTE: StickyNote,
  DOCUMENT: FileText,
  STAGE_CHANGE: GitBranch,
};

const KIND_LABEL_KEY: Record<TimelineEventKind, string> = {
  CALL: "timeline.kindCall",
  SMS: "timeline.kindSms",
  MEETING: "timeline.kindMeeting",
  SITE_VISIT: "timeline.kindSiteVisit",
  NOTE: "timeline.kindNote",
  DOCUMENT: "timeline.kindDocument",
  STAGE_CHANGE: "timeline.kindStageChange",
};

/** Tint the node by event family so the feed scans quickly. */
const KIND_TONE: Record<TimelineEventKind, string> = {
  CALL: "bg-success/10 text-success-strong",
  SMS: "bg-info/10 text-info-strong",
  MEETING: "bg-primary/10 text-primary",
  SITE_VISIT: "bg-warning/10 text-warning-strong",
  NOTE: "bg-muted text-muted-foreground",
  DOCUMENT: "bg-muted text-muted-foreground",
  STAGE_CHANGE: "bg-primary/10 text-primary",
};

type Props = {
  entityType: "Lead" | "Customer";
  entityId: string;
  /** Bump to force a reload, e.g. after logging an outcome. */
  refreshKey?: number;
  className?: string;
};

function formatWhen(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * The single timeline for a contact: calls, SMS, meetings, visits, notes,
 * documents and stage changes, newest first, with history carried across a
 * lead-to-customer conversion.
 */
export function ContactTimeline({
  entityType,
  entityId,
  refreshKey = 0,
  className,
}: Props) {
  const { t } = useTranslation();

  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [convertedFrom, setConvertedFrom] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isForbidden, setIsForbidden] = useState(false);

  const fetchPage = useCallback(
    async (before?: string) => {
      const params = new URLSearchParams({ limit: "25" });
      if (before) params.set("before", before);
      return apiFetch<TimelineData>(
        `/workspace/timeline/${entityType}/${entityId}?${params.toString()}`,
      );
    },
    [entityType, entityId],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setIsForbidden(false);
    try {
      const data = await fetchPage();
      setEvents(data.events);
      setCursor(data.nextCursor);
      setConvertedFrom(data.convertedFromLeadId);
    } catch (err) {
      if (err instanceof ApiError && err.isForbidden) setIsForbidden(true);
      setError(err instanceof Error ? err.message : t("timeline.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [fetchPage, t]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const loadMore = async () => {
    if (!cursor) return;
    setLoadingMore(true);
    try {
      const data = await fetchPage(cursor);
      setEvents((prev) => [...prev, ...data.events]);
      setCursor(data.nextCursor);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("timeline.loadFailed"));
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <section className={cn("space-y-3", className)}>
      <div className="flex items-center gap-2">
        <span className="flex size-6 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <History className="size-3.5" aria-hidden />
        </span>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {t("timeline.title")}
        </h3>
        {convertedFrom && (
          <span className="rounded-full bg-info/10 px-2 py-0.5 text-xs font-bold text-info-strong">
            {t("timeline.includesLeadHistory")}
          </span>
        )}
      </div>

      {isForbidden ? (
        <p className="rounded-lg border border-warning/20 bg-warning/10 p-3 text-xs font-semibold text-warning-strong">
          {t("timeline.forbidden")}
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
        <TimelineSkeleton />
      ) : events.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border bg-muted p-6 text-center text-xs text-muted-foreground">
          {t("timeline.empty")}
        </p>
      ) : (
        <>
          <ol className="space-y-0">
            {events.map((event, index) => {
              const Icon = KIND_ICON[event.kind];
              const last = index === events.length - 1;
              return (
                <li key={event.id} className="relative flex gap-3 pb-4 last:pb-0">
                  {!last && (
                    <span
                      className="absolute left-[13px] top-7 h-[calc(100%-1rem)] w-px bg-border"
                      aria-hidden
                    />
                  )}
                  <span
                    className={cn(
                      "relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full ring-2 ring-white",
                      KIND_TONE[event.kind],
                    )}
                    aria-hidden
                  >
                    <Icon className="size-3.5" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <p className="min-w-0 text-xs font-bold text-foreground">
                        {event.title}
                      </p>
                      <span className="rounded-full bg-muted px-1.5 py-0.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                        {t(KIND_LABEL_KEY[event.kind])}
                      </span>
                      {event.channel && event.channel !== "CALL" && (
                        <span className="text-xs font-semibold text-muted-foreground">
                          {event.channel}
                        </span>
                      )}
                      {event.fromLeadHistory && (
                        <span className="rounded-full bg-info/10 px-1.5 py-0.5 text-xs font-semibold text-info-strong">
                          {t("timeline.fromLead")}
                        </span>
                      )}
                    </div>

                    {event.body && (
                      <p className="mt-1 whitespace-pre-wrap break-words text-xs text-muted-foreground">
                        {event.body}
                      </p>
                    )}

                    <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                      <time dateTime={event.occurredAt}>
                        {formatWhen(event.occurredAt)}
                      </time>
                      {event.status && (
                        <span className="font-semibold">{event.status}</span>
                      )}
                      {event.actor && <span>{event.actor}</span>}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>

          {cursor && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadMore()}
              disabled={loadingMore}
              className="h-8 w-full gap-1.5 text-xs font-semibold"
            >
              {loadingMore && (
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
              )}
              {t("timeline.loadMore")}
            </Button>
          )}
        </>
      )}
    </section>
  );
}

function TimelineSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-4">
      <span className="sr-only">Loading</span>
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="flex gap-3">
          <div className="size-7 shrink-0 animate-pulse rounded-full bg-border" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-3 w-1/3 animate-pulse rounded bg-border" />
            <div className="h-2.5 w-2/3 animate-pulse rounded bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}
