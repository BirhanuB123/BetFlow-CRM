"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  ListChecks,
  Plus,
  Search,
  UserRoundCheck,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/language-context";

type Props = {
  onOpenSearch: () => void;
  onOpenCreate: () => void;
};

/**
 * Phone navigation: Today, Pipeline, Add, Inventory, Search.
 *
 * Hidden from md up, where the sidebar already covers navigation. Sits above
 * the safe-area inset so it clears the home indicator on iOS, and the page
 * reserves matching bottom padding so nothing is trapped underneath it.
 */
export function BottomNav({ onOpenSearch, onOpenCreate }: Props) {
  const { t } = useTranslation();
  const pathname = usePathname();

  const isActive = (href: string) =>
    href === "/dashboard"
      ? pathname === "/" || pathname.startsWith("/dashboard")
      : pathname.startsWith(href);

  return (
    <nav
      aria-label={t("bottomNav.label")}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="flex items-stretch justify-around">
        <li className="flex-1">
          <NavLink
            href="/dashboard"
            icon={ListChecks}
            label={t("bottomNav.today")}
            active={isActive("/dashboard")}
          />
        </li>
        <li className="flex-1">
          <NavLink
            href="/pipeline"
            icon={UserRoundCheck}
            label={t("bottomNav.pipeline")}
            active={isActive("/pipeline")}
          />
        </li>

        {/* Add sits centre as the primary action on a phone. */}
        <li className="flex-1">
          <button
            type="button"
            onClick={onOpenCreate}
            aria-label={t("bottomNav.add")}
            className="flex w-full flex-col items-center justify-center gap-0.5 px-1 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset"
          >
            <span className="flex size-9 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Plus className="size-5" aria-hidden />
            </span>
            <span className="text-xs font-semibold text-muted-foreground">
              {t("bottomNav.add")}
            </span>
          </button>
        </li>

        <li className="flex-1">
          <NavLink
            href="/projects"
            icon={Building2}
            label={t("bottomNav.inventory")}
            active={isActive("/projects") || isActive("/units")}
          />
        </li>
        <li className="flex-1">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label={t("bottomNav.search")}
            className="flex w-full flex-col items-center justify-center gap-1 px-1 py-2.5 text-muted-foreground transition-colors duration-150 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset"
          >
            <Search className="size-5" aria-hidden />
            <span className="text-xs font-semibold">
              {t("bottomNav.search")}
            </span>
          </button>
        </li>
      </ul>
    </nav>
  );
}

function NavLink({
  href,
  icon: Icon,
  label,
  active,
}: {
  href: string;
  icon: typeof Search;
  label: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex w-full flex-col items-center justify-center gap-1 px-1 py-2.5 transition-colors duration-150",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset",
        active ? "text-primary" : "text-muted-foreground hover:text-primary",
      )}
    >
      <Icon className="size-5" aria-hidden />
      <span className="text-xs font-semibold">{label}</span>
      {active && (
        <span
          className="absolute bottom-0 h-0.5 w-8 rounded-full bg-primary"
          aria-hidden
        />
      )}
    </Link>
  );
}
