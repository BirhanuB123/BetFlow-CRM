"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  CircleDollarSign,
  Loader2,
  Phone,
  Search,
  ShieldAlert,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";

import { useDebounce } from "@/hooks/use-debounce";
import { apiFetch, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/language-context";
import type {
  SearchResponse,
  SearchResult,
  SearchResultKind,
} from "@betflow/shared";

const KIND_ICON: Record<SearchResultKind, typeof UserRound> = {
  LEAD: UserRound,
  CUSTOMER: UsersRound,
  DEAL: CircleDollarSign,
  UNIT: Building2,
};

const KIND_LABEL_KEY: Record<SearchResultKind, string> = {
  LEAD: "palette.kindLead",
  CUSTOMER: "palette.kindCustomer",
  DEAL: "palette.kindDeal",
  UNIT: "palette.kindUnit",
};

const MIN_QUERY = 2;

type Props = {
  open: boolean;
  onClose: () => void;
  /** Opens the record drawer instead of navigating, when the host supports it. */
  onSelectRecord?: (result: SearchResult) => void;
};

/**
 * Cross-module search over leads, customers, deals and units.
 *
 * Results come from a permission-aware API, so the palette can only ever show
 * records the signed-in user is allowed to open. Phone queries match whichever
 * way an Ethiopian number was typed — `09…`, `07…` or `+251…`.
 */
export function CommandPalette({ open, onClose, onSelectRecord }: Props) {
  const { t } = useTranslation();
  const router = useRouter();
  const labelId = useId();

  const [query, setQuery] = useState("");
  const debounced = useDebounce(query, 220);
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  /** Guards against an older in-flight response overwriting a newer one. */
  const requestSeq = useRef(0);

  const results = useMemo(() => response?.results ?? [], [response]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setResponse(null);
      setError(null);
      setActiveIndex(0);
      return;
    }
    inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const term = debounced.trim();
    if (term.length < MIN_QUERY) {
      setResponse(null);
      setError(null);
      setLoading(false);
      return;
    }

    const seq = ++requestSeq.current;
    setLoading(true);
    setError(null);

    apiFetch<SearchResponse>(
      `/workspace/search?q=${encodeURIComponent(term)}`,
      { suppressAuthRedirect: true },
    )
      .then((data) => {
        if (seq !== requestSeq.current) return;
        setResponse(data);
        setActiveIndex(0);
      })
      .catch((err: unknown) => {
        if (seq !== requestSeq.current) return;
        setResponse(null);
        setError(
          err instanceof ApiError && err.isForbidden
            ? t("palette.forbidden")
            : err instanceof Error
              ? err.message
              : t("palette.failed"),
        );
      })
      .finally(() => {
        if (seq === requestSeq.current) setLoading(false);
      });
  }, [debounced, open, t]);

  const choose = useCallback(
    (result: SearchResult) => {
      onClose();
      if (onSelectRecord) {
        onSelectRecord(result);
        return;
      }
      router.push(result.href);
    },
    [onClose, onSelectRecord, router],
  );

  // Roving selection keeps the active row scrolled into view.
  useEffect(() => {
    const node = listRef.current?.querySelector<HTMLElement>(
      `[data-index="${activeIndex}"]`,
    );
    node?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  if (!open) return null;

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }
    if (results.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((i) => (i + 1) % results.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((i) => (i - 1 + results.length) % results.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const chosen = results[activeIndex];
      if (chosen) choose(chosen);
    }
  };

  const term = debounced.trim();
  const showPrompt = term.length < MIN_QUERY;
  const showEmpty = !loading && !error && !showPrompt && results.length === 0;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center bg-slate-900/50 p-0 backdrop-blur-xs sm:p-4 sm:pt-[12vh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelId}
        onKeyDown={onKeyDown}
        className="flex max-h-screen w-full flex-col overflow-hidden border-border bg-card shadow-2xl sm:max-h-[70vh] sm:max-w-xl sm:rounded-xl sm:border"
      >
        <h2 id={labelId} className="sr-only">
          {t("palette.title")}
        </h2>

        <div className="flex items-center gap-2 border-b border-border px-3.5 py-3">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("palette.placeholder")}
            aria-label={t("palette.title")}
            aria-autocomplete="list"
            aria-controls={`${labelId}-results`}
            aria-activedescendant={
              results[activeIndex] ? `${labelId}-opt-${activeIndex}` : undefined
            }
            className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
          />
          {loading && (
            <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" aria-hidden />
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="rounded-lg p-1 text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {error && (
            <p
              role="alert"
              className="m-3 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-xs font-semibold text-destructive"
            >
              {error}
            </p>
          )}

          {showPrompt && !error && (
            <p className="px-4 py-8 text-center text-xs text-muted-foreground">
              {t("palette.prompt")}
            </p>
          )}

          {showEmpty && (
            <p className="px-4 py-8 text-center text-xs text-muted-foreground">
              {t("palette.noResults")} “{term}”
            </p>
          )}

          {results.length > 0 && (
            <ul
              ref={listRef}
              id={`${labelId}-results`}
              role="listbox"
              aria-label={t("palette.title")}
              className="py-1"
            >
              {results.map((result, index) => {
                const Icon = KIND_ICON[result.kind];
                const active = index === activeIndex;
                return (
                  <li key={result.id} role="presentation">
                    <button
                      id={`${labelId}-opt-${index}`}
                      data-index={index}
                      role="option"
                      aria-selected={active}
                      type="button"
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => choose(result)}
                      className={cn(
                        "flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left transition-colors duration-150",
                        active ? "bg-primary/10" : "hover:bg-muted",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-7 shrink-0 items-center justify-center rounded-lg",
                          active
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground",
                        )}
                        aria-hidden
                      >
                        <Icon className="size-3.5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-bold text-foreground">
                            {result.title}
                          </span>
                          <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                            {t(KIND_LABEL_KEY[result.kind])}
                          </span>
                        </span>
                        {(result.subtitle || result.matchedValue) && (
                          <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                            {result.matchedValue ? (
                              <>
                                <Phone className="size-3 shrink-0" aria-hidden />
                                <span className="truncate font-mono">
                                  {result.matchedValue}
                                </span>
                              </>
                            ) : (
                              <span className="truncate">{result.subtitle}</span>
                            )}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {response && response.deniedKinds.length > 0 && (
            <p className="flex items-center gap-1.5 border-t border-border px-3.5 py-2 text-xs font-medium text-muted-foreground">
              <ShieldAlert className="size-3 shrink-0" aria-hidden />
              {t("palette.deniedKinds")}:{" "}
              {response.deniedKinds
                .map((kind) => t(KIND_LABEL_KEY[kind]))
                .join(", ")}
            </p>
          )}
        </div>

        <div className="hidden items-center justify-between border-t border-border bg-muted px-3.5 py-2 text-xs font-medium text-muted-foreground sm:flex">
          <span className="flex items-center gap-2">
            <Key>↑</Key>
            <Key>↓</Key>
            {t("palette.hintNavigate")}
          </span>
          <span className="flex items-center gap-2">
            <Key>↵</Key>
            {t("palette.hintOpen")}
            <Key>esc</Key>
            {t("palette.hintClose")}
          </span>
        </div>
      </div>
    </div>
  );
}

function Key({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="rounded border border-border bg-card px-1 font-mono text-xs text-muted-foreground">
      {children}
    </kbd>
  );
}
