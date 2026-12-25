import { cn } from "@/lib/utils";

export interface StatusBadgeProps {
  status: "online" | "offline";
  showLabel?: boolean;
  lastSeenText?: string;
  className?: string;
}

export function StatusBadge({
  status,
  showLabel = false,
  lastSeenText,
  className,
}: StatusBadgeProps) {
  const isOnline = status === "online";
  const label = isOnline ? "Đang hoạt động" : lastSeenText || "Ngoại tuyến";

  return (
    <span
      role="status"
      aria-label={label}
      title={label}
      className={cn("inline-flex items-center gap-1.5", className)}
    >
      <span className="relative flex size-2.5 shrink-0 items-center justify-center">
        {isOnline && (
          <span
            aria-hidden="true"
            className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400/75"
          />
        )}
        <span
          aria-hidden="true"
          className={cn(
            "relative inline-flex size-2.5 rounded-full",
            isOnline
              ? "bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.55)]"
              : "bg-slate-400 dark:bg-slate-500"
          )}
        />
      </span>
      {showLabel && (
        <span
          className={cn(
            "truncate text-xs",
            isOnline
              ? "font-medium text-emerald-600 dark:text-emerald-400"
              : "text-muted-foreground"
          )}
        >
          {label}
        </span>
      )}
    </span>
  );
}

export default StatusBadge;
