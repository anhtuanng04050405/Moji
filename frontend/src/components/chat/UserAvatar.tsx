import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { StatusBadge } from "./StatusBadge";

export interface UserAvatarProps {
  type?: "sidebar" | "chat" | "profile";
  name: string;
  avatarUrl?: string | null;
  className?: string;
  isOnline?: boolean;
  showStatus?: boolean;
}

const SIZE_CLASSES: Record<
  NonNullable<UserAvatarProps["type"]>,
  { avatar: string; fallback: string }
> = {
  sidebar: {
    avatar: "size-10",
    fallback: "text-sm",
  },
  chat: {
    avatar: "size-9",
    fallback: "text-xs",
  },
  profile: {
    avatar: "size-20 text-xl",
    fallback: "text-xl",
  },
};

function getInitials(name: string): string {
  const cleaned = name.trim().replace(/\s+/g, " ");
  if (!cleaned) {
    return "MJ";
  }

  const words = cleaned.split(" ");
  if (words.length === 1) {
    return Array.from(words[0]).slice(0, 2).join("").toUpperCase();
  }

  const first = Array.from(words[0])[0] ?? "";
  const last = Array.from(words[words.length - 1])[0] ?? "";
  return `${first}${last}`.toUpperCase() || "MJ";
}

export function UserAvatar({
  type = "sidebar",
  name,
  avatarUrl,
  className,
  isOnline = false,
  showStatus = false,
}: UserAvatarProps) {
  const sizeStyles = SIZE_CLASSES[type];
  const initials = getInitials(name);

  const avatar = (
    <Avatar className={cn(sizeStyles.avatar, className)}>
      {avatarUrl ? <AvatarImage src={avatarUrl} alt={name || "Người dùng"} /> : null}
      <AvatarFallback className={sizeStyles.fallback}>{initials}</AvatarFallback>
    </Avatar>
  );

  if (!showStatus) {
    return avatar;
  }

  return (
    <div className="relative inline-flex shrink-0">
      {avatar}
      <StatusBadge
        status={isOnline ? "online" : "offline"}
        className={cn(
          "ring-card absolute rounded-full ring-2",
          type === "profile" ? "right-1 bottom-1" : "right-0 bottom-0"
        )}
      />
    </div>
  );
}

export default UserAvatar;
