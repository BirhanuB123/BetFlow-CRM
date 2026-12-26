import { type ElementType } from "react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

type StatCardProps = {
  label: string;
  value: string;
  detail?: string;
  icon?: ElementType;
  /** Color theme for the icon background */
  color?: "indigo" | "emerald" | "amber" | "rose" | "blue" | "navy";
  /** Optional trend indicator */
  trend?: "up" | "down" | "flat";
  trendLabel?: string;
  className?: string;
};

/**
 * The prop names are the ones call sites already pass. They now resolve to the
 * single navy family plus the three status colours, so a dashboard of stat
 * cards reads as one set rather than six unrelated accents.
 */
const colorMap: Record<
  NonNullable<StatCardProps["color"]>,
  { bg: string; icon: string }
> = {
  navy: { bg: "bg-brand-50", icon: "text-primary" },
  indigo: { bg: "bg-brand-50", icon: "text-primary" },
  blue: { bg: "bg-brand-50", icon: "text-brand-500" },
  emerald: { bg: "bg-success/10", icon: "text-success-strong" },
  amber: { bg: "bg-warning/10", icon: "text-warning-strong" },
  rose: { bg: "bg-danger/10", icon: "text-danger" },
};

export function StatCard({
  label,
  value,
  detail,
  icon: Icon,
  color = "navy",
  trend,
  trendLabel,
  className,
}: StatCardProps) {
  const colors = colorMap[color];

  return (
    <div
      className={cn(
        // A card is defined by its border, not a shadow, and it does not lift
        // on hover: these sit still so the figures stay readable.
        "relative flex flex-col gap-3 rounded-xl border border-border bg-card p-5",
        className,
      )}
    >
      {/* Header row */}
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm leading-tight font-medium text-muted-foreground">
          {label}
        </p>
        {Icon && (
          <span
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-lg",
              colors.bg,
            )}
          >
            <Icon className={cn("size-4", colors.icon)} />
          </span>
        )}
      </div>

      {/* Value — tabular figures so columns of numbers line up. */}
      <p
        data-numeric
        className="text-[1.75rem] leading-none font-bold tracking-tight text-foreground"
      >
        {value}
      </p>

      {/* Footer row */}
      {(detail ?? trend) && (
        <div className="flex items-center gap-2 border-t border-border pt-2.5">
          {trend && (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
                trend === "up" && "bg-success/10 text-success-strong",
                trend === "down" && "bg-danger/10 text-danger",
                trend === "flat" && "bg-muted text-muted-foreground",
              )}
            >
              {trend === "up" && <TrendingUp className="size-3" aria-hidden="true" />}
              {trend === "down" && <TrendingDown className="size-3" aria-hidden="true" />}
              {trend === "flat" && <Minus className="size-3" aria-hidden="true" />}
              {trendLabel}
            </span>
          )}
          {detail && (
            <p className="truncate text-xs text-muted-foreground">{detail}</p>
          )}
        </div>
      )}
    </div>
  );
}

/** A responsive stat row wrapper (1 col on mobile, 2 on tablet, 3-4 on desktop) */
export function StatRow({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4",
        className,
      )}
    >
      {children}
    </div>
  );
}
