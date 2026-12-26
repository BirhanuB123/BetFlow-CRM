"use client";

import React from "react";
import { FolderOpen, Plus } from "lucide-react";

export interface EmptyStateProps {
  title: string;
  description: string;
  actionText?: string;
  onAction?: () => void;
  secondaryActionText?: string;
  onSecondaryAction?: () => void;
  hint?: string;
  icon?: React.ElementType;
}

export function EmptyState({
  title,
  description,
  actionText,
  onAction,
  secondaryActionText,
  onSecondaryAction,
  hint,
  icon: Icon = FolderOpen,
}: EmptyStateProps) {
  return (
    <div className="flex min-h-[220px] w-full flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card p-8 text-center">
      <div className="flex size-14 items-center justify-center rounded-xl bg-brand-50 text-primary">
        <Icon className="size-7" aria-hidden="true" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-foreground">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
        {description}
      </p>
      {hint && (
        <p className="mt-3 rounded-lg border border-warning/20 bg-warning/10 px-3 py-1.5 text-xs font-medium text-warning-strong">
          {hint}
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
        {actionText && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors duration-150 hover:bg-brand-500"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>{actionText}</span>
          </button>
        )}
        {secondaryActionText && onSecondaryAction && (
          <button
            type="button"
            onClick={onSecondaryAction}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors duration-150 hover:bg-brand-50"
          >
            <span>{secondaryActionText}</span>
          </button>
        )}
      </div>
    </div>
  );
}
