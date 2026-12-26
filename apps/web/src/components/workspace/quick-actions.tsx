"use client";

import { MessageCircle, MessageSquare, Phone, Send, SquarePen } from "lucide-react";

import { normalizePhone } from "@betflow/shared";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/language-context";

type Props = {
  phone: string | null | undefined;
  /** Opens the log-outcome prompt. */
  onLogOutcome: () => void;
  /** Pre-filled message body for SMS and WhatsApp. */
  message?: string;
  className?: string;
  /** Compact icon-only buttons, for dense rows. */
  compact?: boolean;
};

/**
 * Call, SMS, Telegram, WhatsApp and Log outcome for one contact.
 *
 * The four channel buttons hand off to an external app. That is a handoff, not
 * evidence the conversation happened, so "Log outcome" is always present and
 * styled as the action that actually records anything — see the brief: opening
 * an external app is not proof of contact.
 */
export function QuickActions({
  phone,
  onLogOutcome,
  message,
  className,
  compact = false,
}: Props) {
  const { t } = useTranslation();

  // Telegram and WhatsApp want digits without the leading plus.
  const normalized = normalizePhone(phone);
  const digits = normalized ? normalized.replace(/^\+/, "") : null;
  const encodedMessage = message ? encodeURIComponent(message) : "";

  const channels = normalized
    ? [
        {
          key: "call",
          href: `tel:${normalized}`,
          icon: Phone,
          label: t("quickActions.call"),
          tone: "hover:border-success/40 hover:text-success-strong",
        },
        {
          key: "sms",
          href: `sms:${normalized}${encodedMessage ? `?body=${encodedMessage}` : ""}`,
          icon: MessageSquare,
          label: t("quickActions.sms"),
          tone: "hover:border-info/40 hover:text-info-strong",
        },
        {
          key: "telegram",
          href: `https://t.me/+${digits}`,
          icon: Send,
          label: t("quickActions.telegram"),
          tone: "hover:border-info/40 hover:text-info-strong",
          external: true,
        },
        {
          key: "whatsapp",
          href: `https://wa.me/${digits}${encodedMessage ? `?text=${encodedMessage}` : ""}`,
          icon: MessageCircle,
          label: t("quickActions.whatsapp"),
          tone: "hover:border-success/40 hover:text-success-strong",
          external: true,
        },
      ]
    : [];

  return (
    <div
      className={cn("flex flex-wrap items-center gap-1.5", className)}
      role="group"
      aria-label={t("quickActions.groupLabel")}
    >
      {channels.map((channel) => {
        const Icon = channel.icon;
        return (
          <a
            key={channel.key}
            href={channel.href}
            {...(channel.external
              ? { target: "_blank", rel: "noopener noreferrer" }
              : {})}
            aria-label={channel.label}
            title={channel.label}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-card text-muted-foreground transition-colors duration-150",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1",
              channel.tone,
              compact ? "size-8" : "h-8 px-2.5",
            )}
          >
            <Icon className="size-3.5 shrink-0" aria-hidden />
            {!compact && (
              <span className="text-xs font-semibold">{channel.label}</span>
            )}
          </a>
        );
      })}

      {!normalized && (
        <span className="text-xs font-medium text-muted-foreground">
          {t("quickActions.noPhone")}
        </span>
      )}

      {/* The only button here that records anything. */}
      <button
        type="button"
        onClick={onLogOutcome}
        className={cn(
          "inline-flex items-center justify-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 font-semibold text-primary transition-colors duration-150 hover:bg-primary/20",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1",
          compact ? "size-8" : "h-8 px-2.5",
        )}
        aria-label={t("quickActions.logOutcome")}
        title={t("quickActions.logOutcomeHint")}
      >
        <SquarePen className="size-3.5 shrink-0" aria-hidden />
        {!compact && (
          <span className="text-xs">{t("quickActions.logOutcome")}</span>
        )}
      </button>
    </div>
  );
}
