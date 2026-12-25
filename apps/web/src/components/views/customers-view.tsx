"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import {
  Plus,
  Trash2,
  Pencil,
  X,
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Filter,
  RotateCcw,
  Mail,
  Phone,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { SmartListBar } from "@/components/workspace/smart-list-bar";
import { NextActionCell } from "@/components/workspace/next-action-cell";
import {
  NextActionModal,
  type NextActionTarget,
} from "@/components/workspace/next-action-modal";
import {
  RecordDrawer,
  type DrawerRecord,
} from "@/components/workspace/record-drawer";
import { DuplicateWarning } from "@/components/workspace/duplicate-warning";
import { useDebounce } from "@/hooks/use-debounce";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/language-context";
import type {
  ApiCustomer,
  NewCustomer,
  NextAction,
  PaginatedResponse,
  SavedFilterCriteria,
  SavedFilterSummary,
  SmartListKey,
  SmartListsResponse,
} from "@betflow/shared";

/** Rows per page for the server-side contact list. */
const CUSTOMERS_PAGE_SIZE = 25;

const EMPTY_FORM: NewCustomer = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
};

// Interactive Sidebar Accordion Component
function FilterAccordion({
  title,
  items,
  defaultOpen = false,
  selectedFilters,
  onToggleFilter,
  filterSearch,
}: {
  title: string;
  items: string[];
  defaultOpen?: boolean;
  selectedFilters: Set<string>;
  onToggleFilter: (item: string) => void;
  filterSearch: string;
}) {
  const [open, setOpen] = useState(defaultOpen);

  const filteredItems = useMemo(() => {
    if (!filterSearch.trim()) return items;
    return items.filter((item) =>
      item.toLowerCase().includes(filterSearch.trim().toLowerCase()),
    );
  }, [items, filterSearch]);

  useEffect(() => {
    if (filterSearch.trim() && filteredItems.length > 0) {
      setOpen(true);
    }
  }, [filterSearch, filteredItems.length]);

  if (filterSearch.trim() && filteredItems.length === 0) {
    return null;
  }

  const selectedCount = items.filter((item) =>
    selectedFilters.has(item),
  ).length;

  return (
    <div className="border-b border-zinc-100 last:border-0">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between px-4 py-2.5 text-sm font-semibold text-zinc-800 hover:bg-zinc-100 transition-colors"
      >
        <div className="flex items-center gap-2">
          {open ? (
            <ChevronDown className="size-4 text-zinc-500" />
          ) : (
            <ChevronRight className="size-4 text-zinc-500" />
          )}
          <span>{title}</span>
        </div>
        {selectedCount > 0 && (
          <span className="size-5 rounded-full bg-primary text-white text-[11px] font-bold flex items-center justify-center">
            {selectedCount}
          </span>
        )}
      </button>
      {open && (
        <div className="px-4 pb-3 pt-1 space-y-1">
          {filteredItems.map((item) => {
            const isChecked = selectedFilters.has(item);
            return (
              <label
                key={item}
                className={cn(
                  "flex items-center gap-2.5 cursor-pointer group rounded px-2 py-1.5 transition-colors select-none",
                  isChecked ? "bg-primary/10" : "hover:bg-zinc-100/70",
                )}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => onToggleFilter(item)}
                  className="rounded border-zinc-300 text-primary focus:ring-primary size-3.5 cursor-pointer accent-primary"
                />
                <span
                  className={cn(
                    "text-[13px] transition-colors",
                    isChecked
                      ? "text-primary font-medium"
                      : "text-zinc-600 group-hover:text-zinc-900",
                  )}
                >
                  {item}
                </span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function CustomersView() {
  const { t } = useTranslation();
  const [customers, setCustomers] = useState<ApiCustomer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<NewCustomer>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  // Filter state
  const [selectedFilters, setSelectedFilters] = useState<Set<string>>(
    new Set(),
  );
  const [filterSearch, setFilterSearch] = useState("");
  const [showSidebar, setShowSidebar] = useState(true);
  const [editingCustomer, setEditingCustomer] = useState<ApiCustomer | null>(null);
  const [editCustomerForm, setEditCustomerForm] = useState<NewCustomer>(EMPTY_FORM);

  // Row selection state
  const [selectedRowIds, setSelectedRowIds] = useState<Set<string>>(new Set());

  // Server-side paging and smart lists.
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [smartLists, setSmartLists] = useState<SmartListsResponse | null>(null);
  const [activeSmartList, setActiveSmartList] = useState<SmartListKey | null>(
    null,
  );
  const [activeSavedFilterId, setActiveSavedFilterId] = useState<string | null>(
    null,
  );
  const [smartListsLoading, setSmartListsLoading] = useState(false);
  const [nextActionTarget, setNextActionTarget] =
    useState<NextActionTarget | null>(null);
  const [drawerRecord, setDrawerRecord] = useState<DrawerRecord | null>(null);

  const debouncedFilterSearch = useDebounce(filterSearch, 300);

  const query = useMemo(() => {
    const params = new URLSearchParams();
    params.set("page", String(page + 1));
    params.set("limit", String(CUSTOMERS_PAGE_SIZE));
    if (debouncedFilterSearch.trim()) {
      params.set("q", debouncedFilterSearch.trim());
    }
    if (activeSmartList) params.set("smartList", activeSmartList);
    return params.toString();
  }, [page, debouncedFilterSearch, activeSmartList]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<PaginatedResponse<ApiCustomer>>(
        `/customers?${query}`,
      );
      setCustomers(res.data);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load contacts");
    } finally {
      setLoading(false);
    }
  }, [query]);

  const loadSmartLists = useCallback(async () => {
    setSmartListsLoading(true);
    try {
      setSmartLists(
        await apiFetch<SmartListsResponse>("/customers/smart-lists"),
      );
    } catch {
      // Counts are a convenience; the table still works without them.
      setSmartLists(null);
    } finally {
      setSmartListsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void loadSmartLists();
  }, [loadSmartLists]);

  useEffect(() => {
    setPage(0);
  }, [debouncedFilterSearch, activeSmartList]);

  const currentCriteria = useMemo<SavedFilterCriteria | null>(() => {
    const criteria: SavedFilterCriteria = {};
    if (debouncedFilterSearch.trim()) criteria.q = debouncedFilterSearch.trim();
    if (activeSmartList) criteria.smartList = activeSmartList;
    return Object.keys(criteria).length > 0 ? criteria : null;
  }, [debouncedFilterSearch, activeSmartList]);

  const saveCurrentView = async (name: string) => {
    if (!currentCriteria) return;
    try {
      await apiFetch<SavedFilterSummary>("/workspace/saved-filters", {
        method: "POST",
        body: JSON.stringify({
          name,
          entityType: "Customer",
          criteria: currentCriteria,
        }),
      });
      await loadSmartLists();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t("smartLists.savedFailed"),
      );
    }
  };

  const deleteSavedView = async (filter: SavedFilterSummary) => {
    try {
      await apiFetch(`/workspace/saved-filters/${filter.id}`, {
        method: "DELETE",
      });
      if (activeSavedFilterId === filter.id) {
        setActiveSavedFilterId(null);
        setActiveSmartList(null);
      }
      await loadSmartLists();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t("smartLists.savedFailed"),
      );
    }
  };

  const applySavedFilter = (filter: SavedFilterSummary) => {
    setActiveSavedFilterId(filter.id);
    setActiveSmartList(filter.criteria.smartList ?? null);
    setFilterSearch(filter.criteria.q ?? "");
  };

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await apiFetch<ApiCustomer>("/customers", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setForm(EMPTY_FORM);
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create contact");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!window.confirm("Are you sure you want to delete this contact?"))
      return;
    setError(null);
    try {
      await apiFetch(`/customers/${id}`, { method: "DELETE" });
      setCustomers((prev) => prev.filter((c) => c.id !== id));
      setSelectedRowIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete contact");
      await load();
    }
  };

  const handleToggleFilter = (item: string) => {
    setSelectedFilters((prev) => {
      const next = new Set(prev);
      if (next.has(item)) {
        next.delete(item);
      } else {
        next.add(item);
      }
      return next;
    });
  };

  const clearAllFilters = () => {
    setSelectedFilters(new Set());
    setFilterSearch("");
  };

  /**
   * Text search and smart lists are applied by the API; the sidebar checkbox
   * filters below still narrow the fetched page only. They test fields already
   * present on each row ("has an email", "has deals"), so they are refinements
   * of the current page rather than a full-table query.
   */
  const filteredCustomers = useMemo(() => {
    return customers.filter((customer) => {
      if (selectedFilters.size > 0) {
        for (const filterItem of selectedFilters) {
          switch (filterItem) {
            case "Email":
              if (!customer.email) return false;
              break;
            case "Phone":
            case "Mobile":
              if (!customer.phone) return false;
              break;
            case "First Name":
              if (!customer.firstName) return false;
              break;
            case "Last Name":
              if (!customer.lastName) return false;
              break;
            case "Deals":
            case "Deal Contact Role (Contact Roles)":
              if ((customer._count?.deals ?? 0) === 0) return false;
              break;
            case "Contracts":
              if ((customer._count?.contracts ?? 0) === 0) return false;
              break;
            case "Reservations":
              if ((customer._count?.reservations ?? 0) === 0) return false;
              break;
            default:
              break;
          }
        }
      }

      return true;
    });
  }, [customers, selectedFilters]);

  // Row selection logic
  const allRowsSelected =
    filteredCustomers.length > 0 &&
    filteredCustomers.every((c) => selectedRowIds.has(c.id));

  const toggleSelectAllRows = () => {
    if (allRowsSelected) {
      setSelectedRowIds(new Set());
    } else {
      setSelectedRowIds(new Set(filteredCustomers.map((c) => c.id)));
    }
  };

  const toggleSelectRow = (id: string) => {
    setSelectedRowIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulkDelete = async () => {
    if (selectedRowIds.size === 0) return;
    const count = selectedRowIds.size;
    if (
      !window.confirm(
        `Are you sure you want to delete ${count} selected contact(s)?`,
      )
    )
      return;
    setError(null);
    const ids = Array.from(selectedRowIds);
    try {
      await Promise.all(
        ids.map((id) =>
          apiFetch(`/customers/${id}`, { method: "DELETE" }).catch((err) => {
            console.error(`Failed to delete customer ${id}:`, err);
            return null;
          }),
        ),
      );
      setCustomers((prev) => prev.filter((c) => !selectedRowIds.has(c.id)));
      setSelectedRowIds(new Set());
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to delete selected contacts",
      );
      await load();
    }
  };

  return (
    <div className="space-y-3">
      <NextActionModal
        target={nextActionTarget}
        onClose={() => setNextActionTarget(null)}
        onSaved={() => {
          void load();
          void loadSmartLists();
        }}
      />

      <RecordDrawer
        record={drawerRecord}
        onClose={() => setDrawerRecord(null)}
        onChanged={() => {
          void load();
          void loadSmartLists();
        }}
      />

      {/* Smart lists: built-in views with live server-side counts, plus saved views */}
      {smartLists && (
        <SmartListBar
          lists={smartLists.lists}
          saved={smartLists.saved}
          activeSmartList={activeSmartList}
          activeSavedFilterId={activeSavedFilterId}
          scopedToTeam={smartLists.scopedToTeam}
          loading={smartListsLoading}
          saveableCriteria={currentCriteria}
          onSelectSmartList={(key) => {
            setActiveSmartList(key);
            setActiveSavedFilterId(null);
          }}
          onSelectSavedFilter={applySavedFilter}
          onSaveCurrentView={saveCurrentView}
          onDeleteSavedFilter={deleteSavedView}
        />
      )}

    <div className="flex h-[calc(100vh-210px)] min-h-[500px] gap-0 overflow-hidden rounded-md border border-zinc-200 bg-white shadow-sm">
      {/* Left Pane: Filters Sidebar */}
      {showSidebar && (
        <div className="w-[280px] flex-shrink-0 border-r border-zinc-200 bg-[#f8f9fa] flex flex-col hidden md:flex">
          <div className="p-4 border-b border-zinc-200">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-zinc-800">
                Filter Customers by
                {selectedFilters.size > 0 && (
                  <span className="ml-2 inline-flex items-center justify-center px-2 py-0.5 rounded-full text-xs font-bold bg-primary text-primary-foreground">
                    {selectedFilters.size}
                  </span>
                )}
              </h3>
              {(selectedFilters.size > 0 || filterSearch) && (
                <button
                  onClick={clearAllFilters}
                  className="text-xs font-medium text-[#233b66] hover:text-[#1d3257] flex items-center gap-1"
                  title="Clear all filters"
                >
                  <RotateCcw className="size-3" />
                  Reset
                </button>
              )}
            </div>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 size-4 text-zinc-400" />
              <input
                type="text"
                value={filterSearch}
                onChange={(e) => setFilterSearch(e.target.value)}
                placeholder="Search filters or contacts"
                className="w-full rounded border border-zinc-300 bg-white py-2 pl-9 pr-8 text-[13px] text-zinc-900 placeholder:text-zinc-500 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
              {filterSearch && (
                <button
                  onClick={() => setFilterSearch("")}
                  className="absolute right-2.5 top-2.5 text-zinc-400 hover:text-zinc-600"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
          </div>
          <div className="flex-1 overflow-y-auto custom-scrollbar">
            <FilterAccordion
              title="System Defined Filters"
              defaultOpen={true}
              selectedFilters={selectedFilters}
              onToggleFilter={handleToggleFilter}
              filterSearch={filterSearch}
              items={[
                "Activities",
                "Campaigns",
                "Latest Email Status",
                "Record Action",
                "Related Records Action",
                "Touched Records",
                "Untouched Records",
              ]}
            />
            <FilterAccordion
              title="Filter By Fields"
              selectedFilters={selectedFilters}
              onToggleFilter={handleToggleFilter}
              filterSearch={filterSearch}
              items={[
                "Account Name",
                "Assistant",
                "Asst Phone",
                "Contact Owner",
                "Created By",
                "Created Time",
                "Date of Birth",
                "Department",
                "Email",
                "Email Opt Out",
                "Fax",
                "First Name",
                "Home Phone",
                "Last Activity Time",
                "Last Name",
                "Lead Source",
                "Mailing Address",
                "Mailing Address - City",
                "Mailing Address - Country / Region",
                "Mailing Address - Flat / House No./ Building / Apartment Name",
                "Mailing Address - State / Province",
                "Mailing Address - Street Address",
                "Mailing Address - Zip / Postal Code",
                "Mobile",
                "Modified By",
                "Modified Time",
                "Other Address",
                "Other Address - City",
                "Other Address - Country / Region",
                "Other Address - Flat / House No./ Building / Apartment Name",
                "Other Address - State / Province",
                "Other Address - Street Address",
                "Other Address - Zip / Postal Code",
                "Other Phone",
                "Phone",
                "Reporting To",
                "Salutation",
                "Secondary Email",
                "Skype ID",
                "Title",
                "Twitter",
                "Unsubscribed Mode",
                "Unsubscribed Time",
              ]}
            />
            <FilterAccordion
              title="Filter By Related Modules"
              defaultOpen={true}
              selectedFilters={selectedFilters}
              onToggleFilter={handleToggleFilter}
              filterSearch={filterSearch}
              items={[
                "Calls",
                "Cases",
                "Contacts (Reporting Contacts)",
                "Deal Contact Role (Contact Roles)",
                "Deals",
                "Emails",
                "Invitees (Invited Meetings)",
                "Invoices",
                "Leads (Converted Leads)",
                "Meetings",
                "Notes",
                "Purchase Orders",
                "Quotes",
                "Sales Orders",
                "Tasks",
              ]}
            />
          </div>
        </div>
      )}

      {/* Right Pane: Main Content */}
      <div className="flex-1 flex flex-col min-w-0 bg-white">
        {/* Top Header Row */}
        <div className="flex items-center justify-between border-b border-zinc-200 bg-white px-4 py-3 h-[60px]">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Button
                variant={showSidebar ? "secondary" : "outline"}
                size="sm"
                onClick={() => setShowSidebar(!showSidebar)}
                className="h-8 text-[13px] font-medium border-zinc-300 text-zinc-700 relative"
              >
                <Filter className="size-3.5 mr-1" />
                Filter
                {selectedFilters.size > 0 && (
                  <span className="ml-1.5 px-1.5 py-0.2 bg-primary text-white rounded-full text-[10px] font-bold">
                    {selectedFilters.size}
                  </span>
                )}
              </Button>
              <div className="h-4 w-px bg-zinc-300 mx-1"></div>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 text-[13px] font-medium text-zinc-700"
              >
                All Customers <ChevronDown className="size-3.5 ml-1" />
              </Button>
            </div>

            {selectedRowIds.size > 0 && (
              <div className="flex items-center gap-2 bg-primary/10 border border-primary/20 rounded px-2.5 py-1">
                <span className="text-xs font-semibold text-[#233b66]">
                  {selectedRowIds.size} selected
                </span>
                <button
                  onClick={handleBulkDelete}
                  className="text-xs text-destructive hover:text-destructive font-medium flex items-center gap-1 hover:underline ml-2"
                >
                  <Trash2 className="size-3" />
                  Delete
                </button>
              </div>
            )}
          </div>
          <Button
            onClick={() => setShowForm((value) => !value)}
            size="sm"
            className="h-8 rounded shadow-sm text-[13px] px-4 font-medium"
          >
            <Plus className="size-3.5 mr-1" />
            {showForm ? t("actions.cancel") : t("customers.newCustomer")}
          </Button>
        </div>

        {/* Active Filter Chips */}
        {selectedFilters.size > 0 && (
          <div className="flex items-center flex-wrap gap-2 px-4 py-2 bg-primary/5 border-b border-zinc-200 text-xs">
            <span className="font-semibold text-zinc-600">
              {t("customers.filterTitle")}:
            </span>
            {Array.from(selectedFilters).map((item) => (
              <span
                key={item}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-medium bg-primary/10 text-primary border border-primary/20"
              >
                {item}
                <button
                  onClick={() => handleToggleFilter(item)}
                  className="hover:bg-primary/20 rounded-full p-0.5 transition-colors text-primary"
                >
                  <X className="size-3" />
                </button>
              </span>
            ))}
            <button
              onClick={clearAllFilters}
              className="text-primary hover:text-primary font-semibold ml-2 underline underline-offset-2"
            >
              {t("actions.reset")} ({selectedFilters.size})
            </button>
          </div>
        )}

        {/* Creation Form */}
        {showForm && (
          <form
            onSubmit={handleCreate}
            className="grid gap-3 border-b border-zinc-200 bg-primary/10 p-4 sm:grid-cols-4"
          >
            <input
              required
              value={form.firstName}
              onChange={(e) =>
                setForm({ ...form, firstName: e.target.value })
              }
              placeholder={t("auth.firstName")}
              className="h-9 rounded border border-zinc-300 bg-white px-3 text-[13px] shadow-sm"
            />
            <input
              required
              value={form.lastName}
              onChange={(e) => setForm({ ...form, lastName: e.target.value })}
              placeholder={t("auth.lastName")}
              className="h-9 rounded border border-zinc-300 bg-white px-3 text-[13px] shadow-sm"
            />
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder={t("customers.email")}
              className="h-9 rounded border border-zinc-300 bg-white px-3 text-[13px] shadow-sm"
            />
            <div>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder={t("customers.phone")}
                className="h-9 w-full rounded border border-zinc-300 bg-white px-3 text-[13px] shadow-sm"
              />
              <DuplicateWarning phone={form.phone ?? ""} className="mt-1.5" />
            </div>
            <div className="sm:col-span-4 flex justify-end">
              <Button
                type="submit"
                disabled={saving}
                size="sm"
                className=""
              >
                {saving ? t("actions.save") + "..." : t("actions.save")}
              </Button>
            </div>
          </form>
        )}

        {error && (
          <p className="border-b border-zinc-200 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </p>
        )}

        {/* Data Table */}
        <div className="flex-1 overflow-auto custom-scrollbar">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <p className="text-sm text-zinc-500">Loading contacts…</p>
            </div>
          ) : filteredCustomers.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center p-8">
              <div className="rounded-full bg-zinc-50 p-4 mb-3 border border-zinc-100">
                <Search className="size-6 text-zinc-300" />
              </div>
              <h3 className="text-[15px] font-semibold text-zinc-900">
                {t("customers.noCustomersFound")}
              </h3>
              <p className="text-[13px] text-zinc-500 mt-1 max-w-sm">
                {t("customers.subtitle")}
              </p>
              {(selectedFilters.size > 0 || filterSearch) && (
                <Button
                  onClick={clearAllFilters}
                  variant="outline"
                  size="sm"
                  className="mt-4 border-primary/20 text-primary hover:bg-primary/10"
                >
                  {t("actions.reset")}
                </Button>
              )}
            </div>
          ) : (
            <>
              {/* Desktop Table (md and above) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-[13px] whitespace-nowrap">
                  <thead className="bg-[#f8f9fa] text-zinc-700 font-semibold sticky top-0 border-b border-zinc-200 shadow-sm z-10">
                    <tr>
                      <th className="px-4 py-2.5 w-10 text-center">
                        <input
                          type="checkbox"
                          checked={allRowsSelected}
                          onChange={toggleSelectAllRows}
                          className="rounded border-zinc-300 text-primary focus:ring-primary size-3.5 cursor-pointer accent-primary"
                        />
                      </th>
                      <th className="px-4 py-2.5">
                        <div className="flex items-center group cursor-pointer hover:text-primary">
                          {t("customers.customerName")}{" "}
                          <span className="text-zinc-300 ml-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                            ↓
                          </span>
                        </div>
                      </th>
                      <th className="px-4 py-2.5">{t("dashboard.company")}</th>
                      <th className="px-4 py-2.5">{t("customers.email")}</th>
                      <th className="px-4 py-2.5">{t("customers.phone")}</th>
                      <th className="px-4 py-2.5">
                        {t("workspace.nextAction")}
                      </th>
                      <th className="px-4 py-2.5">{t("dashboard.assignee")}</th>
                      <th className="px-4 py-2.5 w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {filteredCustomers.map((customer) => {
                      const isSelected = selectedRowIds.has(customer.id);
                      return (
                        <tr
                          key={customer.id}
                          className={cn(
                            "transition-colors group cursor-pointer",
                            isSelected ? "bg-primary/5" : "hover:bg-[#f8f9fa]",
                          )}
                        >
                          <td className="px-4 py-2.5 text-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectRow(customer.id)}
                              className={cn(
                                "rounded border-zinc-300 text-primary focus:ring-primary size-3.5 cursor-pointer accent-primary transition-opacity",
                                isSelected
                                  ? "opacity-100"
                                  : "opacity-0 group-hover:opacity-100",
                              )}
                            />
                          </td>
                          <td className="px-4 py-2.5">
                            {/* Opens the side panel rather than navigating, so
                                the list keeps its page and filters. */}
                            <button
                              type="button"
                              onClick={() =>
                                setDrawerRecord({
                                  entityType: "Customer",
                                  entityId: customer.id,
                                  name: `${customer.firstName} ${customer.lastName}`.trim(),
                                  subtitle: customer.account?.name ?? null,
                                  phone: customer.phone,
                                  email: customer.email,
                                  nextAction: (
                                    customer as {
                                      nextAction?: NextAction | null;
                                    }
                                  ).nextAction,
                                  href: `/customers/${customer.id}`,
                                })
                              }
                              className="inline-flex items-center gap-1.5 rounded font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
                            >
                              <span className="size-6 rounded-full bg-primary/10 border border-primary/10 flex items-center justify-center text-primary text-[10px] font-bold">
                                {customer.firstName[0]}
                                {customer.lastName[0]}
                              </span>
                              {customer.firstName} {customer.lastName}
                            </button>
                          </td>
                          <td className="px-4 py-2.5 text-zinc-700">
                            BetFlow Deals
                          </td>
                          <td className="px-4 py-2.5 text-zinc-600">
                            {customer.email ?? "—"}
                          </td>
                          <td className="px-4 py-2.5 text-zinc-600">
                            {customer.phone ?? "—"}
                          </td>
                          <td className="px-4 py-2.5">
                            <NextActionCell
                              nextAction={
                                (customer as { nextAction?: NextAction | null })
                                  .nextAction
                              }
                              onSchedule={() =>
                                setNextActionTarget({
                                  entityType: "Customer",
                                  entityId: customer.id,
                                  contactName:
                                    `${customer.firstName} ${customer.lastName}`.trim(),
                                })
                              }
                            />
                          </td>
                          <td className="px-4 py-2.5 text-zinc-700 flex items-center gap-1.5">
                            <div className="size-5 rounded-full bg-zinc-200 flex items-center justify-center text-zinc-600 text-[9px] font-bold overflow-hidden">
                              BB
                            </div>
                            Birhanu Baynesagn
                          </td>
                          <td className="px-4 py-2.5 text-right opacity-0 group-hover:opacity-100 transition-opacity">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={(e) => {
                                 e.preventDefault();
                                  e.stopPropagation();
                                  setEditingCustomer(customer);
                                  setEditCustomerForm({
                                    firstName: customer.firstName,
                                    lastName: customer.lastName,
                                    email: customer.email || "",
                                    phone: customer.phone || "",
                                  });
                                }}
                                className="p-1 text-zinc-400 hover:text-primary hover:bg-primary/10 rounded transition-colors"
                                title={t("customers.editCustomer")}
                              >
                                <Pencil className="size-3.5" />
                              </button>
                              <button
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  handleDelete(customer.id);
                                }}
                                className="p-1 text-zinc-400 hover:text-destructive hover:bg-destructive/10 rounded transition-colors"
                                title={t("customers.deleteCustomer")}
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

              {/* Mobile Card List (below md) */}
              <div className="block md:hidden p-3 space-y-3">
                {filteredCustomers.map((customer) => {
                  const isSelected = selectedRowIds.has(customer.id);
                  return (
                    <div
                      key={customer.id}
                      className={cn(
                        "rounded-xl border border-zinc-200/90 bg-white p-3.5 shadow-2xs space-y-2.5 transition-all",
                        isSelected && "border-primary/40 bg-primary/5",
                      )}
                    >
                      {/* Top Header: Avatar, Name, Checkbox, Actions */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectRow(customer.id)}
                            className="rounded border-zinc-300 text-primary focus:ring-primary size-4 cursor-pointer accent-primary shrink-0"
                          />
                          <Link
                            href={`/customers/${customer.id}`}
                            className="font-bold text-zinc-900 hover:text-primary transition-colors flex items-center gap-2 min-w-0"
                          >
                            <div className="size-8 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary text-xs font-bold shrink-0">
                              {customer.firstName[0]}
                              {customer.lastName[0]}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-zinc-900 leading-tight">
                                {customer.firstName} {customer.lastName}
                              </p>
                              <span className="text-[11px] text-zinc-400 font-medium">
                                BetFlow Deals
                              </span>
                            </div>
                          </Link>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setEditingCustomer(customer);
                              setEditCustomerForm({
                                firstName: customer.firstName,
                                lastName: customer.lastName,
                                email: customer.email || "",
                                phone: customer.phone || "",
                              });
                            }}
                            className="p-1.5 text-zinc-400 hover:text-primary hover:bg-primary/10 rounded-lg transition-colors"
                            title={t("customers.editCustomer")}
                          >
                            <Pencil className="size-3.5" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleDelete(customer.id);
                            }}
                            className="p-1.5 text-zinc-400 hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                            title={t("customers.deleteCustomer")}
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Contact Channels */}
                      <div className="grid grid-cols-1 gap-1.5 pt-1 text-xs text-zinc-600">
                        {customer.phone && (
                          <div className="flex items-center gap-2 text-zinc-600">
                            <Phone className="size-3.5 text-zinc-400 shrink-0" />
                            <a
                              href={`tel:${customer.phone}`}
                              className="font-mono text-zinc-700 hover:text-primary hover:underline text-xs"
                            >
                              {customer.phone}
                            </a>
                          </div>
                        )}
                        {customer.email && (
                          <div className="flex items-center gap-2 text-zinc-600 truncate">
                            <Mail className="size-3.5 text-zinc-400 shrink-0" />
                            <a
                              href={`mailto:${customer.email}`}
                              className="truncate text-zinc-700 hover:text-primary hover:underline text-xs"
                            >
                              {customer.email}
                            </a>
                          </div>
                        )}
                      </div>

                      {/* Bottom Footer: Assignee */}
                      <div className="flex items-center justify-between border-t border-zinc-100 pt-2 text-[11px] text-zinc-500">
                        <span className="font-medium text-zinc-400">
                          {t("dashboard.assignee")}:
                        </span>
                        <div className="flex items-center gap-1.5 text-zinc-700 font-medium">
                          <div className="size-4 rounded-full bg-zinc-200 flex items-center justify-center text-zinc-600 text-[8px] font-bold">
                            BB
                          </div>
                          Birhanu Baynesagn
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Pagination Footer — page and total come from the server */}
        {total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 bg-white px-4 py-2.5 text-xs text-zinc-500">
            <span>
              {total === 0 ? 0 : page * CUSTOMERS_PAGE_SIZE + 1}–
              {Math.min((page + 1) * CUSTOMERS_PAGE_SIZE, total)}{" "}
              <span className="text-muted-foreground">of</span>{" "}
              <span className="font-semibold text-foreground">{total}</span>
              {filteredCustomers.length !== customers.length &&
                ` (${filteredCustomers.length} shown after sidebar filters)`}
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0 || loading}
                aria-label="Previous page"
                className="size-8 p-0"
              >
                <ChevronLeft className="size-4" aria-hidden />
              </Button>
              <span className="px-2 font-medium text-zinc-700 tabular-nums">
                {page + 1} / {Math.max(1, Math.ceil(total / CUSTOMERS_PAGE_SIZE))}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => p + 1)}
                disabled={
                  loading ||
                  (page + 1) * CUSTOMERS_PAGE_SIZE >= total
                }
                aria-label="Next page"
                className="size-8 p-0"
              >
                <ChevronRight className="size-4" aria-hidden />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Edit Customer Modal */}
      {editingCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-lg border border-zinc-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <h3 className="text-sm font-bold text-zinc-900">{t("customers.editCustomer")}</h3>
              <button
                onClick={() => setEditingCustomer(null)}
                className="text-zinc-400 hover:text-zinc-600"
              >
                <X className="size-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSaving(true);
                setError(null);
                try {
                  const updated = await apiFetch<ApiCustomer>(`/customers/${editingCustomer.id}`, {
                    method: "PATCH",
                    body: JSON.stringify(editCustomerForm),
                  });
                  setCustomers((prev) =>
                    prev.map((c) => (c.id === editingCustomer.id ? { ...c, ...updated } : c)),
                  );
                  setEditingCustomer(null);
                } catch (err: any) {
                  setError(err instanceof Error ? err.message : "Failed to update contact");
                } finally {
                  setSaving(false);
                }
              }}
              className="space-y-4 text-xs"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-zinc-700 mb-1">{t("auth.firstName")} *</label>
                  <input
                    type="text"
                    required
                    value={editCustomerForm.firstName}
                    onChange={(e) => setEditCustomerForm({ ...editCustomerForm, firstName: e.target.value })}
                    className="w-full h-9 rounded-md border border-zinc-300 px-3 text-xs text-zinc-900 focus:border-primary focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-zinc-700 mb-1">{t("auth.lastName")} *</label>
                  <input
                    type="text"
                    required
                    value={editCustomerForm.lastName}
                    onChange={(e) => setEditCustomerForm({ ...editCustomerForm, lastName: e.target.value })}
                    className="w-full h-9 rounded-md border border-zinc-300 px-3 text-xs text-zinc-900 focus:border-primary focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-zinc-700 mb-1">{t("customers.email")}</label>
                <input
                  type="email"
                  value={editCustomerForm.email || ""}
                  onChange={(e) => setEditCustomerForm({ ...editCustomerForm, email: e.target.value })}
                  className="w-full h-9 rounded-md border border-zinc-300 px-3 text-xs text-zinc-900 focus:border-primary focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-zinc-700 mb-1">{t("customers.phone")}</label>
                <input
                  type="tel"
                  value={editCustomerForm.phone || ""}
                  onChange={(e) => setEditCustomerForm({ ...editCustomerForm, phone: e.target.value })}
                  className="w-full h-9 rounded-md border border-zinc-300 px-3 text-xs text-zinc-900 focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-zinc-100 pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditingCustomer(null)}
                >
                  {t("actions.cancel")}
                </Button>
                <Button
                  type="submit"
                  disabled={saving}
                  size="sm"
                  className=""
                >
                  {saving ? t("actions.save") + "…" : t("actions.save")}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
    </div>
  );
}
