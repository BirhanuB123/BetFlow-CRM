"use client";

import { AlertTriangle, Loader2, RotateCcw, Save, WifiOff } from "lucide-react";

import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/language-context";
import type { SubmitState } from "@/hooks/use-offline-form-draft";

interface OfflineDraftBannerProps {
  isOffline?: boolean;
  hasDraft?: boolean;
  onRestoreDraft?: () => void;
  onClearDraft?: () => void;
  /** Submission lifecycle, when the form submits through the draft queue. */
  submitState?: SubmitState;
  submitError?: string | null;
  attempts?: number;
  onRetry?: () => void;
  onDiscardQueued?: () => void;
}

/**
 * Shows what happened to an unsent form: held offline, failed and retryable, or
 * simply a draft waiting to be restored.
 */
export function OfflineDraftBanner({
  isOffline = false,
  hasDraft = false,
  onRestoreDraft,
  onClearDraft,
  submitState = "idle",
  submitError,
  attempts = 0,
  onRetry,
  onDiscardQueued,
}: OfflineDraftBannerProps) {
  const { t } = useTranslation();

  const queued = submitState === "queued";
  const failed = submitState === "failed";
  const submitting = submitState === "submitting";

  if (!isOffline && !hasDraft && !queued && !failed && !submitting) {
    return null;
  }

  // A failed send is the most serious state, then a held one, then a draft.
  const tone = failed
    ? "border-destructive/30 bg-destructive/10 text-destructive"
    : "border-warning/30 bg-warning/10 text-warning-strong";

  const { Icon, title, detail } = failed
    ? {
        Icon: AlertTriangle,
        title: t("offline.failedTitle"),
        detail: submitError ?? t("offline.failedDetail"),
      }
    : queued
      ? {
          Icon: WifiOff,
          title: t("offline.queuedTitle"),
          detail: t("offline.queuedDetail"),
        }
      : submitting
        ? {
            Icon: Loader2,
            title: t("offline.sendingTitle"),
            detail: t("offline.sendingDetail"),
          }
        : isOffline
          ? {
              Icon: WifiOff,
              title: t("offline.offlineTitle"),
              detail: t("offline.offlineDetail"),
            }
          : {
              Icon: Save,
              title: t("offline.draftTitle"),
              detail: t("offline.draftDetail"),
            };

  return (
    <div
      role={failed ? "alert" : "status"}
      aria-live="polite"
      className={cn(
        "mb-4 overflow-hidden rounded-xl border p-3.5 text-xs shadow-xs",
        tone,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2">
          <Icon
            className={cn(
              "mt-px size-4 shrink-0",
              submitting && "animate-spin",
              queued && "animate-pulse",
            )}
            aria-hidden
          />
          <div className="min-w-0">
            <p className="font-bold">{title}</p>
            <p className="opacity-80">{detail}</p>
            {attempts > 1 && (
              <p className="mt-0.5 text-[11px] opacity-70">
                {t("offline.attempts")}: {attempts}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {(failed || queued) && onRetry && (
            <button
              type="button"
              onClick={onRetry}
              disabled={submitting}
              className="inline-flex items-center gap-1 rounded-lg border border-current/30 bg-white/70 px-2.5 py-1 text-[11px] font-semibold transition-colors hover:bg-white disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
            >
              <RotateCcw className="size-3" aria-hidden />
              {t("common.retry")}
            </button>
          )}

          {(failed || queued) && onDiscardQueued && (
            <button
              type="button"
              onClick={onDiscardQueued}
              className="text-[11px] font-medium underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 rounded"
            >
              {t("offline.discardQueued")}
            </button>
          )}

          {hasDraft && !failed && !queued && onRestoreDraft && (
            <button
              type="button"
              onClick={onRestoreDraft}
              className="inline-flex items-center gap-1 rounded-lg border border-current/30 bg-white/70 px-2.5 py-1 text-[11px] font-semibold transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
            >
              <RotateCcw className="size-3" aria-hidden />
              {t("offline.restore")}
            </button>
          )}

          {hasDraft && !failed && !queued && onClearDraft && (
            <button
              type="button"
              onClick={onClearDraft}
              className="rounded text-[11px] font-medium underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
            >
              {t("offline.discard")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
