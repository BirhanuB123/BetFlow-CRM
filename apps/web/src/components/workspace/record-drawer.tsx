"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Mail, Phone, X } from "lucide-react";

import { ContactTimeline } from "@/components/workspace/contact-timeline";
import { MatchingUnits } from "@/components/workspace/matching-units";
import { NextActionCell } from "@/components/workspace/next-action-cell";
import {
  NextActionModal,
  type NextActionTarget,
} from "@/components/workspace/next-action-modal";
import { QuickActions } from "@/components/workspace/quick-actions";
import { ResponseTimeBadge } from "@/components/workspace/response-time-badge";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/language-context";
import type { NextAction, ResponseTime } from "@betflow/shared";

export type DrawerRecord = {
  entityType: "Lead" | "Customer";
  entityId: string;
  name: string;
  subtitle?: string | null;
  phone?: string | null;
  email?: string | null;
  status?: string | null;
  responseTime?: ResponseTime | null;
  nextAction?: NextAction | null;
  /** Full record page, for "open full record". */
  href?: string;
};

type Props = {
  record: DrawerRecord | null;
  onClose: () => void;
  /** Called after an outcome is logged, so the list can refresh counts. */
  onChanged?: () => void;
};

/**
 * Side panel for a contact, opened from a list row.
 *
 * The list keeps its own state while this is open — scroll position, filters
 * and page are untouched, because nothing navigates. Closing returns the agent
 * exactly where they were.
 */
export function RecordDrawer({ record, onClose, onChanged }: Props) {
  const { t } = useTranslation();
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const [nextActionTarget, setNextActionTarget] =
    useState<NextActionTarget | null>(null);
  const [timelineKey, setTimelineKey] = useState(0);

  // Escape closes, Tab is trapped, and focus lands on a predictable control.
  useEffect(() => {
    if (!record) return;
    closeRef.current?.focus();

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
  }, [record, onClose]);

  if (!record) return null;

  const openOutcomePrompt = () =>
    setNextActionTarget({
      entityType: record.entityType,
      entityId: record.entityId,
      contactName: record.name,
    });

  return (
    <>
      <NextActionModal
        target={nextActionTarget}
        onClose={() => setNextActionTarget(null)}
        onSaved={() => {
          setTimelineKey((k) => k + 1);
          onChanged?.();
        }}
      />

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
            "absolute inset-x-0 bottom-0 flex max-h-[88vh] flex-col rounded-t-2xl border-border bg-card shadow-2xl",
            "sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-full sm:max-w-md sm:rounded-none sm:border-l",
          )}
        >
          <header className="flex items-start justify-between gap-3 border-b border-border p-4">
            <div className="min-w-0">
              <h2
                id={titleId}
                className="truncate text-sm font-semibold text-foreground"
              >
                {record.name}
              </h2>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs font-medium text-muted-foreground">
                <span className="rounded-full bg-muted px-1.5 py-0.5 text-xs font-bold uppercase tracking-wide">
                  {record.entityType === "Lead"
                    ? t("palette.kindLead")
                    : t("palette.kindCustomer")}
                </span>
                {record.subtitle && (
                  <span className="truncate">{record.subtitle}</span>
                )}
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

          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="space-y-4 border-b border-border p-4">
              {(record.phone || record.email) && (
                <dl className="space-y-1.5 text-xs">
                  {record.phone && (
                    <div className="flex items-center gap-2">
                      <dt className="sr-only">{t("customers.phone")}</dt>
                      <Phone className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                      <dd className="truncate font-mono text-foreground">
                        {record.phone}
                      </dd>
                    </div>
                  )}
                  {record.email && (
                    <div className="flex items-center gap-2">
                      <dt className="sr-only">{t("customers.email")}</dt>
                      <Mail className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                      <dd className="truncate text-foreground">{record.email}</dd>
                    </div>
                  )}
                </dl>
              )}

              <div className="flex flex-wrap items-center gap-1.5">
                <ResponseTimeBadge responseTime={record.responseTime} />
                <NextActionCell
                  nextAction={record.nextAction}
                  onSchedule={openOutcomePrompt}
                />
              </div>

              <QuickActions
                phone={record.phone}
                onLogOutcome={openOutcomePrompt}
              />

              <p className="text-xs leading-relaxed text-muted-foreground">
                {t("quickActions.logOutcomeHint")}
              </p>

              {record.href && (
                <Link
                  href={record.href}
                  className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 rounded"
                >
                  {t("drawer.openFullRecord")}
                  <ArrowUpRight className="size-3.5" aria-hidden />
                </Link>
              )}
            </div>

            {/* Inventory that fits what this buyer asked for on their visit. */}
            <div className="border-b border-border p-4">
              <MatchingUnits
                entityType={record.entityType}
                entityId={record.entityId}
              />
            </div>

            <div className="p-4">
              <ContactTimeline
                entityType={record.entityType}
                entityId={record.entityId}
                refreshKey={timelineKey}
              />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
