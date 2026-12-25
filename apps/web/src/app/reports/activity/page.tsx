"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Activity as ActivityIcon } from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { apiFetch } from "@/lib/api";

type Activity = {
  id: string;
  type: string;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: string;
  createdBy?: { firstName: string; lastName: string };
};

const typeClass: Record<string, string> = {
  Call: "bg-info/10 text-info-strong",
  Email: "bg-info text-info-strong",
  Assignment: "bg-info/10 text-info-strong",
  Task: "bg-warning/10 text-warning-strong",
  Note: "bg-zinc-100 text-zinc-700",
  Deal: "bg-success/10 text-success-strong",
  Lead: "bg-destructive/10 text-destructive",
  Customer: "bg-primary/10 text-primary",
  System: "bg-slate-100 text-slate-700",
};

export default function ActivityPage() {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const data = await apiFetch<Activity[]>("/activities");
        setActivities(data);
      } catch (err) {
        console.error("Failed to load activities:", err);
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, []);

  return (
    <DashboardShell
      title="Activity timeline"
      description="Lead, deal, task, and note history in one stream."
      active="Reports"
    >
      <div className="space-y-6">
        <div className="no-print flex items-center justify-between gap-4 rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <Link
              href="/reports"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 hover:text-[#233b66] transition-colors shadow-2xs cursor-pointer"
            >
              <ArrowLeft className="size-3.5 text-[#233b66]" />
              <span>Back to Reports</span>
            </Link>
            <div className="h-4 w-px bg-slate-300 hidden sm:block" />
            <div className="flex items-center gap-2 text-slate-800 font-bold text-sm">
              <ActivityIcon className="size-4 text-primary" />
              <span>System Activity Audit</span>
            </div>
          </div>
        </div>
      <section className="rounded-lg border border-zinc-200 bg-white">
        <div className="border-b border-zinc-200 p-4">
          <h2 className="text-base font-semibold">Timeline</h2>
          <p className="text-sm text-zinc-500">Recent CRM workflow events.</p>
        </div>

        {loading ? (
          <p className="p-4 text-sm text-zinc-500">Loading timeline...</p>
        ) : activities.length === 0 ? (
          <p className="p-4 text-sm text-zinc-500 text-center">
            No activity found.
          </p>
        ) : (
          <div className="divide-y divide-zinc-200">
            {activities.map((activity) => (
              <article
                key={activity.id}
                className="grid gap-3 p-4 md:grid-cols-[1fr_auto]"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-md px-2 py-1 text-xs font-medium ${typeClass[activity.type] || typeClass["System"]}`}
                    >
                      {activity.type}
                    </span>
                    <h3 className="text-sm font-semibold">{activity.action}</h3>
                  </div>
                  <p className="mt-1 text-sm text-zinc-500">
                    {activity.createdBy
                      ? `${activity.createdBy.firstName} ${activity.createdBy.lastName}`
                      : "System"}{" "}
                    · {activity.entityType}
                  </p>
                </div>
                <time className="text-sm text-zinc-500">
                  {new Date(activity.createdAt).toLocaleString()}
                </time>
              </article>
            ))}
          </div>
        )}
      </section>
      </div>
    </DashboardShell>
  );
}
