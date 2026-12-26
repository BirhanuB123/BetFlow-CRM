import { cn } from "@/lib/utils";

/** First letters of the first two words, e.g. "Abebe Bekele" -> "AB". */
function initialsOf(name: string) {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "?"
  );
}

type AvatarProps = {
  name: string;
  src?: string | null;
  size?: "sm" | "md";
  className?: string;
};

/**
 * Initials on a soft brand ground, or the person's photo when there is one.
 * Decorative: the name it stands for is always rendered beside it, so it is
 * hidden from assistive technology rather than read out twice.
 */
export function Avatar({ name, src, size = "sm", className }: AvatarProps) {
  const box = size === "md" ? "size-9 text-sm" : "size-7 text-xs";

  if (src) {
    return (
      // A plain img: avatars are arbitrary remote URLs and the image loader is
      // not configured for them.
      <img
        src={src}
        alt=""
        aria-hidden="true"
        className={cn("shrink-0 rounded-full object-cover", box, className)}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-brand-50 font-semibold text-primary",
        box,
        className,
      )}
    >
      {initialsOf(name)}
    </span>
  );
}

/** An avatar paired with the name it belongs to — the standard list cell. */
export function AvatarName({
  name,
  src,
  secondary,
  size = "sm",
}: AvatarProps & { secondary?: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <Avatar name={name} src={src} size={size} />
      <span className="min-w-0">
        <span className="block truncate font-medium text-foreground">
          {name}
        </span>
        {secondary ? (
          <span className="block truncate text-xs text-muted-foreground">
            {secondary}
          </span>
        ) : null}
      </span>
    </span>
  );
}
