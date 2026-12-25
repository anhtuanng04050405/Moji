import { useEffect, useState } from "react";
import {
  Check,
  Clock,
  Loader2,
  Search,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/useAuthStore";
import { useFriendStore } from "@/stores/useFriendStore";
import type { FriendRequestItem, FriendSummary } from "@/types/chat";
import { UserAvatar } from "./UserAvatar";

type TabKey = "search" | "received" | "sent";

interface AddFriendModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const getUserObject = (
  value: FriendSummary | string
): FriendSummary | null => {
  if (typeof value === "object" && value !== null && "_id" in value) {
    return value;
  }
  return null;
};

const formatRequestTime = (iso?: string) => {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export function AddFriendModal({ open, onOpenChange }: AddFriendModalProps) {
  const currentUser = useAuthStore((s) => s.user);
  const {
    friends,
    receivedRequests,
    sentRequests,
    fetchRequests,
    searchByUsername,
    sendRequest,
    acceptRequest,
    declineRequest,
  } = useFriendStore();

  const [activeTab, setActiveTab] = useState<TabKey>("search");
  const [usernameQuery, setUsernameQuery] = useState("");
  const [greetingMessage, setGreetingMessage] = useState("");
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [foundUser, setFoundUser] = useState<FriendSummary | null>(null);
  const [sendingRequest, setSendingRequest] = useState(false);
  const [actionState, setActionState] = useState<{
    id: string;
    type: "accept" | "decline";
  } | null>(null);

  useEffect(() => {
    if (open) {
      void fetchRequests();
    } else {
      setSearchError(null);
      setHasSearched(false);
      setFoundUser(null);
      setUsernameQuery("");
      setGreetingMessage("");
    }
  }, [open, fetchRequests]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = usernameQuery.trim();
    if (!trimmed) {
      setSearchError("Vui lòng nhập chính xác username cần tìm.");
      return;
    }

    setSearching(true);
    setSearchError(null);
    setHasSearched(false);
    setFoundUser(null);

    try {
      const user = await searchByUsername(trimmed);
      setFoundUser(user);
      setHasSearched(true);
    } catch (error) {
      setSearchError(
        error instanceof Error ? error.message : "Lỗi khi tìm kiếm người dùng."
      );
    } finally {
      setSearching(false);
    }
  };

  const handleSendRequest = async () => {
    if (!foundUser) return;
    setSendingRequest(true);
    const ok = await sendRequest(foundUser._id, greetingMessage);
    setSendingRequest(false);
    if (ok) {
      setGreetingMessage("");
    }
  };

  const handleAccept = async (req: FriendRequestItem) => {
    setActionState({ id: req._id, type: "accept" });
    await acceptRequest(req._id);
    setActionState(null);
  };

  const handleDecline = async (req: FriendRequestItem) => {
    setActionState({ id: req._id, type: "decline" });
    await declineRequest(req._id);
    setActionState(null);
  };

  const isSelf = foundUser && currentUser && foundUser._id === currentUser._id;
  const isAlreadyFriend =
    foundUser && friends.some((f) => f._id === foundUser._id);
  const hasSentPending =
    foundUser &&
    sentRequests.some((r) => {
      const to = getUserObject(r.to);
      return to ? to._id === foundUser._id : r.to === foundUser._id;
    });
  const pendingReceivedFromFound = foundUser
    ? receivedRequests.find((r) => {
        const from = getUserObject(r.from);
        return from ? from._id === foundUser._id : r.from === foundUser._id;
      })
    : undefined;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] flex-col gap-4 overflow-hidden sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="size-5 text-primary" />
            Kết bạn &amp; Lời mời
          </DialogTitle>
          <DialogDescription>
            Tìm người dùng bằng username chính xác hoặc quản lý lời mời kết bạn.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
          <button
            type="button"
            onClick={() => setActiveTab("search")}
            className={cn(
              "cursor-pointer rounded-md px-2 py-1.5 text-xs font-medium transition-all sm:text-sm",
              activeTab === "search"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Tìm bạn
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("received")}
            className={cn(
              "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-all sm:text-sm",
              activeTab === "received"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Lời mời nhận
            {receivedRequests.length > 0 && (
              <Badge
                variant="default"
                className="h-4.5 min-w-4.5 px-1 text-[10px] leading-none"
              >
                {receivedRequests.length}
              </Badge>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("sent")}
            className={cn(
              "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-all sm:text-sm",
              activeTab === "sent"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Đã gửi
            {sentRequests.length > 0 && (
              <Badge
                variant="secondary"
                className="h-4.5 min-w-4.5 px-1 text-[10px] leading-none"
              >
                {sentRequests.length}
              </Badge>
            )}
          </button>
        </div>

        <div className="min-h-60 flex-1 overflow-y-auto pr-1">
          {activeTab === "search" && (
            <div className="space-y-4">
              <form onSubmit={handleSearch} className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={usernameQuery}
                    onChange={(e) => {
                      setUsernameQuery(e.target.value);
                      if (searchError) setSearchError(null);
                    }}
                    placeholder="Nhập username (ví dụ: nguyenvana)"
                    className="pl-9"
                    autoFocus
                  />
                </div>
                <Button type="submit" disabled={searching}>
                  {searching ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    "Tìm"
                  )}
                </Button>
              </form>

              {searchError && (
                <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
                  {searchError}
                </div>
              )}

              {searching && (
                <div className="flex flex-col items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
                  <Loader2 className="size-6 animate-spin text-primary" />
                  <span>Đang tìm kiếm người dùng...</span>
                </div>
              )}

              {!searching && !hasSearched && !searchError && (
                <div className="flex flex-col items-center justify-center gap-2 py-10 text-center text-muted-foreground">
                  <div className="flex size-12 items-center justify-center rounded-full bg-muted">
                    <Users className="size-6 text-primary/80" />
                  </div>
                  <p className="text-sm font-medium text-foreground">
                    Tìm bạn bè mới trên Moji
                  </p>
                  <p className="max-w-xs text-xs">
                    Nhập chính xác tên đăng nhập (username) của người bạn muốn
                    kết nối.
                  </p>
                </div>
              )}

              {!searching && hasSearched && !foundUser && (
                <div className="rounded-xl border border-dashed py-10 text-center">
                  <p className="text-sm font-medium">
                    Không tìm thấy người dùng &ldquo;{usernameQuery.trim()}&rdquo;
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Vui lòng kiểm tra lại chính tả username.
                  </p>
                </div>
              )}

              {!searching && foundUser && (
                <div className="space-y-4 rounded-xl border bg-muted/30 p-4">
                  <div className="flex items-center gap-3">
                    <UserAvatar
                      type="sidebar"
                      name={foundUser.displayName}
                      avatarUrl={foundUser.avatarUrl}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">
                        {foundUser.displayName}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        @{foundUser.username}
                      </p>
                    </div>
                    {isSelf && <Badge variant="secondary">Là bạn</Badge>}
                    {!isSelf && isAlreadyFriend && (
                      <Badge variant="success">
                        <UserCheck className="size-3" />
                        Đã là bạn bè
                      </Badge>
                    )}
                    {!isSelf && !isAlreadyFriend && hasSentPending && (
                      <Badge variant="secondary">
                        <Clock className="size-3" />
                        Đã gửi lời mời
                      </Badge>
                    )}
                  </div>

                  {isSelf && (
                    <p className="text-xs text-muted-foreground">
                      Đây là tài khoản của chính bạn. Hãy thử tìm một username
                      khác nhé.
                    </p>
                  )}

                  {!isSelf && !isAlreadyFriend && pendingReceivedFromFound && (
                    <div className="space-y-2 border-t pt-3">
                      <p className="text-xs text-muted-foreground">
                        Người này đã gửi lời mời kết bạn cho bạn.
                      </p>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          className="flex-1"
                          disabled={actionState?.id === pendingReceivedFromFound._id}
                          onClick={() => handleAccept(pendingReceivedFromFound)}
                        >
                          {actionState?.id === pendingReceivedFromFound._id &&
                          actionState.type === "accept" ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            <Check className="size-4" />
                          )}
                          Chấp nhận
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="flex-1"
                          disabled={actionState?.id === pendingReceivedFromFound._id}
                          onClick={() => handleDecline(pendingReceivedFromFound)}
                        >
                          Từ chối
                        </Button>
                      </div>
                    </div>
                  )}

                  {!isSelf &&
                    !isAlreadyFriend &&
                    !hasSentPending &&
                    !pendingReceivedFromFound && (
                      <>
                        <Separator />
                        <div className="space-y-2.5">
                          <Input
                            value={greetingMessage}
                            onChange={(e) => setGreetingMessage(e.target.value)}
                            placeholder="Lời chào kèm theo (tùy chọn)..."
                            maxLength={200}
                          />
                          <Button
                            type="button"
                            className="w-full"
                            onClick={handleSendRequest}
                            disabled={sendingRequest}
                          >
                            {sendingRequest ? (
                              <Loader2 className="size-4 animate-spin" />
                            ) : (
                              <UserPlus className="size-4" />
                            )}
                            Gửi lời mời kết bạn
                          </Button>
                        </div>
                      </>
                    )}
                </div>
              )}
            </div>
          )}

          {activeTab === "received" && (
            <div className="space-y-2.5">
              {receivedRequests.length === 0 ? (
                <div className="rounded-xl border border-dashed py-12 text-center text-muted-foreground">
                  <p className="text-sm font-medium text-foreground">
                    Chưa có lời mời kết bạn nào
                  </p>
                  <p className="mt-1 text-xs">
                    Các lời mời mới gửi đến bạn sẽ xuất hiện ở đây.
                  </p>
                </div>
              ) : (
                receivedRequests.map((req) => {
                  const sender = getUserObject(req.from);
                  const displayName = sender?.displayName || "Người dùng Moji";
                  const username = sender?.username || "";
                  const isProcessing = actionState?.id === req._id;

                  return (
                    <div
                      key={req._id}
                      className="flex flex-col gap-3 rounded-xl border bg-muted/20 p-3.5"
                    >
                      <div className="flex items-start gap-3">
                        <UserAvatar
                          type="sidebar"
                          name={displayName}
                          avatarUrl={sender?.avatarUrl}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-sm font-semibold">
                              {displayName}
                            </p>
                            <span className="shrink-0 text-[11px] text-muted-foreground">
                              {formatRequestTime(req.createdAt)}
                            </span>
                          </div>
                          {username && (
                            <p className="truncate text-xs text-muted-foreground">
                              @{username}
                            </p>
                          )}
                          {req.message && (
                            <p className="mt-1.5 rounded-lg bg-card px-2.5 py-1.5 text-xs text-foreground/90">
                              &ldquo;{req.message}&rdquo;
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isProcessing}
                          onClick={() => handleDecline(req)}
                        >
                          {isProcessing && actionState?.type === "decline" ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <X className="size-3.5" />
                          )}
                          Từ chối
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          disabled={isProcessing}
                          onClick={() => handleAccept(req)}
                        >
                          {isProcessing && actionState?.type === "accept" ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Check className="size-3.5" />
                          )}
                          Chấp nhận
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {activeTab === "sent" && (
            <div className="space-y-2.5">
              {sentRequests.length === 0 ? (
                <div className="rounded-xl border border-dashed py-12 text-center text-muted-foreground">
                  <p className="text-sm font-medium text-foreground">
                    Bạn chưa gửi lời mời nào
                  </p>
                  <p className="mt-1 text-xs">
                    Chuyển sang tab Tìm bạn để kết nối với mọi người.
                  </p>
                </div>
              ) : (
                sentRequests.map((req) => {
                  const recipient = getUserObject(req.to);
                  const displayName =
                    recipient?.displayName || "Người dùng Moji";
                  const username = recipient?.username || "";

                  return (
                    <div
                      key={req._id}
                      className="flex items-start gap-3 rounded-xl border bg-muted/20 p-3.5"
                    >
                      <UserAvatar
                        type="sidebar"
                        name={displayName}
                        avatarUrl={recipient?.avatarUrl}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-semibold">
                            {displayName}
                          </p>
                          <Badge variant="secondary" className="text-[11px]">
                            <Clock className="size-3" />
                            Đang chờ
                          </Badge>
                        </div>
                        {username && (
                          <p className="truncate text-xs text-muted-foreground">
                            @{username}
                          </p>
                        )}
                        {req.message && (
                          <p className="mt-1.5 rounded-lg bg-card px-2.5 py-1.5 text-xs text-muted-foreground">
                            &ldquo;{req.message}&rdquo;
                          </p>
                        )}
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          Gửi lúc {formatRequestTime(req.createdAt)}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default AddFriendModal;
