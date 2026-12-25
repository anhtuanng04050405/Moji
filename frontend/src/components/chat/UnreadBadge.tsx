import { cn } from "@/lib/utils";

export interface UnreadBadgeProps {
  count: number;
  className?: string;
}

export function UnreadBadge({ count, className }: UnreadBadgeProps) {
  if (!Number.isFinite(count) || count <= 0) {
    return null;
  }

  const displayCount = count > 99 ? "99+" : String(Math.floor(count));

  return (
    <span
      aria-label={`${displayCount} tin nhắn chưa đọc`}
      className={cn(
        "bg-gradient-purple text-primary-foreground inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] leading-none font-semibold tabular-nums shadow-xs",
        className
      )}
    >
      {displayCount}
    </span>
  );
}

export default UnreadBadge;
