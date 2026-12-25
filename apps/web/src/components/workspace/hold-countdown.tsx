"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Timer } from "lucide-react";

import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/language-context";

/** Inside this many hours the hold is treated as urgent. */
const URGENT_HOURS = 48;
const CRITICAL_HOURS = 12;

type Props = {
  /** ISO expiry timestamp from Reservation.expiryDate. */
  expiryDate: string | null | undefined;
  className?: string;
};

function remainingParts(msLeft: number) {
  const totalMinutes = Math.max(0, Math.floor(msLeft / 60_000));
  return {
    days: Math.floor(totalMinutes / 1440),
    hours: Math.floor((totalMinutes % 1440) / 60),
    minutes: totalMinutes % 60,
    totalHours: totalMinutes / 60,
  };
}

/**
 * Live countdown to a hold's expiry.
 *
 * `now` is held in state and started in an effect rather than read during
 * render, so the first paint matches the server's markup and the clock only
 * starts once mounted.
 */
export function HoldCountdown({ expiryDate, className }: Props) {
  const { t } = useTranslation();
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    if (!expiryDate) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, [expiryDate]);

  if (!expiryDate) return null;

  const expiry = new Date(expiryDate).getTime();
  if (Number.isNaN(expiry)) return null;

  // Before the clock starts, render the shell without a figure so SSR and the
  // client agree.
  if (now === null) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-500",
          className,
        )}
      >
        <Timer className="size-3 shrink-0" aria-hidden />
        {t("holds.countdownLabel")}
      </span>
    );
  }

  const msLeft = expiry - now;
  const expired = msLeft <= 0;
  const { days, hours, minutes, totalHours } = remainingParts(msLeft);

  const tone = expired
    ? "border-destructive/30 bg-destructive/10 text-destructive"
    : totalHours <= CRITICAL_HOURS
      ? "border-destructive/30 bg-destructive/10 text-destructive"
      : totalHours <= URGENT_HOURS
        ? "border-warning/30 bg-warning/10 text-warning-strong"
        : "border-success/30 bg-success/10 text-success-strong";

  const text = expired
    ? t("holds.expired")
    : days > 0
      ? `${days}${t("workspace.dayShort")} ${hours}${t("workspace.hourShort")}`
      : hours > 0
        ? `${hours}${t("workspace.hourShort")} ${minutes}${t("workspace.minuteShort")}`
        : `${minutes}${t("workspace.minuteShort")}`;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums",
        tone,
        className,
      )}
      title={new Date(expiryDate).toLocaleString()}
      aria-live="polite"
    >
      {expired || totalHours <= CRITICAL_HOURS ? (
        <AlertTriangle className="size-3 shrink-0" aria-hidden />
      ) : (
        <Timer className="size-3 shrink-0" aria-hidden />
      )}
      <span>{expired ? text : `${t("holds.expiresIn")} ${text}`}</span>
    </span>
  );
}
