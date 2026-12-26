"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Loader2 } from "lucide-react";

import { useDebounce } from "@/hooks/use-debounce";
import { apiFetch } from "@/lib/api";
import { useTranslation } from "@/lib/i18n/language-context";
import {
  looksLikePhone,
  type DuplicateCheckResponse,
  type DuplicateMatch,
} from "@betflow/shared";

type Props = {
  /** The phone currently typed into the form. */
  phone: string;
  /** Ignore a match on this record, e.g. when editing it. */
  excludeEntityId?: string;
  className?: string;
};

/**
 * Warns while an agent is still typing that this number already exists.
 *
 * Creating the lead is hard-blocked server side anyway, but finding out at the
 * phone field — rather than after filling the whole form — is the difference
 * between a two-second correction and re-entering everything.
 */
export function DuplicateWarning({
  phone,
  excludeEntityId,
  className,
}: Props) {
  const { t } = useTranslation();
  const debounced = useDebounce(phone, 400);
  const [matches, setMatches] = useState<DuplicateMatch[]>([]);
  const [checking, setChecking] = useState(false);
  const requestSeq = useRef(0);

  useEffect(() => {
    const value = debounced.trim();

    // Only worth a round trip once it looks like a real number.
    if (!looksLikePhone(value) || value.replace(/\D/g, "").length < 6) {
      setMatches([]);
      setChecking(false);
      return;
    }

    const seq = ++requestSeq.current;
    setChecking(true);

    apiFetch<DuplicateCheckResponse>(
      `/workspace/duplicate-check?phone=${encodeURIComponent(value)}`,
    )
      .then((data) => {
        if (seq !== requestSeq.current) return;
        setMatches(
          data.matches.filter((m) => m.entityId !== excludeEntityId),
        );
      })
      .catch(() => {
        // Advisory only — a failed check must never block the form.
        if (seq === requestSeq.current) setMatches([]);
      })
      .finally(() => {
        if (seq === requestSeq.current) setChecking(false);
      });
  }, [debounced, excludeEntityId]);

  if (checking && matches.length === 0) {
    return (
      <p
        className={className}
        aria-live="polite"
      >
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Loader2 className="size-3 animate-spin" aria-hidden />
          {t("duplicates.checking")}
        </span>
      </p>
    );
  }

  if (matches.length === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-lg border border-warning/30 bg-warning/10 p-2.5 ${className ?? ""}`}
    >
      <p className="flex items-center gap-1.5 text-xs font-bold text-warning-strong">
        <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
        {matches.length === 1
          ? t("duplicates.oneMatch")
          : t("duplicates.manyMatches")}
      </p>
      <ul className="mt-1.5 space-y-1">
        {matches.map((match) => (
          <li key={`${match.kind}:${match.entityId}`} className="text-xs">
            <Link
              href={match.href}
              className="font-semibold text-slate-800 underline underline-offset-2 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 rounded"
            >
              {match.name}
            </Link>
            <span className="text-muted-foreground">
              {" · "}
              {match.kind === "LEAD"
                ? t("palette.kindLead")
                : t("palette.kindCustomer")}
              {match.status ? ` · ${match.status}` : ""}
              {match.ownerName ? ` · ${match.ownerName}` : ""}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
