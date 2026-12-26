"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  cloneElement,
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ElementType,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import {
  BarChart3,
  Building,
  Building2,
  CalendarDays,
  ChevronDown,
  CircleDollarSign,
  ClipboardList,
  FileText,
  Grip,
  Home,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  MoreHorizontal,
  Phone,
  Plus,
  RotateCw,
  Route,
  ScrollText,
  Search,
  Settings,
  ShoppingBag,
  SquareStack,
  UserCircle,
  UserRound,
  UserRoundCheck,
  UsersRound,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { PaginatedResponse } from "@betflow/shared";

import { Button, buttonVariants } from "@/components/ui/button";
import { CommandPalette } from "@/components/workspace/command-palette";
import { BottomNav } from "@/components/layout/bottom-nav";
import { CreateSheet } from "@/components/layout/create-sheet";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/language-context";
import { LanguageSwitcher } from "@/components/ui/language-switcher";
import { useBranding } from "@/lib/branding-context";
import { usePermissions } from "@/hooks/use-permissions";

const SIDEBAR_MIN = 200;
const SIDEBAR_MAX = 460;

type StoredSession = {
  accessToken: string;
  tenant?: unknown;
  user?: unknown;
};

function useStoredSession(): StoredSession | null {
  const raw = useSyncExternalStore(
    (onChange) => {
      window.addEventListener("storage", onChange);
      return () => window.removeEventListener("storage", onChange);
    },
    () =>
      typeof window === "undefined"
        ? null
        : (window.localStorage.getItem("betflow-auth") ??
          window.sessionStorage.getItem("betflow-auth")),
    () => null,
  );

  return useMemo(() => {
    if (!raw) return null;
    try {
      return JSON.parse(raw) as StoredSession;
    } catch {
      return null;
    }
  }, [raw]);
}

const primaryNavItems = [
  { label: "Home", href: "/dashboard", icon: Home, aliases: ["Dashboard"] },
  {
    label: "Reports",
    href: "/reports",
    icon: BarChart3,
    aliases: ["Sales report"],
  },
];

const navSections = [
  {
    title: "Sales & Pipeline",
    items: [
      {
        label: "Pipeline",
        href: "/pipeline",
        icon: UserRoundCheck,
        aliases: ["Leads", "Customers", "Deals", "Sales", "Contacts", "Buyers"],
      },
    ],
  },
  {
    title: "Activities & Engagement",
    items: [
      {
        label: "Activities",
        href: "/activities",
        icon: ClipboardList,
        aliases: [
          "Tasks",
          "Meetings",
          "Calls",
          "Visits",
          "Site visits",
          "Activity log",
          "Call logs",
          "Telephony",
        ],
      },
    ],
  },
  {
    title: "Property Inventory",
    items: [
      {
        label: "Projects",
        href: "/projects",
        icon: Building2,
        aliases: ["Units", "Stacking Matrix", "Inventory", "Property units"],
      },
    ],
  },
  {
    title: "Transactions & Finance",
    items: [
      {
        label: "Transactions",
        href: "/transactions",
        icon: CircleDollarSign,
        aliases: [
          "Reservations",
          "Contracts",
          "Payments",
          "Payment Schedules",
          "Milestones",
          "Holds",
        ],
      },
    ],
  },
  {
    title: "Marketing & Automation",
    items: [
      {
        label: "Campaigns",
        href: "/campaigns",
        icon: Megaphone,
        aliases: [
          "Social Outreach",
          "SMS & Drip Automation",
          "SMS",
          "Telegram",
          "Meta",
          "Outreach",
        ],
      },
    ],
  },
  {
    title: "System & Assets",
    items: [
      { label: "Documents", href: "/documents", icon: FileText },
    ],
  },
];

const moduleNavItems = navSections.flatMap((s) => s.items);

const createItems = [
  { label: "New Lead", href: "/pipeline?tab=leads", icon: UserRoundCheck },
  { label: "New Customer", href: "/pipeline?tab=customers", icon: UsersRound },
  { label: "New Deal", href: "/pipeline?tab=deals", icon: CircleDollarSign },
  { label: "New Task", href: "/tasks", icon: ClipboardList },
  { label: "New Meeting", href: "/meetings", icon: CalendarDays },
];

type NavItem = {
  label: string;
  href: string;
  icon: ElementType;
  aliases?: string[];
};

type DashboardShellProps = {
  children: ReactNode;
  title: string;
  description: string;
  active?: string;
};

function isActiveItem(item: NavItem, active: string) {
  return item.label === active || item.aliases?.includes(active);
}

const navKeyMap: Record<string, string> = {
  "Home": "dashboard.home",
  "Dashboard": "nav.dashboard",
  "Reports": "nav.reports",
  "Pipeline": "nav.pipeline",
  "Activities": "nav.activities",
  "Transactions": "nav.transactions",
  "Campaigns": "nav.campaigns",
  "Leads": "nav.leads",
  "Customers": "nav.customers",
  "Deals": "nav.deals",
  "Tasks": "nav.tasks",
  "Meetings": "nav.meetings",
  "Calls": "nav.calls",
  "Visits": "nav.siteVisits",
  "Projects": "nav.projects",
  "Units": "nav.units",
  "Reservations": "nav.reservations",
  "Contracts": "nav.contracts",
  "Payment Schedules": "nav.paymentSchedules",
  "Social Outreach": "nav.campaigns",
  "SMS & Drip Automation": "nav.sms",
  "Documents": "nav.documents",
  "Settings": "nav.settings",
};

// Section titles resolve through the dictionary like every other string. They
// used to hold Amharic literals in this file, picked by string-comparing a
// translated label against its English text — which broke the moment that
// label's wording changed.
const sectionTitleMap: Record<string, string> = {
  "Sales & Pipeline": "navSections.salesPipeline",
  "Activities & Engagement": "navSections.activities",
  "Property Inventory": "navSections.inventory",
  "Transactions & Finance": "navSections.finance",
  "Marketing & Automation": "navSections.marketing",
  "System & Assets": "navSections.system",
};

type SidebarCounts = {
  leadsCount?: number;
  tasksCount?: number;
};

const SidebarCountsContext = createContext<SidebarCounts>({});

function SidebarLink({
  item,
  active,
  onNavigate,
}: {
  item: NavItem;
  active: string;
  onNavigate?: () => void;
}) {
  const { t } = useTranslation();
  const counts = useContext(SidebarCountsContext);
  const Icon = item.icon;
  const isActive = isActiveItem(item, active);
  const displayLabel = navKeyMap[item.label] ? t(navKeyMap[item.label]) : item.label;

  // Counts only, and only where there is a real number behind them. The
  // "Live" badge that used to sit on Social Outreach was a constant, not a
  // status, so it is gone.
  const badge = useMemo(() => {
    if (item.label === "Pipeline" || item.label === "Leads") {
      if (counts.leadsCount !== undefined && counts.leadsCount > 0) {
        return String(counts.leadsCount);
      }
      return null;
    }
    if (item.label === "Activities" || item.label === "Tasks") {
      if (counts.tasksCount !== undefined && counts.tasksCount > 0) {
        return String(counts.tasksCount);
      }
      return null;
    }
    return null;
  }, [item.label, counts]);

  return (
    <div className="group/link relative">
      <Link
        href={item.href}
        onClick={onNavigate}
        title={displayLabel}
        aria-current={isActive ? "page" : undefined}
        className={cn(
          // No scale, no glow: the active row is marked by a solid bar and a
          // lighter ground, which reads at a glance and survives a screenshot.
          "relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-sidebar-foreground transition-colors duration-150",
          "hover:bg-white/10 hover:text-white",
          "group-data-[collapsed=true]/side:lg:justify-center group-data-[collapsed=true]/side:lg:px-0",
          isActive && "bg-white/12 font-semibold text-white",
        )}
      >
        {isActive ? (
          <span className="absolute inset-y-1.5 left-0 w-1 rounded-r-full bg-highlight" />
        ) : null}
        <Icon
          className={cn(
            "size-[18px] shrink-0 text-sidebar-foreground/70",
            isActive && "text-highlight",
          )}
          aria-hidden="true"
        />
        <span className="flex-1 truncate group-data-[collapsed=true]/side:lg:hidden">
          {displayLabel}
        </span>
        {badge ? (
          <span
            data-numeric
            className="hidden items-center justify-center rounded-full bg-white/15 px-2 py-0.5 text-xs leading-tight font-medium text-white group-data-[collapsed=true]/side:lg:hidden sm:inline-flex"
          >
            {badge}
          </span>
        ) : null}
      </Link>

      {/* Floating label for the collapsed rail. A popover may carry a shadow. */}
      <div className="pointer-events-none absolute top-1/2 left-full z-50 ml-2.5 hidden -translate-y-1/2 items-center gap-2 rounded-lg border border-white/15 bg-brand-900 px-3 py-1.5 text-xs font-medium whitespace-nowrap text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover/link:flex group-hover/link:opacity-100 group-data-[collapsed=true]/side:lg:group-hover/link:flex">
        <span>{displayLabel}</span>
        {badge ? (
          <span
            data-numeric
            className="rounded-full bg-white/15 px-1.5 text-xs font-medium"
          >
            {badge}
          </span>
        ) : null}
      </div>
    </div>
  );
}

function SidebarSection({
  section,
  active,
  onNavigate,
}: {
  section: { title: string; items: NavItem[] };
  active: string;
  onNavigate?: () => void;
}) {
  const { t } = useTranslation();
  const hasActiveChild = useMemo(
    () => section.items.some((item) => isActiveItem(item, active)),
    [section.items, active],
  );

  const [open, setOpen] = useState(true);

  useEffect(() => {
    if (hasActiveChild) {
      setOpen(true);
    }
  }, [hasActiveChild]);

  const sectionKey = sectionTitleMap[section.title];
  const sectionTitle = sectionKey ? t(sectionKey) : section.title;

  return (
    <div className="space-y-0.5">
      <div className="group/sec flex items-center justify-between px-2.5 pt-3 pb-1.5 text-xs font-semibold text-sidebar-foreground/60 group-data-[collapsed=true]/side:lg:hidden">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex w-full cursor-pointer items-center justify-between gap-1 text-left transition-colors duration-150 hover:text-white"
        >
          <span className="truncate">{sectionTitle}</span>
          <ChevronDown
            className={cn(
              "size-4 shrink-0 transition-transform duration-150",
              !open && "-rotate-90",
            )}
            aria-hidden="true"
          />
        </button>
      </div>

      <div
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-200 ease-in-out",
          open
            ? "grid-rows-[1fr] opacity-100"
            : "grid-rows-[0fr] opacity-0 group-data-[collapsed=true]/side:lg:grid-rows-[1fr] group-data-[collapsed=true]/side:lg:opacity-100",
        )}
      >
        <div className="overflow-hidden space-y-0.5">
          {section.items.map((item) => (
            <SidebarLink
              key={`${item.href}-${item.label}`}
              item={item}
              active={active}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// Lets menu items close the dropdown without putting a click handler on a
// role-less container (keeps axe happy: no orphaned menu/menuitem roles).
const DropdownCloseContext = createContext<() => void>(() => {});

function Dropdown({
  trigger,
  children,
  align = "end",
  panelClassName,
}: {
  trigger: ReactNode;
  children: ReactNode;
  align?: "start" | "end";
  panelClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Attach the toggle + ARIA to the real trigger button instead of wrapping it
  // in a role="button" div (which nested one interactive control inside another).
  const triggerNode = isValidElement<Record<string, unknown>>(trigger)
    ? cloneElement(trigger, {
        onClick: (event: ReactMouseEvent) => {
          (
            trigger.props.onClick as ((e: ReactMouseEvent) => void) | undefined
          )?.(event);
          setOpen((value) => !value);
        },
        "aria-haspopup": "menu",
        "aria-expanded": open,
      })
    : trigger;

  return (
    <div ref={ref} className="relative">
      {triggerNode}
      {open ? (
        <DropdownCloseContext.Provider value={() => setOpen(false)}>
          <div
            className={cn(
              "absolute top-full z-50 mt-2 min-w-[220px] rounded-lg border border-[#dbe2ee] bg-white p-1.5 shadow-[0_14px_34px_rgba(15,32,60,0.16)]",
              align === "end" ? "right-0" : "left-0",
              panelClassName,
            )}
          >
            {children}
          </div>
        </DropdownCloseContext.Provider>
      ) : null}
    </div>
  );
}

function MenuLink({
  href,
  icon: Icon,
  children,
}: {
  href: string;
  icon: ElementType;
  children: ReactNode;
}) {
  const close = useContext(DropdownCloseContext);
  return (
    <Link
      href={href}
      onClick={close}
      className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-[#243350] hover:bg-[#eef2fb]"
    >
      <Icon className="size-4 text-[#6a789a]" />
      {children}
    </Link>
  );
}

function MenuButton({
  icon: Icon,
  onClick,
  children,
  danger,
}: {
  icon: ElementType;
  onClick: () => void;
  children: ReactNode;
  danger?: boolean;
}) {
  const close = useContext(DropdownCloseContext);
  return (
    <button
      type="button"
      onClick={() => {
        onClick();
        close();
      }}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm hover:bg-[#eef2fb]",
        danger ? "text-[#c02a4a] hover:bg-[#fdeef1]" : "text-[#243350]",
      )}
    >
      <Icon
        className={cn("size-4", danger ? "text-[#c02a4a]" : "text-[#6a789a]")}
      />
      {children}
    </button>
  );
}

function ModuleGridLink({ item }: { item: NavItem }) {
  const close = useContext(DropdownCloseContext);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={close}
      className="flex flex-col items-center gap-1 rounded-md px-1 py-2 text-center text-[11px] text-[#3d4a63] hover:bg-[#eef2fb]"
    >
      <Icon className="size-4 text-[#5a6a88]" />
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

/**
 * Opens the command palette. Shows as a search field from xl up, and as an
 * icon button below that — previously there was no search at all under 1280px.
 */
function SearchRecords({ onOpen }: { onOpen: () => void }) {
  const { t } = useTranslation();
  const isMac =
    typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

  return (
    <>
      <button
        type="button"
        onClick={onOpen}
        aria-label={t("palette.title")}
        aria-keyshortcuts="Control+K Meta+K"
        className="hidden h-9 w-[250px] items-center gap-2 rounded-full border border-slate-200 bg-slate-100/90 px-3.5 text-left text-slate-500 shadow-2xs transition-all hover:border-primary/40 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 xl:flex"
      >
        <Search className="size-3.5 shrink-0 text-slate-400" aria-hidden />
        <span className="flex-1 truncate text-xs font-medium text-slate-400">
          {t("palette.placeholder")}
        </span>
        <kbd className="select-none rounded border border-slate-200 bg-slate-50 px-1.5 font-mono text-[10px] font-semibold text-slate-400">
          {isMac ? "⌘K" : "Ctrl K"}
        </kbd>
      </button>

      <button
        type="button"
        onClick={onOpen}
        aria-label={t("palette.title")}
        className="flex size-8 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 xl:hidden"
      >
        <Search className="size-4" aria-hidden />
      </button>
    </>
  );
}

export function DashboardShell({
  children,
  title,
  description,
  active = "Dashboard",
}: DashboardShellProps) {
  const router = useRouter();
  const { systemName } = useBranding();

  const [navOpen, setNavOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [moduleQuery, setModuleQuery] = useState("");
  const [spinning, setSpinning] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(240);
  const [resizing, setResizing] = useState(false);
  const shellRef = useRef<HTMLDivElement>(null);
  const session = useStoredSession();

  const user = (session?.user ?? {}) as {
    firstName?: string;
    lastName?: string;
    name?: string;
    email?: string;
    avatarUrl?: string;
  };

  const roleText = useMemo(() => {
    if (!session?.accessToken) return null;
    try {
      const base64Url = session.accessToken.split(".")[1];
      if (!base64Url) return null;
      const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
      const rawBinary =
        typeof window !== "undefined"
          ? window.atob(base64)
          : Buffer.from(base64, "base64").toString("binary");
      const jsonPayload = decodeURIComponent(
        rawBinary
          .split("")
          .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
          .join(""),
      );
      const payload = JSON.parse(jsonPayload) as { roles?: string[] };
      return payload.roles && payload.roles.length > 0
        ? payload.roles.join(", ")
        : null;
    } catch {
      return null;
    }
  }, [session?.accessToken]);
  const { t } = useTranslation();

  // "Home" was a hardcoded English literal, so the top bar stayed English
  // while the rest of the shell switched to Amharic.
  const displayTitle = title === "Dashboard" ? t("dashboard.home") : title;

  // Falls back to a neutral label, never to a person's name: a hardcoded name
  // here was shown to whichever account the record was missing details for.
  const realName =
    [user.firstName, user.lastName].filter(Boolean).join(" ") ||
    user.name ||
    user.email ||
    "";
  const displayName = realName || t("common.unnamedUser");

  // The greeting only carries a first name when there is a real one; it used
  // to read "Good morning, Unnamed".
  const greetingName = realName ? realName.split(" ")[0] : "";

  useEffect(() => {
    if (!session?.accessToken) return;
    const usr = session?.user as { mustChangePassword?: boolean } | undefined;
    if (usr?.mustChangePassword) {
      router.replace("/auth");
    }
  }, [session, router]);
  const initials =
    displayName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "U";

  const hour = new Date().getHours();
  let greeting = t("dashboard.greetingEvening");
  if (hour < 12) {
    greeting = t("dashboard.greetingMorning");
  } else if (hour < 18) {
    greeting = t("dashboard.greetingAfternoon");
  }

  const { hasModulePermission } = usePermissions();

  const visiblePrimaryNavItems = useMemo(() => {
    return primaryNavItems.filter((item) => {
      if (item.label === "Reports") {
        return hasModulePermission("Reports");
      }
      return true;
    });
  }, [hasModulePermission]);

  const visibleNavSections = useMemo(() => {
    return navSections.filter((section) => hasModulePermission(section.title));
  }, [hasModulePermission]);

  const filteredModules = useMemo(() => {
    const term = moduleQuery.trim().toLowerCase();
    if (!term) return moduleNavItems;
    return moduleNavItems.filter((item) =>
      item.label.toLowerCase().includes(term),
    );
  }, [moduleQuery]);

  const toggleSidebar = () => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(min-width: 1024px)").matches
    ) {
      setCollapsed((value) => !value);
    } else {
      setNavOpen((value) => !value);
    }
  };

  const refresh = () => {
    setSpinning(true);
    router.refresh();
    window.setTimeout(() => setSpinning(false), 600);
  };

  const signOut = () => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("betflow-auth");
      window.sessionStorage.removeItem("betflow-auth");
    }
    router.push("/auth");
  };

  // Restore the saved sidebar width, then keep it applied via a CSS variable
  // so the docked sidebar (lg+) and the content padding stay in sync.
  useEffect(() => {
    const saved = Number(window.localStorage.getItem("betflow-sidebar-w"));
    if (saved >= SIDEBAR_MIN && saved <= SIDEBAR_MAX) {
      queueMicrotask(() => setSidebarWidth(saved));
    }
  }, []);

  useEffect(() => {
    shellRef.current?.style.setProperty("--sidebar-w", `${sidebarWidth}px`);
  }, [sidebarWidth]);

  const clampWidth = (x: number) =>
    Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_MIN, Math.round(x)));

  const startResize = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setResizing(true);
    const onMove = (e: PointerEvent) => setSidebarWidth(clampWidth(e.clientX));
    const onUp = (e: PointerEvent) => {
      setResizing(false);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.localStorage.setItem(
        "betflow-sidebar-w",
        String(clampWidth(e.clientX)),
      );
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const [counts, setCounts] = useState<SidebarCounts>({});
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [createSheetOpen, setCreateSheetOpen] = useState(false);

  // Ctrl/Cmd+K opens the palette from anywhere, except while the user is
  // typing into a field — a plain "k" must stay a "k".
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k") return;
      if (!event.metaKey && !event.ctrlKey) return;

      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target?.isContentEditable
      ) {
        return;
      }

      event.preventDefault();
      setPaletteOpen(true);
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!session?.accessToken) return;
    let cancelled = false;

    Promise.all([
      // /leads is paginated, so the badge reads `total` rather than counting a
      // page. limit=1 keeps the payload to a single row.
      apiFetch<PaginatedResponse<unknown>>("/leads?limit=1", {
        suppressAuthRedirect: true,
      }).catch(() => null),
      apiFetch<unknown[]>("/tasks?open=true", { suppressAuthRedirect: true }).catch(() => []),
    ]).then(([leadsData, tasksData]) => {
      if (cancelled) return;
      setCounts({
        leadsCount: typeof leadsData?.total === "number" ? leadsData.total : 0,
        tasksCount: Array.isArray(tasksData) ? tasksData.length : 0,
      });
    });

    return () => {
      cancelled = true;
    };
  }, [session?.accessToken]);

  const nudgeWidth = (delta: number) => {
    setSidebarWidth((w) => {
      const next = clampWidth(w + delta);
      window.localStorage.setItem("betflow-sidebar-w", String(next));
      return next;
    });
  };

  return (
    <SidebarCountsContext.Provider value={counts}>
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
      />
      <CreateSheet
        open={createSheetOpen}
        onClose={() => setCreateSheetOpen(false)}
      />
      <BottomNav
        onOpenSearch={() => setPaletteOpen(true)}
        onOpenCreate={() => setCreateSheetOpen(true)}
      />
      <div
        ref={shellRef}
        className={cn(
          "min-h-screen bg-[#e9edf5] text-[#071426]",
          resizing && "cursor-col-resize select-none",
        )}
      >
      {navOpen ? (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setNavOpen(false)}
        />
      ) : null}

      <aside
        data-collapsed={collapsed ? "true" : "false"}
        className={cn(
          // overflow-x-hidden: long labels (Amharic section titles in
          // particular) pushed the rail a few pixels wider than its own box.
          "group/side fixed inset-y-0 left-0 z-40 flex w-60 flex-col overflow-x-hidden bg-sidebar text-white lg:translate-x-0",
          !resizing && "transition-all duration-200",
          navOpen ? "translate-x-0" : "-translate-x-full",
          collapsed ? "lg:w-14" : "lg:w-[var(--sidebar-w,240px)]",
        )}
      >
        <div className="flex h-12 items-center justify-between px-3 group-data-[collapsed=true]/side:lg:justify-center group-data-[collapsed=true]/side:lg:px-0">
          <Link
            href="/dashboard"
            className="flex min-w-0 items-center gap-2"
            onClick={() => setNavOpen(false)}
          >
            <Image
              src="/betflow-mark.svg"
              alt="BetFlow"
              width={30}
              height={30}
              className="rounded-md"
              priority
            />
            <span className="truncate text-[16px] font-semibold group-data-[collapsed=true]/side:lg:hidden">
              {systemName}
            </span>
          </Link>
        </div>

        <nav className="space-y-1 px-2 pb-2">
          {visiblePrimaryNavItems.map((item) => (
            <SidebarLink
              key={item.href}
              item={item}
              active={active}
              onNavigate={() => setNavOpen(false)}
            />
          ))}
        </nav>

        {/* Quick Create Shortcut Dropdown directly inside Sidebar */}
        <div className="px-2 pb-2 group-data-[collapsed=true]/side:lg:px-1">
          <Dropdown
            trigger={
              <button
                type="button"
                className="flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/10 px-2.5 text-sm font-medium text-white transition-colors duration-150 hover:bg-white/20 group-data-[collapsed=true]/side:lg:px-0"
                title={t("actions.create")}
              >
                <Plus className="size-4 shrink-0 text-highlight" aria-hidden="true" />
                <span className="truncate group-data-[collapsed=true]/side:lg:hidden">
                  {t("actions.create")}
                </span>
              </button>
            }
            align="start"
            panelClassName="w-[200px]"
          >
            <div className="p-1 space-y-0.5">
              {createItems.map((item) => (
                <MenuLink key={item.label} href={item.href} icon={item.icon}>
                  {item.label}
                </MenuLink>
              ))}
            </div>
          </Dropdown>
        </div>

        {/* Grouped, not flat: the sections were being flattened away, which
            left a long undifferentiated list of modules to scan. */}
        <div className="flex min-h-0 flex-1 flex-col border-t border-white/15 px-2 pt-1">
          <nav className="flex-1 space-y-1 overflow-y-auto pr-1">
            {visibleNavSections.map((section) => (
              <SidebarSection
                key={section.title}
                section={section}
                active={active}
                onNavigate={() => setNavOpen(false)}
              />
            ))}
          </nav>
        </div>

        {/* Account + sign out, pinned to the bottom of the sidebar */}
        <div className="mt-auto shrink-0 border-t border-white/14 p-2.5">
          <div className="flex items-center justify-between gap-2 group-data-[collapsed=true]/side:lg:flex-col group-data-[collapsed=true]/side:lg:gap-2">
            <div className="flex min-w-0 items-center gap-2.5 group-data-[collapsed=true]/side:lg:justify-center">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt=""
                  className="size-9 shrink-0 rounded-full border border-white/20 object-cover"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-500 text-xs font-semibold text-white"
                >
                  {initials}
                </span>
              )}
              <div className="min-w-0 group-data-[collapsed=true]/side:lg:hidden">
                <p className="truncate text-sm leading-tight font-semibold text-white">
                  {displayName}
                </p>
                {roleText || user.email ? (
                  <p className="mt-0.5 truncate text-xs text-sidebar-foreground/70">
                    {roleText || user.email}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <Link
                href="/settings"
                title={t("nav.settings")}
                className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/5 text-sidebar-foreground/70 transition-colors duration-150 hover:bg-white/15 hover:text-white"
              >
                <Settings className="size-4 shrink-0" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={signOut}
                title={t("actions.signOut")}
                className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/5 text-sidebar-foreground/70 transition-colors duration-150 hover:bg-white/15 hover:text-white"
              >
                <LogOut className="size-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Drag handle: resize the docked sidebar left/right (desktop only) */}
        <button
          type="button"
          aria-label={`Resize sidebar, currently ${sidebarWidth} pixels`}
          onPointerDown={startResize}
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft") {
              event.preventDefault();
              nudgeWidth(-16);
            } else if (event.key === "ArrowRight") {
              event.preventDefault();
              nudgeWidth(16);
            }
          }}
          className={cn(
            "absolute inset-y-0 -right-1 z-50 hidden w-2 cursor-col-resize touch-none outline-none lg:block",
            "group-data-[collapsed=true]/side:lg:hidden",
            "after:absolute after:inset-y-0 after:left-1/2 after:w-0.5 after:-translate-x-1/2 after:bg-transparent after:transition-colors after:duration-150 hover:after:bg-highlight/70 focus-visible:after:bg-highlight",
            resizing && "after:bg-highlight",
          )}
        />
      </aside>

      <div
        className={cn(
          !resizing && "transition-[padding] duration-200",
          collapsed ? "lg:pl-14" : "lg:pl-[var(--sidebar-w,240px)]",
        )}
      >
        {/* Plain white bar with a border. No translucency, no blur, no shadow. */}
        <header className="sticky top-0 z-20 border-b border-border bg-card">
          <div className="flex h-14 items-center justify-between gap-4 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t("nav.toggleNavigation")}
                onClick={toggleSidebar}
              >
                <Menu className="size-4" aria-hidden="true" />
              </Button>
              <div className="flex min-w-0 items-center gap-2.5">
                <h1 className="truncate text-base font-semibold tracking-tight text-foreground sm:text-xl">
                  {displayTitle}
                </h1>
                {roleText ? (
                  <span className="hidden items-center rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground sm:inline-flex">
                    {roleText}
                  </span>
                ) : null}
              </div>
            </div>

            <div className="flex min-w-0 items-center justify-end gap-2">
              <SearchRecords onOpen={() => setPaletteOpen(true)} />
              <LanguageSwitcher variant="light" />

              {/* Quick Create Button with Text Label */}
              <Dropdown
                trigger={
                  <Button
                    type="button"
                    className="flex cursor-pointer items-center gap-1.5"
                    aria-label={t("actions.createRecord")}
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">{t("actions.create")}</span>
                  </Button>
                }
              >
                <p className="px-2.5 pt-1 pb-1 text-xs font-semibold text-muted-foreground">
                  {t("actions.quickCreate")}
                </p>
                {createItems.map((item) => (
                  <MenuLink key={item.label} href={item.href} icon={item.icon}>
                    {item.label}
                  </MenuLink>
                ))}
              </Dropdown>

              {/* Utility Nav Buttons */}
              <Link
                href="/site-visits"
                aria-label={t("nav.siteVisits")}
                title={t("nav.siteVisits")}
                className={cn(
                  buttonVariants({ variant: "ghost", size: "icon" }),
                  "hidden sm:inline-flex",
                )}
              >
                <CalendarDays className="size-4" aria-hidden="true" />
              </Link>
              {/* The green dot that used to sit on this icon had no label and
                  no state behind it, so it said nothing a reader could use. */}
              <Link
                href="/transactions?tab=reservations"
                aria-label={t("nav.reservations")}
                title={t("nav.reservations")}
                className={cn(
                  buttonVariants({ variant: "ghost", size: "icon" }),
                  "hidden sm:inline-flex",
                )}
              >
                <ShoppingBag className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href="/settings"
                aria-label={t("nav.settings")}
                title={t("nav.settings")}
                className={cn(
                  buttonVariants({ variant: "ghost", size: "icon" }),
                  "hidden md:inline-flex",
                )}
              >
                <Settings className="size-4" aria-hidden="true" />
              </Link>

              {/* User Profile Avatar */}
              <Dropdown
                trigger={
                  <button
                    type="button"
                    aria-label={t("actions.accountSettings")}
                    className="flex size-8 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full bg-primary text-xs font-semibold text-primary-foreground transition-colors duration-150 hover:bg-brand-500"
                  >
                    {user.avatarUrl ? (
                      <img
                        src={user.avatarUrl}
                        alt=""
                        className="size-full object-cover"
                      />
                    ) : (
                      initials
                    )}
                  </button>
                }
              >
                <div className="border-b border-border px-3 py-2">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {displayName}
                  </p>
                  {roleText || user.email ? (
                    <p className="truncate text-xs text-muted-foreground">
                      {roleText || user.email}
                    </p>
                  ) : null}
                </div>
                <div className="pt-1">
                  <MenuLink href="/settings" icon={UserRound}>
                    {t("actions.accountSettings")}
                  </MenuLink>
                  <MenuButton icon={LogOut} onClick={signOut} danger>
                    {t("actions.signOut")}
                  </MenuButton>
                </div>
              </Dropdown>

              {/* Modules Grid Dropdown */}
              <Dropdown
                align="end"
                panelClassName="w-[260px]"
                trigger={
                  <button
                    type="button"
                    aria-label={t("nav.modules")}
                    className="hidden size-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 hover:bg-brand-50 hover:text-primary sm:flex"
                  >
                    <Grip className="size-4" aria-hidden="true" />
                  </button>
                }
              >
                <p className="px-2.5 pt-1 pb-1 text-xs font-semibold text-muted-foreground">
                  {t("nav.modules")}
                </p>
                <div className="grid grid-cols-3 gap-1">
                  {moduleNavItems.map((item) => (
                    <ModuleGridLink
                      key={`${item.href}-${item.label}`}
                      item={item}
                    />
                  ))}
                </div>
              </Dropdown>
            </div>
          </div>
        </header>

        {/* Page header. The navy gradient band that used to sit here carried a
            blurred glow, a pulsing "Live Pipeline Active" badge that was a
            constant rather than a status, and a "Command Center" menu that
            duplicated links already in the sidebar. The greeting and the one
            action a reader actually uses are what remain. */}
        {active === "Dashboard" ? (
          <div className="border-b border-border bg-card px-4 py-5 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h2 className="truncate text-xl font-semibold tracking-tight text-foreground">
                  {greetingName ? `${greeting}, ${greetingName}` : greeting}
                </h2>
                <p className="mt-1 truncate text-sm text-muted-foreground">
                  {t("dashboard.subtitle")}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <Button
                  variant="outline"
                  size="lg"
                  className="cursor-pointer gap-1.5"
                  onClick={refresh}
                >
                  <RotateCw
                    className={cn("size-3.5", spinning && "animate-spin")}
                    aria-hidden="true"
                  />
                  <span>{t("actions.refreshData")}</span>
                </Button>

                <Dropdown
                  align="end"
                  trigger={
                    <Button
                      variant="outline"
                      size="icon-lg"
                      className="cursor-pointer"
                      aria-label={t("actions.moreActions")}
                    >
                      <MoreHorizontal className="size-4" aria-hidden="true" />
                    </Button>
                  }
                >
                  <MenuLink href="/reports/sales" icon={BarChart3}>
                    {t("nav.salesReports")}
                  </MenuLink>
                  <MenuLink href="/pipeline" icon={UserRoundCheck}>
                    {t("nav.pipeline")}
                  </MenuLink>
                  <MenuLink href="/settings" icon={Settings}>
                    {t("nav.settings")}
                  </MenuLink>
                </Dropdown>
              </div>
            </div>
          </div>
        ) : null}

        {/* pb-24 on phones reserves room for the fixed bottom nav so the last
            row of any list stays reachable above it. */}
        <main className="w-full max-w-full overflow-x-hidden px-3 pb-24 pt-4 sm:px-6 md:pb-4 lg:px-8">
          {children}
        </main>
      </div>
    </div>
    </SidebarCountsContext.Provider>
  );
}
