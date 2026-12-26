"use client";

import React from "react";

import { useTranslation } from "@/lib/i18n/language-context";

export interface StatusPillProps {
  status: string;
  size?: "sm" | "md" | "lg";
  /**
   * @deprecated The design system has no pulsing indicators. A static dot is
   * always drawn; this prop is kept so existing call sites keep compiling.
   */
  showPulse?: boolean;
}

type Tone = "neutral" | "success" | "warning" | "info" | "danger" | "brand";

const TONE_CLASS: Record<Tone, { box: string; dot: string }> = {
  neutral: { box: "border-border bg-muted text-muted-foreground", dot: "bg-muted-foreground" },
  success: { box: "border-success/20 bg-success/10 text-success-strong", dot: "bg-success" },
  warning: { box: "border-warning/20 bg-warning/10 text-warning-strong", dot: "bg-warning" },
  info: { box: "border-info/20 bg-info/10 text-info-strong", dot: "bg-info" },
  danger: { box: "border-danger/20 bg-danger/10 text-danger", dot: "bg-danger" },
  brand: { box: "border-brand-100 bg-brand-50 text-primary", dot: "bg-primary" },
};

const TONE_BY_STATUS: Record<string, Tone> = {
  AVAILABLE: "success",
  ACTIVE: "success",
  VERIFIED: "success",
  SIGNED: "success",
  COMPLETED: "success",
  APPROVED: "success",
  PAID: "success",
  WON: "success",

  RESERVED: "warning",
  PENDING: "warning",
  PENDING_REVIEW: "warning",
  PENDING_SIGNATURE: "warning",
  SCHEDULED: "warning",
  QUALIFIED: "warning",
  PROPOSAL: "warning",
  WARM_LEADS: "warning",

  SOLD: "info",
  CONVERTED_TO_CONTRACT: "info",
  TITLE_DEED: "info",
  HANDOVER_KEYS: "info",

  CANCELLED: "danger",
  EXPIRED: "danger",
  REJECTED: "danger",
  LOST: "danger",
  OVERDUE: "danger",
  FAILED: "danger",

  NEW: "brand",
  COLD_LEADS: "brand",
  SITE_VISITORS: "brand",
  OTHER: "brand",
};

/** "PENDING_SIGNATURE" -> "Pending signature" */
function toSentenceCase(value: string) {
  const words = value.replace(/_/g, " ").toLowerCase().trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * Status is never carried by colour alone: every pill shows a text label, and
 * the dot is a static reinforcement rather than an animated one.
 */
export function StatusPill({ status, size = "md" }: StatusPillProps) {
  const { t } = useTranslation();
  const norm = status?.trim().toUpperCase().replace(/[\s-]+/g, "_") || "UNKNOWN";
  const tone = TONE_BY_STATUS[norm] ?? "neutral";
  const { box, dot } = TONE_CLASS[tone];

  // t() returns the key path unchanged when it misses, so an unmapped status
  // falls back to a readable sentence-cased version of the enum rather than
  // rendering "statuses.SOMETHING_NEW" on screen.
  const key = `statuses.${norm}`;
  const translated = t(key);
  const label = translated === key ? toSentenceCase(norm) : translated;

  // Nothing drops below 12px, so sm and md share a size and differ in padding.
  const padding =
    size === "lg" ? "px-3 py-1 text-sm" : size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-0.5 text-xs";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap ${box} ${padding}`}
    >
      <span className={`size-1.5 shrink-0 rounded-full ${dot}`} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
