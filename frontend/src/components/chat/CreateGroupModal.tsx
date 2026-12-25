import { useEffect, useMemo, useState } from "react";
import { Check, Loader2, Search, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useChatStore } from "@/stores/useChatStore";
import { useFriendStore } from "@/stores/useFriendStore";
import { UserAvatar } from "./UserAvatar";

interface CreateGroupModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (conversationId: string) => void;
}

export function CreateGroupModal({
  open,
  onOpenChange,
  onCreated,
}: CreateGroupModalProps) {
  const friends = useFriendStore((s) => s.friends);
  const fetchFriends = useFriendStore((s) => s.fetchFriends);
  const createConversation = useChatStore((s) => s.createConversation);

  const [groupName, setGroupName] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      if (friends.length === 0) {
        void fetchFriends();
      }
    } else {
      setGroupName("");
      setSearchQuery("");
      setSelectedIds([]);
      setFormError(null);
      setSubmitting(false);
    }
  }, [open, friends.length, fetchFriends]);

  const filteredFriends = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return friends;
    return friends.filter(
      (f) =>
        f.displayName.toLowerCase().includes(q) ||
        f.username.toLowerCase().includes(q)
    );
  }, [friends, searchQuery]);

  const toggleMember = (id: string) => {
    setFormError(null);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = groupName.trim();

    if (!trimmedName) {
      setFormError("Vui lòng nhập tên nhóm.");
      return;
    }

    if (selectedIds.length < 2) {
      setFormError(
        "Vui lòng chọn ít nhất 2 người bạn để tạo nhóm (tối thiểu 3 thành viên)."
      );
      return;
    }

    setSubmitting(true);
    setFormError(null);

    const conversation = await createConversation({
      type: "group",
      name: trimmedName,
      memberIds: selectedIds,
    });

    setSubmitting(false);

    if (conversation) {
      onCreated?.(conversation._id);
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] flex-col gap-4 overflow-hidden sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="size-5 text-primary" />
            Tạo nhóm trò chuyện
          </DialogTitle>
          <DialogDescription>
            Đặt tên nhóm và chọn ít nhất 2 người bạn để bắt đầu trò chuyện.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="group-name">Tên nhóm</Label>
            <Input
              id="group-name"
              value={groupName}
              onChange={(e) => {
                setGroupName(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="Ví dụ: Team Dự án Moji"
              maxLength={80}
              autoFocus
            />
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="group-search-friends">Chọn thành viên</Label>
              <span className="text-xs text-muted-foreground">
                Đã chọn {selectedIds.length} bạn bè
                {selectedIds.length >= 2 && ` (${selectedIds.length + 1} thành viên)`}
              </span>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="group-search-friends"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm trong danh sách bạn bè..."
                className="pl-9"
              />
            </div>

            <div className="max-h-60 min-h-40 flex-1 overflow-y-auto rounded-xl border bg-muted/20 p-1.5">
              {friends.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center gap-1 py-8 text-center text-muted-foreground">
                  <p className="text-sm font-medium text-foreground">
                    Bạn chưa có bạn bè nào
                  </p>
                  <p className="text-xs">
                    Hãy kết bạn trước khi tạo nhóm trò chuyện nhé.
                  </p>
                </div>
              ) : filteredFriends.length === 0 ? (
                <div className="py-8 text-center text-xs text-muted-foreground">
                  Không tìm thấy bạn bè phù hợp.
                </div>
              ) : (
                <div className="space-y-1">
                  {filteredFriends.map((friend) => {
                    const checked = selectedIds.includes(friend._id);
                    return (
                      <label
                        key={friend._id}
                        className={cn(
                          "flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 transition-colors",
                          checked
                            ? "bg-accent/80 text-accent-foreground"
                            : "hover:bg-muted"
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleMember(friend._id)}
                          className="sr-only"
                        />
                        <UserAvatar
                          type="sidebar"
                          name={friend.displayName}
                          avatarUrl={friend.avatarUrl}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            {friend.displayName}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            @{friend.username}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors",
                            checked
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-input bg-background"
                          )}
                        >
                          {checked && <Check className="size-3.5" />}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {formError && (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {formError}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Hủy
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Users className="size-4" />
              )}
              Tạo nhóm
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default CreateGroupModal;
