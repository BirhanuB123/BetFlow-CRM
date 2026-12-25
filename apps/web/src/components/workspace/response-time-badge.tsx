"use client";

import { Clock, Timer } from "lucide-react";

import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/language-context";
import type { ResponseTime } from "@betflow/shared";

/** Hours past which an uncontacted lead is treated as neglected. */
const WARN_AFTER_MINUTES = 60;
const CRITICAL_AFTER_MINUTES = 24 * 60;

/**
 * Renders a coarse duration: minutes under an hour, hours under a day, then
 * days. Agents scan this column, so precision past the leading unit is noise.
 */
export function formatDuration(
  minutes: number,
  t: (key: string) => string,
): string {
  if (minutes < 1) return t("workspace.justNow");
  if (minutes < 60) return `${minutes}${t("workspace.minuteShort")}`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}${t("workspace.hourShort")}`;

  const days = Math.floor(hours / 24);
  return `${days}${t("workspace.dayShort")}`;
}

type Props = {
  responseTime: ResponseTime | null | undefined;
  className?: string;
};

/**
 * How long a lead waited for its first contact — or how long it has been
 * waiting so far. This is the response-time metric from the agent brief.
 */
export function ResponseTimeBadge({ responseTime, className }: Props) {
  const { t } = useTranslation();

  if (!responseTime) {
    return <span className="text-slate-400">—</span>;
  }

  if (responseTime.uncontacted) {
    const waited = responseTime.waitingMinutes ?? 0;
    const tone =
      waited >= CRITICAL_AFTER_MINUTES
        ? "bg-destructive/10 text-destructive border-destructive/20"
        : waited >= WARN_AFTER_MINUTES
          ? "bg-warning/10 text-warning-strong border-warning/20"
          : "bg-slate-100 text-slate-600 border-slate-200";

    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold",
          tone,
          className,
        )}
        title={t("workspace.waitingForFirstContact")}
      >
        <Timer className="size-3 shrink-0" aria-hidden />
        <span>{t("workspace.waiting")}</span>
        <span className="font-bold">{formatDuration(waited, t)}</span>
      </span>
    );
  }

  const responded = responseTime.responseMinutes ?? 0;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-success/20 bg-success/10 px-2 py-0.5 text-[11px] font-semibold text-success-strong",
        className,
      )}
      title={t("workspace.timeToFirstContact")}
    >
      <Clock className="size-3 shrink-0" aria-hidden />
      <span>{formatDuration(responded, t)}</span>
    </span>
  );
}
