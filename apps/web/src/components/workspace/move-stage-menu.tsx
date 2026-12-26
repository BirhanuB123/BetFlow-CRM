"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronsUpDown, Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/language-context";
import type { DealStage } from "@betflow/shared";

type Props = {
  stages: DealStage[];
  currentStageId: string;
  onMove: (stageId: string) => void;
  busy?: boolean;
  /** Describes which deal is being moved, for screen readers. */
  dealName: string;
  className?: string;
};

/**
 * Explicit stage picker for the Kanban card.
 *
 * Native HTML drag and drop does not fire on touch at all and is awkward from a
 * keyboard, so dragging cannot be the only way to move a deal. This menu is the
 * reliable path: a real button, arrow-key navigation, Enter to choose.
 */
export function MoveStageMenu({
  stages,
  currentStageId,
  onMove,
  busy = false,
  dealName,
  className,
}: Props) {
  const { t } = useTranslation();
  const menuId = useId();
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const current = stages.find((s) => s.id === currentStageId);

  useEffect(() => {
    if (!open) return;
    setActiveIndex(Math.max(0, stages.findIndex((s) => s.id === currentStageId)));

    const onDocDown = (event: MouseEvent) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocDown);
    return () => document.removeEventListener("mousedown", onDocDown);
  }, [open, stages, currentStageId]);

  const choose = (stageId: string) => {
    setOpen(false);
    triggerRef.current?.focus();
    if (stageId !== currentStageId) onMove(stageId);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!open) {
      if (["ArrowDown", "Enter", " "].includes(event.key)) {
        event.preventDefault();
        setOpen(true);
      }
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((i) => (i + 1) % stages.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((i) => (i - 1 + stages.length) % stages.length);
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(stages.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const stage = stages[activeIndex];
      if (stage) choose(stage.id);
    }
  };

  return (
    <div ref={wrapperRef} className={cn("relative", className)}>
      <button
        ref={triggerRef}
        type="button"
        disabled={busy}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`${t("pipeline.moveToStage")}: ${dealName}`}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={onKeyDown}
        className={cn(
          "flex h-7 w-full items-center justify-between gap-1 rounded-md border border-border bg-muted px-2 text-xs font-semibold text-foreground transition-colors duration-150",
          "hover:border-primary/40 hover:text-primary disabled:opacity-60",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1",
        )}
      >
        <span className="min-w-0 truncate">
          {busy ? t("pipeline.moving") : (current?.name ?? t("pipeline.moveToStage"))}
        </span>
        {busy ? (
          <Loader2 className="size-3 shrink-0 animate-spin" aria-hidden />
        ) : (
          <ChevronsUpDown className="size-3 shrink-0 opacity-60" aria-hidden />
        )}
      </button>

      {open && (
        <ul
          id={menuId}
          role="listbox"
          aria-label={t("pipeline.moveToStage")}
          tabIndex={-1}
          onKeyDown={onKeyDown}
          className="absolute left-0 right-0 z-30 mt-1 overflow-hidden rounded-lg border border-border bg-card py-1 shadow-xl"
        >
          {stages.map((stage, index) => {
            const selected = stage.id === currentStageId;
            const active = index === activeIndex;
            return (
              <li key={stage.id} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => choose(stage.id)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-xs font-semibold transition-colors duration-150",
                    active ? "bg-primary/10 text-primary" : "text-foreground",
                  )}
                >
                  <span className="min-w-0 truncate">{stage.name}</span>
                  <span className="flex shrink-0 items-center gap-1">
                    <span className="text-xs font-medium text-muted-foreground">
                      {stage.probability}%
                    </span>
                    {selected && (
                      <Check className="size-3 text-primary" aria-hidden />
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
