"use client";

import { useEffect, useId, useRef } from "react";
import Link from "next/link";
import {
  CalendarDays,
  CircleDollarSign,
  ClipboardList,
  UserRoundCheck,
  UsersRound,
  X,
} from "lucide-react";

import { useTranslation } from "@/lib/i18n/language-context";

const CREATE_ITEMS = [
  {
    href: "/pipeline?tab=leads",
    icon: UserRoundCheck,
    labelKey: "create.lead",
  },
  {
    href: "/pipeline?tab=customers",
    icon: UsersRound,
    labelKey: "create.customer",
  },
  {
    href: "/pipeline?tab=deals",
    icon: CircleDollarSign,
    labelKey: "create.deal",
  },
  { href: "/tasks", icon: ClipboardList, labelKey: "create.task" },
  { href: "/meetings", icon: CalendarDays, labelKey: "create.meeting" },
];

type Props = {
  open: boolean;
  onClose: () => void;
};

/**
 * Bottom sheet behind the phone nav's Add button. The desktop header already
 * has a Quick Create dropdown; this gives the same destinations a thumb-reachable
 * surface.
 */
export function CreateSheet({ open, onClose }: Props) {
  const { t } = useTranslation();
  const titleId = useId();
  const sheetRef = useRef<HTMLDivElement>(null);
  const firstRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (!open) return;
    firstRef.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !sheetRef.current) return;
      const focusable = sheetRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled])',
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
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end bg-slate-900/40 backdrop-blur-xs md:hidden"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full rounded-t-2xl border-t border-slate-200 bg-white p-4 shadow-2xl"
        style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 id={titleId} className="text-sm font-extrabold text-slate-900">
            {t("create.title")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <ul className="grid grid-cols-2 gap-2">
          {CREATE_ITEMS.map((item, index) => {
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  ref={index === 0 ? firstRef : undefined}
                  href={item.href}
                  onClick={onClose}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 p-3 text-xs font-semibold text-slate-700 transition-colors hover:border-primary/40 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0 truncate">{t(item.labelKey)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
