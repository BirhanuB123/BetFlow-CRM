"use client";

/**
 * Shell preview.
 *
 * Renders the real DashboardShell at full viewport so the navy sidebar, the
 * white top bar and the page header can be reviewed without a database. The
 * shell's own counts fetch already passes suppressAuthRedirect, so an
 * unreachable API leaves the chrome standing instead of bouncing to /auth.
 *
 * Development reference, like /design. Not part of the product.
 */

import { DashboardShell } from "@/components/layout/dashboard-shell";
import { StatCard, StatRow } from "@/components/ui/stat-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Building2, ClipboardList, Users, Wallet } from "lucide-react";

export default function ShellPreviewPage() {
  return (
    <DashboardShell
      title="Dashboard"
      description="Shell preview"
      active="Dashboard"
    >
      <div className="space-y-6">
        <StatRow>
          <StatCard label="Units available" value="128" icon={Building2} detail="Across 4 towers" />
          <StatCard label="Active leads" value="1,042" icon={Users} color="blue" />
          <StatCard
            label="Collected this month"
            value="ETB 18,400,000"
            icon={Wallet}
            color="emerald"
          />
          <StatCard label="Open follow-ups" value="17" icon={ClipboardList} color="amber" />
        </StatRow>

        <EmptyState
          title="Page content renders here"
          description="This preview exists to show the shell chrome: sidebar, top bar and page header."
          icon={ClipboardList}
        />
      </div>
    </DashboardShell>
  );
}
