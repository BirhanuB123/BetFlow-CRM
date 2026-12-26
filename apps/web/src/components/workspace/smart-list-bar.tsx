"use client";

import { useState } from "react";
import { Bookmark, BookmarkPlus, Loader2, Trash2, Users } from "lucide-react";

import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/language-context";
import type {
  SavedFilterCriteria,
  SavedFilterSummary,
  SmartListKey,
  SmartListSummary,
} from "@betflow/shared";

/** i18n keys for the built-in lists, so labels stay translatable. */
const SMART_LIST_LABEL_KEYS: Record<SmartListKey, string> = {
  NEW_UNCONTACTED: "smartLists.newUncontacted",
  NO_CONTACT_7D: "smartLists.noContact7d",
  VISIT_NO_FOLLOWUP: "smartLists.visitNoFollowUp",
  NO_NEXT_ACTION: "smartLists.noNextAction",
  HOT_DEALS: "smartLists.hotDeals",
};

type Props = {
  lists: SmartListSummary[];
  saved: SavedFilterSummary[];
  activeSmartList: SmartListKey | null;
  activeSavedFilterId: string | null;
  scopedToTeam: boolean;
  /** True while counts are being refreshed. */
  loading?: boolean;
  /** Criteria that "Save this view" would persist; null hides the save action. */
  saveableCriteria: SavedFilterCriteria | null;
  onSelectSmartList: (key: SmartListKey | null) => void;
  onSelectSavedFilter: (filter: SavedFilterSummary) => void;
  onSaveCurrentView: (name: string) => Promise<void>;
  onDeleteSavedFilter: (filter: SavedFilterSummary) => Promise<void>;
};

/**
 * Built-in smart lists with live counts, plus the user's saved views. Counts
 * come from the server for the signed-in user's scope, so an agent's "New and
 * uncontacted" reflects only their own leads.
 */
export function SmartListBar({
  lists,
  saved,
  activeSmartList,
  activeSavedFilterId,
  scopedToTeam,
  loading,
  saveableCriteria,
  onSelectSmartList,
  onSelectSavedFilter,
  onSaveCurrentView,
  onDeleteSavedFilter,
}: Props) {
  const { t } = useTranslation();
  const [savingName, setSavingName] = useState("");
  const [showSave, setShowSave] = useState(false);
  const [busy, setBusy] = useState(false);

  const submitSave = async () => {
    const name = savingName.trim();
    if (!name) return;
    setBusy(true);
    try {
      await onSaveCurrentView(name);
      setSavingName("");
      setShowSave(false);
    } finally {
      setBusy(false);
    }
  };

  const nothingActive = !activeSmartList && !activeSavedFilterId;

  return (
    <div className="rounded-xl border border-border bg-card p-3 shadow-2xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          {scopedToTeam ? (
            <Users className="size-3.5" aria-hidden />
          ) : (
            <Bookmark className="size-3.5" aria-hidden />
          )}
          {scopedToTeam
            ? t("smartLists.teamScope")
            : t("smartLists.myScope")}
          {loading && (
            <Loader2 className="size-3 animate-spin text-muted-foreground" aria-hidden />
          )}
        </span>

        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label={t("smartLists.groupLabel")}
        >
          <Chip
            label={t("smartLists.all")}
            active={nothingActive}
            onClick={() => onSelectSmartList(null)}
          />

          {lists.map((list) => (
            <Chip
              key={list.key}
              label={t(SMART_LIST_LABEL_KEYS[list.key])}
              count={list.count}
              active={activeSmartList === list.key}
              onClick={() => onSelectSmartList(list.key)}
            />
          ))}

          {saved.map((filter) => (
            <Chip
              key={filter.id}
              label={filter.name}
              active={activeSavedFilterId === filter.id}
              shared={filter.isShared}
              onClick={() => onSelectSavedFilter(filter)}
              onDelete={() => onDeleteSavedFilter(filter)}
              deleteLabel={t("smartLists.deleteSaved")}
            />
          ))}
        </div>

        {saveableCriteria && !showSave && (
          <button
            type="button"
            onClick={() => setShowSave(true)}
            className="inline-flex items-center gap-1 rounded-full border border-dashed border-border px-2.5 py-1 text-xs font-semibold text-muted-foreground transition-colors duration-150 hover:border-primary/40 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
          >
            <BookmarkPlus className="size-3.5 shrink-0" aria-hidden />
            {t("smartLists.saveView")}
          </button>
        )}
      </div>

      {showSave && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-border pt-2.5">
          <label className="sr-only" htmlFor="saved-filter-name">
            {t("smartLists.savedViewName")}
          </label>
          <input
            id="saved-filter-name"
            value={savingName}
            onChange={(e) => setSavingName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void submitSave();
              }
              if (e.key === "Escape") setShowSave(false);
            }}
            maxLength={60}
            placeholder={t("smartLists.savedViewName")}
            className="h-8 w-full rounded-lg border border-border bg-card px-2.5 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 sm:w-56"
          />
          <button
            type="button"
            onClick={() => void submitSave()}
            disabled={busy || !savingName.trim()}
            className="inline-flex h-8 items-center gap-1 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground transition-colors duration-150 hover:bg-primary/90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
          >
            {busy && <Loader2 className="size-3 animate-spin" aria-hidden />}
            {t("common.save")}
          </button>
          <button
            type="button"
            onClick={() => setShowSave(false)}
            className="inline-flex h-8 items-center rounded-lg border border-border px-3 text-xs font-semibold text-muted-foreground transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
          >
            {t("common.cancel")}
          </button>
        </div>
      )}
    </div>
  );
}

function Chip({
  label,
  count,
  active,
  shared,
  onClick,
  onDelete,
  deleteLabel,
}: {
  label: string;
  count?: number;
  active: boolean;
  shared?: boolean;
  onClick: () => void;
  onDelete?: () => void;
  deleteLabel?: string;
}) {
  return (
    <span className="inline-flex items-center">
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors duration-150",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1",
          onDelete ? "rounded-r-none border-r-0" : "",
          active
            ? "border-primary bg-primary text-primary-foreground"
            : "border-border bg-muted text-muted-foreground hover:border-primary/40 hover:text-primary",
        )}
      >
        {shared && <Users className="size-3 shrink-0" aria-hidden />}
        <span className="max-w-[160px] truncate">{label}</span>
        {count !== undefined && (
          <span
            className={cn(
              "rounded-full px-1.5 text-xs font-bold tabular-nums",
              active ? "bg-card/20" : "bg-border text-foreground",
            )}
          >
            {count}
          </span>
        )}
      </button>
      {onDelete && (
        <button
          type="button"
          onClick={onDelete}
          aria-label={`${deleteLabel}: ${label}`}
          className={cn(
            "inline-flex items-center rounded-full rounded-l-none border border-l px-1.5 py-1 transition-colors duration-150",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1",
            active
              ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90"
              : "border-border bg-muted text-muted-foreground hover:text-destructive",
          )}
        >
          <Trash2 className="size-3" aria-hidden />
        </button>
      )}
    </span>
  );
}
