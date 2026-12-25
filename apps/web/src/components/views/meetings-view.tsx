"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  CalendarDays,
  Video,
  PhoneCall,
  Building,
  Plus,
  Trash2,
  X,
  CheckCircle2,
  Clock,
  XCircle,
  AlertTriangle,
  User,
  MapPin,
  FileText,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  NextActionModal,
  type NextActionTarget,
} from "@/components/workspace/next-action-modal";
import { useTranslation } from "@/lib/i18n/language-context";
import { toEthiopianDate } from "@betflow/shared";

type PersonRef = { id: string; firstName: string; lastName: string } | null;

type ApiMeeting = {
  id: string;
  title: string;
  meetingType: string;
  date: string;
  durationMinutes: number;
  location: string | null;
  agenda: string | null;
  notes: string | null;
  status: string;
  lead: PersonRef;
  customer: PersonRef;
};

type CustomerOption = { id: string; firstName: string; lastName: string };
type LeadOption = { id: string; firstName: string; lastName: string };

const statusClass: Record<string, string> = {
  SCHEDULED: "bg-info/10 text-info-strong border-info/20",
  COMPLETED: "bg-success/10 text-success-strong border-success/20",
  CANCELLED: "bg-destructive/10 text-destructive border-destructive/20",
  NO_SHOW: "bg-warning/10 text-warning-strong border-warning/20",
};

const meetingTypeIcons: Record<string, typeof Building> = {
  IN_PERSON_OFFICE: Building,
  VIRTUAL_ZOOM: Video,
  PHONE_CALL: PhoneCall,
};

const meetingTypeLabels: Record<string, string> = {
  IN_PERSON_OFFICE: "In-Person Office",
  VIRTUAL_ZOOM: "Virtual (Zoom/Google Meet)",
  PHONE_CALL: "Phone Call Discussion",
};

function fmtDateTime(iso: string) {
  const d = new Date(iso);
  const gc = d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  const ec = toEthiopianDate(d);
  return {
    gc,
    ecText: ec ? `${ec.ecMonthNameAmharic} ${ec.ecDay}, ${ec.ecYear} ዓ.ም` : "",
  };
}

function toIso(local: string) {
  const d = new Date(local);
  return Number.isNaN(d.getTime()) ? local : d.toISOString();
}

export function MeetingsView() {
  const { t } = useTranslation();
  const [meetings, setMeetings] = useState<ApiMeeting[]>([]);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [leads, setLeads] = useState<LeadOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [nextActionTarget, setNextActionTarget] =
    useState<NextActionTarget | null>(null);

  const [form, setForm] = useState({
    title: "",
    withType: "customer" as "customer" | "lead",
    withId: "",
    meetingType: "IN_PERSON_OFFICE",
    date: "",
    durationMinutes: "30",
    location: "",
    agenda: "",
    notes: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [meetingsData, customersData, leadsData] = await Promise.all([
        apiFetch<ApiMeeting[]>("/meetings").catch(() => []),
        apiFetch<CustomerOption[]>("/customers/options").catch(() => []),
        apiFetch<LeadOption[]>("/leads/options").catch(() => []),
      ]);
      setMeetings(meetingsData);
      setCustomers(customersData);
      setLeads(leadsData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load meetings");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
  }, [load]);

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await apiFetch<ApiMeeting>("/meetings", {
        method: "POST",
        body: JSON.stringify({
          title: form.title,
          meetingType: form.meetingType,
          date: toIso(form.date),
          durationMinutes: Number(form.durationMinutes) || 30,
          location: form.location || undefined,
          agenda: form.agenda || undefined,
          notes: form.notes || undefined,
          ...(form.withType === "customer"
            ? { customerId: form.withId }
            : { leadId: form.withId }),
        }),
      });

      setForm({
        title: "",
        withType: "customer",
        withId: "",
        meetingType: "IN_PERSON_OFFICE",
        date: "",
        durationMinutes: "30",
        location: "",
        agenda: "",
        notes: "",
      });
      setShowForm(false);
      await load();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to schedule meeting",
      );
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (id: string, status: string) => {
    setError(null);
    const meeting = meetings.find((m) => m.id === id);
    try {
      await apiFetch(`/meetings/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await load();

      // Once a meeting is marked done, prompt for the agreed next step so the
      // contact keeps a scheduled follow-up.
      if (status === "COMPLETED") {
        const person = meeting?.customer ?? meeting?.lead;
        if (person) {
          setNextActionTarget({
            entityType: meeting?.customer ? "Customer" : "Lead",
            entityId: person.id,
            contactName: `${person.firstName} ${person.lastName}`.trim(),
          });
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update meeting");
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this meeting record?")) return;
    setError(null);
    try {
      await apiFetch(`/meetings/${id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete meeting");
    }
  };

  const withOptions = form.withType === "customer" ? customers : leads;

  return (
    <div className="space-y-6">
      <NextActionModal
        target={nextActionTarget}
        onClose={() => setNextActionTarget(null)}
        onSaved={() => void load()}
      />

      {/* Schedule Header & Action */}
      <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <CalendarDays className="size-5 text-[#233b66]" />
              <h2 className="text-lg font-bold text-slate-900">
                {t("meetings.title")}
              </h2>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              {t("meetings.subtitle")}
            </p>
          </div>
          <Button
            onClick={() => setShowForm((v) => !v)}
            disabled={
              !showForm && customers.length === 0 && leads.length === 0
            }
            className="font-medium shadow-sm transition-all"
          >
            {showForm ? (
              <X className="size-4 mr-1.5" />
            ) : (
              <Plus className="size-4 mr-1.5" />
            )}
            {showForm ? t("actions.cancel") : t("meetings.newMeeting")}
          </Button>
        </div>

        {/* Schedule Meeting Form */}
        {showForm && (
          <form
            onSubmit={handleCreate}
            className="mt-6 rounded-xl border border-primary/20 bg-gradient-to-b from-[#233b66]/5 to-slate-50/50 p-5 shadow-inner"
          >
            <h3 className="text-xs font-bold text-[#233b66] uppercase tracking-wider mb-4">
              Meeting Appointment Details
            </h3>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Meeting Title / Subject *
                </label>
                <input
                  required
                  type="text"
                  placeholder="e.g., Payment Schedule & Bank Mortgage Review"
                  value={form.title}
                  onChange={(e) =>
                    setForm({ ...form, title: e.target.value })
                  }
                  className="w-full h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[#233b66] focus:outline-none focus:ring-1 focus:ring-[#233b66] shadow-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Meeting Format
                </label>
                <select
                  value={form.meetingType}
                  onChange={(e) =>
                    setForm({ ...form, meetingType: e.target.value })
                  }
                  className="w-full h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[#233b66] focus:outline-none focus:ring-1 focus:ring-[#233b66] shadow-sm"
                >
                  <option value="IN_PERSON_OFFICE">
                    In-Person Office Meeting
                  </option>
                  <option value="VIRTUAL_ZOOM">
                    Virtual Zoom / Google Meet Call
                  </option>
                  <option value="PHONE_CALL">Phone Consultation Call</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Participant Type
                </label>
                <select
                  value={form.withType}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      withType: e.target.value as "customer" | "lead",
                      withId: "",
                    })
                  }
                  className="w-full h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[#233b66] focus:outline-none focus:ring-1 focus:ring-[#233b66] shadow-sm"
                >
                  <option value="customer">Customer (Contact)</option>
                  <option value="lead">Lead (Prospect)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select Person *
                </label>
                <select
                  required
                  value={form.withId}
                  onChange={(e) =>
                    setForm({ ...form, withId: e.target.value })
                  }
                  className="w-full h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[#233b66] focus:outline-none focus:ring-1 focus:ring-[#233b66] shadow-sm"
                >
                  <option value="">Select {form.withType}…</option>
                  {withOptions.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.firstName} {person.lastName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Date & Time *
                </label>
                <input
                  required
                  type="datetime-local"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className="w-full h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[#233b66] focus:outline-none focus:ring-1 focus:ring-[#233b66] shadow-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Duration (Minutes)
                </label>
                <select
                  value={form.durationMinutes}
                  onChange={(e) =>
                    setForm({ ...form, durationMinutes: e.target.value })
                  }
                  className="w-full h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[#233b66] focus:outline-none focus:ring-1 focus:ring-[#233b66] shadow-sm"
                >
                  <option value="15">15 Minutes</option>
                  <option value="30">30 Minutes</option>
                  <option value="45">45 Minutes</option>
                  <option value="60">1 Hour</option>
                  <option value="90">1.5 Hours</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Location / Video Link
                </label>
                <input
                  type="text"
                  placeholder="e.g. Sales Office Conference Room B or https://zoom.us/j/123456"
                  value={form.location}
                  onChange={(e) =>
                    setForm({ ...form, location: e.target.value })
                  }
                  className="w-full h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[#233b66] focus:outline-none focus:ring-1 focus:ring-[#233b66] shadow-sm"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Agenda & Meeting Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="Discussion points, contract terms to cover, client questions..."
                  value={form.agenda}
                  onChange={(e) =>
                    setForm({ ...form, agenda: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-slate-900 focus:border-[#233b66] focus:outline-none focus:ring-1 focus:ring-[#233b66] shadow-sm"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-3 border-t border-primary/20 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowForm(false)}
                className="border-slate-300 text-slate-700 hover:bg-slate-100 text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="font-medium text-xs shadow-sm"
              >
                {saving ? "Scheduling…" : "Save & Book Meeting"}
              </Button>
            </div>
          </form>
        )}

        {error && (
          <p className="mt-4 rounded-lg border border-destructive/20 bg-destructive/10 px-4 py-3 text-xs font-medium text-destructive">
            {error}
          </p>
        )}
      </section>

      {/* Meetings List Table */}
      <section className="rounded-xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-100 bg-slate-50/50 px-5 py-4 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800">
            Scheduled Meetings & Consultations ({meetings.length})
          </h3>
        </div>

        {loading ? (
          <div className="flex h-36 items-center justify-center">
            <p className="text-sm text-slate-500">
              Loading scheduled meetings…
            </p>
          </div>
        ) : meetings.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-8 text-center">
            <div className="rounded-full bg-slate-50 p-4 border border-slate-100 mb-2">
              <CalendarDays className="size-6 text-slate-400" />
            </div>
            <p className="text-sm font-semibold text-slate-800">
              {t("meetings.noMeetingsFound")}
            </p>
            <p className="text-xs text-slate-500 max-w-sm mt-1">
              {t("meetings.subtitle")}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">{t("meetings.meetingTitle")}</th>
                  <th className="px-5 py-3">{t("meetings.attendees")}</th>
                  <th className="px-5 py-3">{t("calls.callType")}</th>
                  <th className="px-5 py-3">{t("meetings.meetingDate")}</th>
                  <th className="px-5 py-3">{t("meetings.location")}</th>
                  <th className="px-5 py-3">{t("dashboard.status")}</th>
                  <th className="px-5 py-3 text-right">{t("actions.status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {meetings.map((meeting) => {
                  const person = meeting.customer ?? meeting.lead;
                  const isCustomer = Boolean(meeting.customer);
                  const TypeIcon =
                    meetingTypeIcons[meeting.meetingType] ?? Building;

                  return (
                    <tr
                      key={meeting.id}
                      className="hover:bg-slate-50/60 transition-colors"
                    >
                      <td className="px-5 py-3 font-semibold text-slate-800">
                        {meeting.title}
                      </td>

                      <td className="px-5 py-3 font-medium">
                        {person ? (
                          isCustomer ? (
                            <Link
                              href={`/customers/${person.id}`}
                              className="font-semibold text-[#233b66] hover:underline inline-flex items-center gap-1.5"
                            >
                              <User className="size-3.5 text-[#233b66]" />
                              {person.firstName} {person.lastName}
                            </Link>
                          ) : (
                            <span className="font-semibold text-slate-800 inline-flex items-center gap-1.5">
                              <User className="size-3.5 text-slate-400" />
                              {person.firstName} {person.lastName}{" "}
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500 border border-slate-200">
                                Lead
                              </span>
                            </span>
                          )
                        ) : (
                          "—"
                        )}
                      </td>

                      <td className="px-5 py-3">
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700 border border-slate-200">
                          <TypeIcon className="size-3 text-[#233b66]" />
                          {meetingTypeLabels[meeting.meetingType] ??
                            meeting.meetingType}
                        </span>
                      </td>

                      <td className="px-5 py-3 text-slate-600 font-medium">
                        {(() => {
                          const dt = fmtDateTime(meeting.date);
                          return (
                            <div className="flex flex-col gap-0.5">
                              <span className="font-semibold text-slate-900">{dt.gc}</span>
                              {dt.ecText && (
                                <span className="text-[10px] font-bold text-info-strong bg-info/10 px-1.5 py-0.2 rounded w-fit border border-info/20">
                                  🇪🇹 {dt.ecText}
                                </span>
                              )}
                              <span className="text-[10px] text-slate-400 font-normal">
                                {meeting.durationMinutes} mins duration
                              </span>
                            </div>
                          );
                        })()}
                      </td>

                      <td className="px-5 py-3 text-slate-600">
                        {meeting.location ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-700 truncate max-w-[180px]">
                            <MapPin className="size-3 text-slate-400" />
                            {meeting.location}
                          </span>
                        ) : (
                          <span className="text-slate-400 italic">
                            Office / TBD
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-3">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border",
                            statusClass[meeting.status] ??
                              "bg-slate-100 text-slate-700 border-slate-200",
                          )}
                        >
                          {meeting.status === "COMPLETED" && (
                            <CheckCircle2 className="size-3" />
                          )}
                          {meeting.status === "SCHEDULED" && (
                            <Clock className="size-3" />
                          )}
                          {meeting.status === "CANCELLED" && (
                            <XCircle className="size-3" />
                          )}
                          {meeting.status === "NO_SHOW" && (
                            <AlertTriangle className="size-3" />
                          )}
                          {meeting.status.replace(/_/g, " ")}
                        </span>
                      </td>

                      <td className="px-5 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {meeting.status === "SCHEDULED" && (
                            <>
                              <Button
                                size="xs"
                                onClick={() =>
                                  changeStatus(meeting.id, "COMPLETED")
                                }
                                className="h-7 text-[11px] px-2"
                              >
                                Complete
                              </Button>
                              <Button
                                size="xs"
                                variant="outline"
                                onClick={() =>
                                  changeStatus(meeting.id, "NO_SHOW")
                                }
                                className="border-warning/30 text-warning-strong hover:bg-warning/10 h-7 text-[11px] px-2"
                              >
                                No-show
                              </Button>
                            </>
                          )}

                          <button
                            type="button"
                            onClick={() => handleDelete(meeting.id)}
                            className="rounded p-1.5 text-slate-400 hover:bg-destructive/10 hover:text-destructive transition-colors"
                            title="Delete meeting"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
