import { useMemo, useState } from "react";
import {
  AlertCircle,
  Loader2,
  LogOut,
  MessageSquare,
  RefreshCw,
  Search,
  Settings,
  UserPlus,
  Users,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { MojiLogo } from "@/components/moji-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/useAuthStore";
import { useChatStore } from "@/stores/useChatStore";
import { useFriendStore } from "@/stores/useFriendStore";
import { useSocketStore } from "@/stores/useSocketStore";
import type { Conversation, FriendSummary } from "@/types/chat";
import { StatusBadge } from "./StatusBadge";
import { UnreadBadge } from "./UnreadBadge";
import { UserAvatar } from "./UserAvatar";

type SidebarTab = "conversations" | "friends";

interface ChatSidebarProps {
  onOpenAddFriend: () => void;
  onOpenCreateGroup: () => void;
  onSelectConversation?: (conversationId: string) => void;
  className?: string;
}

const getId = (value: string | { _id: string } | undefined | null): string => {
  if (!value) return "";
  return typeof value === "string" ? value : value._id;
};

const getConversationDisplay = (
  conversation: Conversation,
  myUserId?: string
): {
  name: string;
  avatarUrl?: string | null;
  isGroup: boolean;
  otherUserId?: string;
} => {
  if (conversation.type === "group") {
    return {
      name: conversation.group?.name || "Nhóm trò chuyện",
      avatarUrl: null,
      isGroup: true,
    };
  }

  const other = conversation.participants.find((p) => p._id !== myUserId);
  return {
    name: other?.displayName || other?.username || "Người dùng Moji",
    avatarUrl: other?.avatarUrl ?? null,
    isGroup: false,
    otherUserId: other?._id,
  };
};

const formatRelativeTime = (iso?: string | null): string => {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  if (isToday) {
    return date.toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  const diffDays = Math.floor(
    (now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24)
  );
  if (diffDays < 7) {
    return date.toLocaleDateString("vi-VN", { weekday: "short" });
  }

  return date.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
  });
};

export function ChatSidebar({
  onOpenAddFriend,
  onOpenCreateGroup,
  onSelectConversation,
  className,
}: ChatSidebarProps) {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const signOut = useAuthStore((s) => s.signOut);

  const {
    conversations,
    activeConversationId,
    loadingConversations,
    error: chatError,
    fetchConversations,
    selectConversation,
    createConversation,
  } = useChatStore();

  const {
    friends,
    receivedRequests,
    loading: loadingFriends,
    error: friendError,
    fetchFriends,
  } = useFriendStore();

  const onlineUserIds = useSocketStore((s) => s.onlineUserIds);
  const isUserOnline = (userId?: string | null) =>
    Boolean(userId && onlineUserIds.includes(userId));

  const [activeTab, setActiveTab] = useState<SidebarTab>("conversations");
  const [searchQuery, setSearchQuery] = useState("");
  const [openingFriendId, setOpeningFriendId] = useState<string | null>(null);

  const myUserId = user?._id;

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((convo) => {
      const display = getConversationDisplay(convo, myUserId);
      const lastContent = convo.lastMessage?.content?.toLowerCase() ?? "";
      return (
        display.name.toLowerCase().includes(q) || lastContent.includes(q)
      );
    });
  }, [conversations, searchQuery, myUserId]);

  const filteredFriends = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return friends;
    return friends.filter(
      (f) =>
        f.displayName.toLowerCase().includes(q) ||
        f.username.toLowerCase().includes(q)
    );
  }, [friends, searchQuery]);

  const handleLogout = async () => {
    useSocketStore.getState().disconnectSocket();
    useChatStore.getState().reset();
    useFriendStore.getState().reset();
    await signOut();
    navigate("/signin", { replace: true });
  };

  const handleConversationClick = async (conversationId: string) => {
    await selectConversation(conversationId);
    onSelectConversation?.(conversationId);
  };

  const handleFriendClick = async (friend: FriendSummary) => {
    const existing = conversations.find(
      (c) =>
        c.type === "direct" &&
        c.participants.some((p) => p._id === friend._id) &&
        (!myUserId || c.participants.some((p) => p._id === myUserId))
    );

    if (existing) {
      setActiveTab("conversations");
      await selectConversation(existing._id);
      onSelectConversation?.(existing._id);
      return;
    }

    setOpeningFriendId(friend._id);
    const created = await createConversation({
      type: "direct",
      memberIds: [friend._id],
    });
    setOpeningFriendId(null);

    if (created) {
      setActiveTab("conversations");
      onSelectConversation?.(created._id);
    }
  };

  return (
    <aside
      className={cn(
        "flex h-full flex-col bg-card/85 backdrop-blur-md",
        className
      )}
    >
      {/* Top Bar */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-border/70 px-4">
        <MojiLogo size="sm" />
        <div className="flex items-center gap-1.5">
          <ThemeToggle />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleLogout}
            aria-label="Đăng xuất"
            title="Đăng xuất"
            className="rounded-full text-muted-foreground hover:text-destructive"
          >
            <LogOut className="size-4" />
          </Button>
        </div>
      </div>

      {/* Current User Card */}
      <div className="border-b border-border/60 p-3.5">
        <button
          type="button"
          onClick={() => navigate("/profile")}
          title="Mở trang hồ sơ cá nhân"
          className="group flex w-full cursor-pointer items-center gap-3 rounded-xl bg-muted/50 p-2.5 text-left transition-colors hover:bg-accent/70"
        >
          <UserAvatar
            type="sidebar"
            name={user?.displayName || user?.username || "Moji"}
            avatarUrl={user?.avatarUrl}
            isOnline={true}
            showStatus={true}
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">
              {user?.displayName || "Người dùng Moji"}
            </p>
            <div className="flex items-center gap-2">
              <span className="truncate text-xs text-muted-foreground">
                @{user?.username}
              </span>
              <StatusBadge status="online" showLabel={false} />
            </div>
          </div>
          <Settings className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:rotate-45 group-hover:text-primary" />
        </button>

        {/* Action Row */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenAddFriend}
            className="relative justify-center"
          >
            <UserPlus className="size-4 text-primary" />
            <span>Kết bạn</span>
            {receivedRequests.length > 0 && (
              <UnreadBadge
                count={receivedRequests.length}
                className="ml-0.5 h-4.5 min-w-4.5 px-1 text-[10px]"
              />
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenCreateGroup}
            className="justify-center"
          >
            <Users className="size-4 text-primary" />
            <span>Tạo nhóm</span>
          </Button>
        </div>

        {/* Search Input */}
        <div className="relative mt-3">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              activeTab === "conversations"
                ? "Tìm hội thoại..."
                : "Tìm bạn bè..."
            }
            className="h-9 rounded-full bg-muted/60 pl-9 text-sm"
          />
        </div>

        {/* Tabs */}
        <div className="mt-3 grid grid-cols-2 gap-1 rounded-lg bg-muted/70 p-1">
          <button
            type="button"
            onClick={() => setActiveTab("conversations")}
            className={cn(
              "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-all",
              activeTab === "conversations"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <MessageSquare className="size-3.5" />
            Hội thoại
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("friends")}
            className={cn(
              "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-all",
              activeTab === "friends"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Users className="size-3.5" />
            Bạn bè
            {friends.length > 0 && (
              <span className="text-[11px] text-muted-foreground">
                ({friends.length})
              </span>
            )}
          </button>
        </div>
      </div>

      {/* List Content */}
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {activeTab === "conversations" && (
          <>
            {loadingConversations && conversations.length === 0 ? (
              <div className="space-y-2 p-1">
                {[1, 2, 3, 4].map((idx) => (
                  <div
                    key={idx}
                    className="flex animate-pulse items-center gap-3 rounded-xl p-2.5"
                  >
                    <div className="size-10 shrink-0 rounded-full bg-muted" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 w-2/3 rounded bg-muted" />
                      <div className="h-3 w-4/5 rounded bg-muted" />
                    </div>
                  </div>
                ))}
              </div>
            ) : chatError && conversations.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
                <AlertCircle className="size-8 text-destructive/80" />
                <p className="text-sm font-medium">
                  Không thể tải cuộc trò chuyện
                </p>
                <p className="text-xs text-muted-foreground">{chatError}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void fetchConversations()}
                  className="mt-1"
                >
                  <RefreshCw className="size-3.5" />
                  Thử lại
                </Button>
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 px-4 py-14 text-center text-muted-foreground">
                <MessageSquare className="size-9 opacity-40" />
                <p className="text-sm font-medium text-foreground">
                  {searchQuery.trim()
                    ? "Không tìm thấy hội thoại phù hợp"
                    : "Chưa có cuộc trò chuyện nào"}
                </p>
                <p className="text-xs">
                  {searchQuery.trim()
                    ? "Hãy thử tìm với từ khóa khác."
                    : "Kết bạn hoặc chọn một người bạn để bắt đầu trò chuyện."}
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                {filteredConversations.map((convo) => {
                  const display = getConversationDisplay(convo, myUserId);
                  const isActive = convo._id === activeConversationId;
                  const unreadCount = myUserId
                    ? convo.unreadCounts?.[myUserId] ?? 0
                    : 0;
                  const lastSenderId = getId(convo.lastMessage?.senderId);
                  const isMine = Boolean(myUserId && lastSenderId === myUserId);
                  const lastPreview = convo.lastMessage?.content
                    ? isMine
                      ? `Bạn: ${convo.lastMessage.content}`
                      : convo.lastMessage.content
                    : "Chưa có tin nhắn";
                  const timeText = formatRelativeTime(
                    convo.lastMessage?.createdAt ||
                      convo.lastMessageAt ||
                      convo.updatedAt
                  );

                  return (
                    <button
                      key={convo._id}
                      type="button"
                      onClick={() => void handleConversationClick(convo._id)}
                      className={cn(
                        "flex w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-all",
                        isActive
                          ? "bg-accent text-accent-foreground shadow-xs"
                          : "hover:bg-muted/70"
                      )}
                    >
                      {display.isGroup ? (
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-purple text-primary-foreground shadow-xs">
                          <Users className="size-4" />
                        </div>
                      ) : (
                        <UserAvatar
                          type="sidebar"
                          name={display.name}
                          avatarUrl={display.avatarUrl}
                          isOnline={isUserOnline(display.otherUserId)}
                          showStatus={true}
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p
                            className={cn(
                              "truncate text-sm",
                              unreadCount > 0
                                ? "font-bold text-foreground"
                                : "font-semibold"
                            )}
                          >
                            {display.name}
                          </p>
                          {timeText && (
                            <span className="shrink-0 text-[11px] text-muted-foreground">
                              {timeText}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center justify-between gap-2">
                          <p
                            className={cn(
                              "truncate text-xs",
                              unreadCount > 0
                                ? "font-medium text-foreground"
                                : "text-muted-foreground"
                            )}
                          >
                            {lastPreview}
                          </p>
                          <UnreadBadge count={unreadCount} />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}

        {activeTab === "friends" && (
          <>
            {loadingFriends && friends.length === 0 ? (
              <div className="space-y-2 p-1">
                {[1, 2, 3, 4].map((idx) => (
                  <div
                    key={idx}
                    className="flex animate-pulse items-center gap-3 rounded-xl p-2.5"
                  >
                    <div className="size-10 shrink-0 rounded-full bg-muted" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 w-1/2 rounded bg-muted" />
                      <div className="h-3 w-1/3 rounded bg-muted" />
                    </div>
                  </div>
                ))}
              </div>
            ) : friendError && friends.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
                <AlertCircle className="size-8 text-destructive/80" />
                <p className="text-sm font-medium">
                  Không thể tải danh sách bạn bè
                </p>
                <p className="text-xs text-muted-foreground">{friendError}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void fetchFriends()}
                  className="mt-1"
                >
                  <RefreshCw className="size-3.5" />
                  Thử lại
                </Button>
              </div>
            ) : filteredFriends.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 px-4 py-14 text-center text-muted-foreground">
                <Users className="size-9 opacity-40" />
                <p className="text-sm font-medium text-foreground">
                  {searchQuery.trim()
                    ? "Không tìm thấy bạn bè phù hợp"
                    : "Chưa có bạn bè nào"}
                </p>
                <p className="text-xs">
                  {searchQuery.trim()
                    ? "Hãy thử tìm với tên hoặc username khác."
                    : "Nhấn Kết bạn ở phía trên để thêm bạn mới."}
                </p>
                {!searchQuery.trim() && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={onOpenAddFriend}
                    className="mt-1"
                  >
                    <UserPlus className="size-3.5" />
                    Tìm bạn ngay
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-1">
                {filteredFriends.map((friend) => {
                  const isOpening = openingFriendId === friend._id;
                  return (
                    <button
                      key={friend._id}
                      type="button"
                      disabled={isOpening}
                      onClick={() => void handleFriendClick(friend)}
                      className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors hover:bg-muted/70 disabled:opacity-60"
                    >
                      <UserAvatar
                        type="sidebar"
                        name={friend.displayName}
                        avatarUrl={friend.avatarUrl}
                        isOnline={isUserOnline(friend._id)}
                        showStatus={true}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">
                          {friend.displayName}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          @{friend.username}
                        </p>
                      </div>
                      {isOpening ? (
                        <Loader2 className="size-4 shrink-0 animate-spin text-primary" />
                      ) : (
                        <MessageSquare className="size-4 shrink-0 text-muted-foreground" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}

export default ChatSidebar;
