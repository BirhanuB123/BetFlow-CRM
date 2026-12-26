"use client";

/**
 * Design system reference.
 *
 * Every shared component is rendered here in each of its states so the system
 * can be reviewed in one place, independently of the database. Development
 * only — it is not part of the product and returns 404 in production.
 *
 * The sample text is deliberately generic. Nothing here is product data.
 */

import { useState } from "react";
import { Building2, Users, Wallet, FileText } from "lucide-react";

import {
  StackingPlan,
  type StackingBuilding,
} from "@/components/inventory/stacking-plan";
import { CrmTable } from "@/components/tables/crm-table";
import { AvatarName } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { StatCard, StatRow } from "@/components/ui/stat-card";
import { StatusPill } from "@/components/ui/status-pill";
import {
  CardSkeleton,
  FormSkeleton,
  TableSkeleton,
} from "@/components/ui/skeleton-loaders";

const BRAND_RAMP = [
  ["brand-900", "#162744", "Sidebar, login panel"],
  ["brand-700", "#1c3156", "Pressed navy"],
  ["primary", "#233b66", "Buttons, active, focus ring"],
  ["brand-500", "#3b5a94", "Hover, charts"],
  ["brand-100", "#d8e2f5", "Borders on soft fills"],
  ["brand-50", "#eef2fb", "Selected rows, soft fills"],
  ["highlight", "#70a0ff", "Active marker on navy only"],
];

const SURFACES = [
  ["background", "#f5f7fb", "Page"],
  ["card", "#ffffff", "Cards, tables"],
  ["border", "#e2e8f0", "All borders"],
  ["foreground", "#0f172a", "Body text"],
  ["muted-foreground", "#52607a", "Secondary text"],
];

const STATUS = [
  ["success", "#0f7a55", "With a text label"],
  ["warning", "#a15c00", "With a text label"],
  ["danger", "#c02a4a", "With a text label"],
];

/**
 * An illustrative 6-storey building, 6 units per floor, so the plan can be
 * reviewed without a database. Not product data.
 */
const SAMPLE_BUILDING: StackingBuilding[] = [
  {
    id: "b1",
    name: "Tower A",
    project: { id: "p1", name: "Bole Riverside" },
    floors: Array.from({ length: 6 }, (_, floorIndex) => {
      const floorNumber = floorIndex + 1;
      return {
        id: `f${floorNumber}`,
        floorNumber,
        name: null,
        // The top two floors hold fewer, larger units, as a real tower often
        // does — and it proves the rows still line up when counts differ.
        units: Array.from({ length: floorNumber >= 5 ? 4 : 10 }, (_, unitIndex) => {
          // A fixed spread of states, not a random one, so the picture is
          // the same on every render and in every screenshot.
          const states = ["AVAILABLE", "RESERVED", "SOLD"];
          const status = states[(floorIndex + unitIndex) % 3];
          return {
            id: `u${floorNumber}-${unitIndex}`,
            unitNumber: `${floorNumber}${String(unitIndex + 1).padStart(2, "0")}`,
            type: unitIndex % 2 === 0 ? "2BR" : "3BR",
            status,
            price: String(3_500_000 + floorIndex * 250_000),
            area: 96 + unitIndex * 8,
          };
        }),
      };
    }),
  },
];

/** Counted from the sample building, so the legend shows its counted form. */
const SAMPLE_COUNTS = SAMPLE_BUILDING[0].floors
  .flatMap((f) => f.units)
  .reduce<Record<string, number>>((acc, u) => {
    acc[u.status] = (acc[u.status] ?? 0) + 1;
    return acc;
  }, {});

/** Illustrative rows for the list and board previews. Not product data. */
const SAMPLE_ROWS = [
  {
    name: "Abebe Bekele",
    email: "abebe@example.et",
    unit: "A-1204",
    status: "RESERVED",
    amount: "ETB 4,250,000",
    paid: "ETB 850,000",
  },
  {
    name: "Hanna Girma",
    email: "hanna@example.et",
    unit: "B-0803",
    status: "SOLD",
    amount: "ETB 6,100,000",
    paid: "ETB 6,100,000",
  },
  {
    name: "Mulugeta Tadesse",
    email: "mulugeta@example.et",
    unit: "C-0210",
    status: "AVAILABLE",
    amount: "ETB 3,980,000",
    paid: "ETB 0",
  },
];

const TYPE_SCALE: [string, string, string][] = [
  ["28px", "text-[1.75rem]", "Page title"],
  ["20px", "text-xl", "Section heading"],
  ["16px", "text-base", "Emphasis"],
  ["14px", "text-sm", "Body — the default"],
  ["12px", "text-xs", "Meta — the floor"],
];

function Swatch({ name, hex, use }: { name: string; hex: string; use: string }) {
  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <div className="h-14 w-full" style={{ backgroundColor: hex }} />
      <div className="bg-card px-3 py-2">
        <p className="text-sm font-semibold text-foreground">{name}</p>
        <p data-numeric className="text-xs text-muted-foreground">
          {hex}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">{use}</p>
      </div>
    </div>
  );
}

function Section({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          {title}
        </h2>
        {note && <p className="mt-1 text-sm text-muted-foreground">{note}</p>}
      </div>
      {children}
    </section>
  );
}

const inputClass =
  "h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground outline-none transition-colors duration-150 placeholder:text-muted-foreground/70 focus:border-primary";

export default function DesignSystemPage() {
  const [tab, setTab] = useState("overview");

  return (
    <main className="min-h-screen bg-background px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-12">
        <header className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">
            Development reference
          </p>
          <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-foreground">
            BetFlow design system
          </h1>
          <p className="text-sm text-muted-foreground">
            One navy family, borders instead of shadows, nothing below 12px.
          </p>
        </header>

        <Section title="Brand ramp">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {BRAND_RAMP.map(([name, hex, use]) => (
              <Swatch key={name} name={name} hex={hex} use={use} />
            ))}
          </div>
        </Section>

        <Section title="Surfaces and text">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {SURFACES.map(([name, hex, use]) => (
              <Swatch key={name} name={name} hex={hex} use={use} />
            ))}
          </div>
        </Section>

        <Section
          title="Status"
          note="Status colour never stands alone — it always carries a text label."
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {STATUS.map(([name, hex, use]) => (
              <Swatch key={name} name={name} hex={hex} use={use} />
            ))}
          </div>
        </Section>

        <Section title="Type scale" note="Body is 14px. Nothing goes below 12px.">
          <div className="divide-y divide-border rounded-xl border border-border bg-card">
            {TYPE_SCALE.map(([size, cls, use]) => (
              <div
                key={size}
                className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-5 py-3"
              >
                <span
                  data-numeric
                  className="w-14 shrink-0 text-xs text-muted-foreground"
                >
                  {size}
                </span>
                <span className={`${cls} font-semibold text-foreground`}>
                  Addis Ababa · አዲስ አበባ
                </span>
                <span className="text-xs text-muted-foreground">{use}</span>
              </div>
            ))}
          </div>
          <div className="rounded-xl border border-border bg-card p-5">
            <p className="text-sm font-semibold text-foreground">
              Tabular numbers
            </p>
            <div className="mt-2 grid max-w-xs gap-1">
              {["1,250,000.00", "98,400.50", "7,000,000.00"].map((n) => (
                <p key={n} data-numeric className="text-sm text-foreground">
                  ETB {n}
                </p>
              ))}
            </div>
          </div>
        </Section>

        <Section
          title="Buttons"
          note="No shadow, no press lift, 150ms colour transition only."
        >
          <div className="space-y-4 rounded-xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center gap-3">
              {(
                [
                  "default",
                  "outline",
                  "secondary",
                  "ghost",
                  "destructive",
                  "link",
                ] as const
              ).map((v) => (
                <Button key={v} variant={v}>
                  {v}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
              {(["xs", "sm", "default", "lg", "touch"] as const).map((s) => (
                <Button key={s} size={s}>
                  size {s}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
              <Button disabled>disabled</Button>
              <Button variant="outline" disabled>
                disabled outline
              </Button>
            </div>
          </div>
        </Section>

        <Section title="Inputs and select">
          <div className="grid gap-4 rounded-xl border border-border bg-card p-5 sm:grid-cols-2">
            <label className="block">
              <span className="text-sm font-semibold text-foreground">
                Text input
              </span>
              <input className={`mt-1.5 ${inputClass}`} placeholder="Placeholder" />
            </label>
            <label className="block">
              <span className="text-sm font-semibold text-foreground">
                Select
              </span>
              <select className={`mt-1.5 ${inputClass}`} defaultValue="">
                <option value="">Choose an option</option>
                <option value="a">Option A</option>
                <option value="b">Option B</option>
              </select>
            </label>
            <label className="block">
              <span className="text-sm font-semibold text-foreground">
                With error
              </span>
              <input
                className={`mt-1.5 ${inputClass} border-danger focus:border-danger`}
                defaultValue="Not valid"
                aria-invalid="true"
              />
              <span className="mt-1 block text-xs text-danger">
                Enter a value in the required format.
              </span>
            </label>
            <label className="block">
              <span className="text-sm font-semibold text-foreground">
                Disabled
              </span>
              <input
                className={`mt-1.5 ${inputClass} bg-muted text-muted-foreground`}
                defaultValue="Read only"
                disabled
              />
            </label>
          </div>
        </Section>

        <Section title="Tabs">
          <div className="rounded-xl border border-border bg-card p-5">
            <div role="tablist" className="flex gap-6 border-b border-border">
              {["overview", "units", "payments"].map((id) => {
                const active = tab === id;
                return (
                  <button
                    key={id}
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(id)}
                    className={`-mb-px border-b-2 pb-2.5 text-sm transition-colors duration-150 ${
                      active
                        ? "border-primary font-semibold text-foreground"
                        : "border-transparent text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {id.charAt(0).toUpperCase() + id.slice(1)}
                  </button>
                );
              })}
            </div>
            <p className="pt-4 text-sm text-muted-foreground">
              Panel for the {tab} tab.
            </p>
          </div>
        </Section>

        <Section title="Status pills" note="Static dot, sentence case, 12px floor.">
          <div className="flex flex-wrap gap-2 rounded-xl border border-border bg-card p-5">
            {[
              "AVAILABLE",
              "RESERVED",
              "SOLD",
              "PENDING_SIGNATURE",
              "OVERDUE",
              "NEW",
              "UNKNOWN",
            ].map((s) => (
              <StatusPill key={s} status={s} />
            ))}
          </div>
        </Section>

        <Section title="Badges">
          <div className="flex flex-wrap gap-2 rounded-xl border border-border bg-card p-5">
            {(
              [
                "default",
                "secondary",
                "outline",
                "success",
                "warning",
                "info",
                "destructive",
              ] as const
            ).map((v) => (
              <Badge key={v} variant={v}>
                {v}
              </Badge>
            ))}
          </div>
        </Section>

        <Section title="Stat cards">
          <StatRow>
            <StatCard
              label="Units available"
              value="128"
              icon={Building2}
              detail="Across 4 towers"
            />
            <StatCard
              label="Active leads"
              value="1,042"
              icon={Users}
              color="blue"
              trend="up"
              trendLabel="8%"
            />
            <StatCard
              label="Collected this month"
              value="ETB 18,400,000"
              icon={Wallet}
              color="emerald"
              trend="flat"
              trendLabel="0%"
            />
            <StatCard
              label="Contracts overdue"
              value="6"
              icon={FileText}
              color="rose"
              trend="down"
              trendLabel="2"
            />
          </StatRow>
        </Section>

        <Section title="Empty state">
          <EmptyState
            title="No reservations yet"
            description="Reservations appear here once an agent holds a unit for a customer."
            actionText="Create reservation"
            onAction={() => undefined}
            secondaryActionText="View inventory"
            onSecondaryAction={() => undefined}
            hint="Holds expire automatically after the configured window."
          />
        </Section>

        <Section title="Loading states">
          <div className="space-y-6">
            <CardSkeleton count={3} />
            <TableSkeleton rows={4} cols={5} />
            <FormSkeleton fields={4} />
          </div>
        </Section>

        <Section
          title="List"
          note="The shared CrmTable: 48px rows, sticky header, avatar beside the name, amounts right-aligned in tabular figures."
        >
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <CrmTable
              numericColumns={[3, 4]}
              columns={["Customer", "Unit", "Status", "Amount", "Paid"]}
              rows={SAMPLE_ROWS.map((row) => [
                <AvatarName key="n" name={row.name} />,
                row.unit,
                <StatusPill key="s" status={row.status} />,
                row.amount,
                row.paid,
              ])}
            />
          </div>
        </Section>

        <Section
          title="Board column"
          note="Quiet column with a count and a total; cards carry only the fields that have data."
        >
          <div className="flex w-full max-w-72 flex-col rounded-xl border border-border bg-muted p-3">
            <div className="mb-3 border-b border-border px-1 pb-2.5">
              <div className="flex items-center gap-2">
                <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
                  Offer and negotiation
                </h3>
                <span
                  data-numeric
                  className="shrink-0 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-primary"
                >
                  3
                </span>
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <p className="min-w-0 truncate text-xs text-muted-foreground">
                  Win probability{" "}
                  <span data-numeric className="font-medium text-foreground">
                    60%
                  </span>
                </p>
                <span
                  data-numeric
                  className="shrink-0 text-sm font-semibold whitespace-nowrap text-foreground"
                >
                  ETB 7,400,000
                </span>
              </div>
            </div>
            <div className="space-y-3">
              {SAMPLE_ROWS.slice(0, 2).map((row) => (
                <article
                  key={row.name}
                  className="rounded-xl border border-border bg-card p-3.5"
                >
                  <h4 className="truncate text-sm font-semibold text-foreground">
                    {row.unit} — {row.name}
                  </h4>
                  <p className="mt-2 truncate text-xs text-muted-foreground">
                    {row.name} · Unit {row.unit}
                  </p>
                  <div className="mt-3.5 border-t border-border pt-2.5">
                    <p
                      data-numeric
                      className="text-sm font-semibold whitespace-nowrap text-foreground"
                    >
                      {row.amount}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      <span data-numeric>ETB 1,440,000</span> forecast
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </Section>

        <Section
          title="Stacking plan"
          note="The real StackingPlan component: highest floor at the top, uniform cells, a legend naming every colour."
        >
          <StackingPlan
            buildings={SAMPLE_BUILDING}
            counts={SAMPLE_COUNTS}
            onSelectUnit={() => undefined}
          />
        </Section>

        <Section
          title="App shell"
          note="The sidebar is position:fixed, so it only reads correctly at full viewport height."
        >
          <a
            href="/design/shell"
            className="inline-flex h-9 items-center rounded-lg border border-border bg-card px-4 text-sm font-medium text-primary transition-colors duration-150 hover:bg-brand-50"
          >
            Open the shell preview
          </a>
        </Section>
      </div>
    </main>
  );
}
