import { useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import {
  AlertCircle,
  ArrowLeft,
  CheckCheck,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  MessageCircle,
  Paperclip,
  RefreshCw,
  SendHorizontal,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatFileSize, formatLastSeen } from "@/lib/formatLastSeen";
import { cn } from "@/lib/utils";
import {
  chatService,
  type MessageAttachmentPayload,
} from "@/services/chatService";
import { useAuthStore } from "@/stores/useAuthStore";
import { useChatStore } from "@/stores/useChatStore";
import { useSocketStore } from "@/stores/useSocketStore";
import { EmojiPicker } from "./EmojiPicker";
import { StatusBadge } from "./StatusBadge";
import { UserAvatar } from "./UserAvatar";

interface ChatWindowProps {
  onBack?: () => void;
  className?: string;
}

const IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
];

const ALLOWED_FILE_MIME_TYPES = [
  ...IMAGE_MIME_TYPES,
  "application/pdf",
  "text/plain",
  "application/zip",
  "application/x-zip-compressed",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
];

const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const MAX_FILE_SIZE = 25 * 1024 * 1024;

const getErrorMessage = (error: unknown, fallback: string) => {
  if (axios.isAxiosError(error)) {
    const msg = error.response?.data?.message;
    if (typeof msg === "string" && msg.trim().length > 0) {
      return msg;
    }
  }
  return fallback;
};

const getId = (value: string | { _id: string } | undefined | null): string => {
  if (!value) return "";
  return typeof value === "string" ? value : value._id;
};

const formatMessageTime = (iso?: string): string => {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

export function ChatWindow({ onBack, className }: ChatWindowProps) {
  const user = useAuthStore((s) => s.user);
  const {
    conversations,
    activeConversationId,
    messagesByConversation,
    sendingMessage,
    fetchMessages,
    loadMoreMessages,
    sendDirectMessage,
    sendGroupMessage,
  } = useChatStore();

  const onlineUserIds = useSocketStore((s) => s.onlineUserIds);
  const lastSeenByUser = useSocketStore((s) => s.lastSeenByUser);

  const [draft, setDraft] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedPreviewUrl, setSelectedPreviewUrl] = useState<string | null>(
    null
  );
  const [uploadingFile, setUploadingFile] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const prevScrollHeightRef = useRef<number | null>(null);
  const prevConversationIdRef = useRef<string | null>(null);
  const prevLastMessageIdRef = useRef<string | null>(null);

  const myUserId = user?._id;
  const isBusy = sendingMessage || uploadingFile;

  const activeConversation = useMemo(
    () => conversations.find((c) => c._id === activeConversationId) ?? null,
    [conversations, activeConversationId]
  );

  const messagesState = activeConversationId
    ? messagesByConversation[activeConversationId]
    : undefined;

  const messages = messagesState?.items ?? [];

  const otherParticipant = useMemo(() => {
    if (!activeConversation || activeConversation.type !== "direct") {
      return null;
    }
    return (
      activeConversation.participants.find((p) => p._id !== myUserId) ?? null
    );
  }, [activeConversation, myUserId]);

  const otherIsOnline = Boolean(
    otherParticipant && onlineUserIds.includes(otherParticipant._id)
  );
  const otherLastSeen = otherParticipant
    ? Object.prototype.hasOwnProperty.call(
        lastSeenByUser,
        otherParticipant._id
      )
      ? (lastSeenByUser[otherParticipant._id] ?? otherParticipant.lastSeen ?? null)
      : (otherParticipant.lastSeen ?? null)
    : null;

  const participantMap = useMemo(() => {
    const map = new Map<
      string,
      { displayName: string; avatarUrl?: string | null }
    >();
    if (!activeConversation) return map;
    for (const p of activeConversation.participants) {
      map.set(p._id, {
        displayName: p.displayName || p.username || "Người dùng",
        avatarUrl: p.avatarUrl,
      });
    }
    return map;
  }, [activeConversation]);

  const lastMyMessageId = useMemo(() => {
    if (!myUserId) return null;
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].senderId === myUserId) {
        return messages[i]._id;
      }
    }
    return null;
  }, [messages, myUserId]);

  const seenByOthers = useMemo(() => {
    if (!activeConversation || !myUserId) return false;
    return activeConversation.seenBy.some((entry) => {
      const id = getId(entry);
      return Boolean(id && id !== myUserId);
    });
  }, [activeConversation, myUserId]);

  // Clean up object URL when preview changes or unmounts
  useEffect(() => {
    return () => {
      if (selectedPreviewUrl) {
        URL.revokeObjectURL(selectedPreviewUrl);
      }
    };
  }, [selectedPreviewUrl]);

  // Clear pending attachment when switching conversation
  useEffect(() => {
    setSelectedFile(null);
    setSelectedPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }, [activeConversationId]);

  // Preserve scroll position when prepending older messages, auto-scroll on switch/new message
  useEffect(() => {
    const container = scrollContainerRef.current;
    const currentLastId = messages.length
      ? messages[messages.length - 1]._id
      : null;

    if (prevScrollHeightRef.current !== null && container) {
      const diff = container.scrollHeight - prevScrollHeightRef.current;
      container.scrollTop = diff;
      prevScrollHeightRef.current = null;
      prevLastMessageIdRef.current = currentLastId;
      return;
    }

    const switchedConversation =
      prevConversationIdRef.current !== activeConversationId;
    const hasNewLastMessage =
      currentLastId !== null && currentLastId !== prevLastMessageIdRef.current;

    if (switchedConversation || hasNewLastMessage) {
      bottomRef.current?.scrollIntoView({
        behavior: switchedConversation ? "auto" : "smooth",
      });
    }

    prevConversationIdRef.current = activeConversationId;
    prevLastMessageIdRef.current = currentLastId;
  }, [activeConversationId, messages]);

  useEffect(() => {
    if (activeConversationId) {
      inputRef.current?.focus();
    }
  }, [activeConversationId]);

  const clearSelectedFile = () => {
    setSelectedFile(null);
    setSelectedPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!ALLOWED_FILE_MIME_TYPES.includes(file.type)) {
      toast.error(
        "Định dạng tệp không được hỗ trợ. Chấp nhận ảnh, PDF, TXT, ZIP, Word, Excel, PowerPoint."
      );
      return;
    }

    const isImage = IMAGE_MIME_TYPES.includes(file.type);
    const maxSize = isImage ? MAX_IMAGE_SIZE : MAX_FILE_SIZE;

    if (file.size <= 0) {
      toast.error("Tệp tải lên đang trống.");
      return;
    }

    if (file.size > maxSize) {
      toast.error(
        isImage
          ? "Hình ảnh vượt quá giới hạn tối đa 10MB."
          : "Tệp đính kèm vượt quá giới hạn tối đa 25MB."
      );
      return;
    }

    setSelectedPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return isImage ? URL.createObjectURL(file) : null;
    });
    setSelectedFile(file);
  };

  const handleLoadMore = async () => {
    if (!activeConversationId || !scrollContainerRef.current) return;
    prevScrollHeightRef.current = scrollContainerRef.current.scrollHeight;
    await loadMoreMessages(activeConversationId);
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!activeConversation || isBusy) return;

    const trimmed = draft.trim();
    if (!trimmed && !selectedFile) return;

    let attachment: MessageAttachmentPayload | undefined;

    if (selectedFile) {
      setUploadingFile(true);
      try {
        const uploaded = await chatService.uploadChatFile(selectedFile);
        attachment = uploaded.isImage
          ? { imgUrl: uploaded.url }
          : {
              fileUrl: uploaded.url,
              fileName: uploaded.fileName,
              fileType: uploaded.fileType,
              fileSize: uploaded.fileSize,
            };
      } catch (error) {
        toast.error(
          getErrorMessage(
            error,
            "Tải tệp thất bại. Tệp vẫn được giữ lại để bạn thử lại."
          )
        );
        setUploadingFile(false);
        return;
      } finally {
        setUploadingFile(false);
      }
    }

    let sent = null;
    if (activeConversation.type === "group") {
      sent = await sendGroupMessage(
        activeConversation._id,
        trimmed,
        attachment
      );
    } else if (otherParticipant) {
      sent = await sendDirectMessage(
        otherParticipant._id,
        trimmed,
        activeConversation._id,
        attachment
      );
    }

    if (sent) {
      setDraft("");
      clearSelectedFile();
    }
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    } else if (e.key === "Enter" && e.shiftKey) {
      e.preventDefault();
    }
  };

  const handleEmojiSelect = (emoji: string) => {
    setDraft((prev) => prev + emoji);
    inputRef.current?.focus();
  };

  if (!activeConversation) {
    return (
      <section
        className={cn(
          "flex h-full flex-col items-center justify-center bg-moji-surface px-6 text-center",
          className
        )}
      >
        <div className="max-w-md space-y-4 rounded-2xl border border-border/70 bg-card/80 p-8 shadow-lg shadow-primary/5 backdrop-blur-sm">
          <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-gradient-purple text-primary-foreground shadow-md">
            <MessageCircle className="size-8" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold tracking-tight">
              Chào mừng đến với{" "}
              <span className="text-gradient-purple">Moji</span>
            </h2>
            <p className="text-sm text-muted-foreground">
              Chọn một cuộc trò chuyện bên trái hoặc kết nối với bạn bè mới để
              bắt đầu nhắn tin ngay.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2 pt-1 text-xs text-muted-foreground">
            <span className="rounded-full border bg-muted/50 px-3 py-1">
              Nhắn tin thời gian thực
            </span>
            <span className="rounded-full border bg-muted/50 px-3 py-1">
              Gửi ảnh &amp; tệp đính kèm
            </span>
            <span className="rounded-full border bg-muted/50 px-3 py-1">
              Biểu tượng cảm xúc
            </span>
          </div>
        </div>
      </section>
    );
  }

  const isGroup = activeConversation.type === "group";
  const headerName = isGroup
    ? activeConversation.group?.name || "Nhóm trò chuyện"
    : otherParticipant?.displayName ||
      otherParticipant?.username ||
      "Người dùng Moji";

  return (
    <section
      className={cn("flex h-full min-w-0 flex-col bg-background/60", className)}
    >
      {/* Header */}
      <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border/70 bg-card/90 px-3 backdrop-blur-md sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          {onBack && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onBack}
              aria-label="Quay lại danh sách hội thoại"
              className="shrink-0 md:hidden"
            >
              <ArrowLeft className="size-5" />
            </Button>
          )}

          {isGroup ? (
            <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-purple text-primary-foreground shadow-xs">
              <Users className="size-5" />
            </div>
          ) : (
            <UserAvatar
              type="sidebar"
              name={headerName}
              avatarUrl={otherParticipant?.avatarUrl}
              isOnline={otherIsOnline}
              showStatus={true}
            />
          )}

          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold sm:text-base">
              {headerName}
            </h2>
            {isGroup ? (
              <p className="text-xs text-muted-foreground">
                {activeConversation.participants.length} thành viên
              </p>
            ) : (
              <StatusBadge
                status={otherIsOnline ? "online" : "offline"}
                showLabel={true}
                lastSeenText={formatLastSeen(otherLastSeen)}
              />
            )}
          </div>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => void fetchMessages(activeConversation._id)}
          disabled={messagesState?.loading}
          aria-label="Làm mới tin nhắn"
          title="Làm mới tin nhắn"
          className="shrink-0 rounded-full text-muted-foreground hover:text-foreground"
        >
          <RefreshCw
            className={cn("size-4", messagesState?.loading && "animate-spin")}
          />
        </Button>
      </header>

      {/* Scrollable Message Area */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto px-3 py-4 sm:px-6"
      >
        {messagesState?.loading && messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-6 animate-spin text-primary" />
            <span>Đang tải tin nhắn...</span>
          </div>
        ) : messagesState?.error && messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
            <AlertCircle className="size-8 text-destructive/80" />
            <p className="text-sm font-medium">Không thể tải tin nhắn</p>
            <p className="text-xs text-muted-foreground">
              {messagesState.error}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void fetchMessages(activeConversation._id)}
              className="mt-1"
            >
              <RefreshCw className="size-3.5" />
              Thử lại
            </Button>
          </div>
        ) : (
          <div className="mx-auto flex max-w-3xl flex-col gap-3">
            {messagesState?.nextCursor && (
              <div className="flex justify-center pb-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleLoadMore()}
                  disabled={messagesState.loadingMore}
                  className="rounded-full text-xs"
                >
                  {messagesState.loadingMore && (
                    <Loader2 className="size-3.5 animate-spin" />
                  )}
                  Tải tin nhắn cũ hơn
                </Button>
              </div>
            )}

            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-20 text-center text-muted-foreground">
                <div className="flex size-12 items-center justify-center rounded-full bg-muted">
                  <MessageCircle className="size-6 text-primary/70" />
                </div>
                <p className="text-sm font-medium text-foreground">
                  Chưa có tin nhắn nào
                </p>
                <p className="text-xs">
                  Hãy gửi lời chào đầu tiên đến {headerName}!
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMine = Boolean(myUserId && msg.senderId === myUserId);
                const senderInfo = participantMap.get(msg.senderId);
                const senderName = senderInfo?.displayName || "Thành viên nhóm";
                const showSeen =
                  isMine && msg._id === lastMyMessageId && seenByOthers;

                return (
                  <div
                    key={msg._id}
                    className={cn(
                      "flex flex-col gap-1",
                      isMine ? "items-end" : "items-start"
                    )}
                  >
                    <div
                      className={cn(
                        "flex max-w-[85%] items-end gap-2 sm:max-w-[75%]",
                        isMine && "flex-row-reverse"
                      )}
                    >
                      {!isMine && (
                        <UserAvatar
                          type="chat"
                          name={senderName}
                          avatarUrl={senderInfo?.avatarUrl}
                          className="shrink-0"
                        />
                      )}

                      <div
                        className={cn(
                          "flex flex-col gap-1",
                          isMine ? "items-end" : "items-start"
                        )}
                      >
                        {isGroup && !isMine && (
                          <span className="px-1 text-[11px] font-medium text-muted-foreground">
                            {senderName}
                          </span>
                        )}

                        <div
                          className={cn(
                            "rounded-2xl px-3.5 py-2 shadow-xs break-words",
                            isMine
                              ? "rounded-br-md bg-gradient-purple text-white"
                              : "rounded-bl-md border bg-card text-card-foreground"
                          )}
                        >
                          {msg.imgUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                setLightboxImage(msg.imgUrl ?? null)
                              }
                              className={cn(
                                "block cursor-zoom-in overflow-hidden rounded-xl",
                                (msg.content || msg.fileUrl) && "mb-2"
                              )}
                            >
                              <img
                                src={msg.imgUrl}
                                alt="Hình ảnh đính kèm"
                                className="max-h-72 max-w-full rounded-xl object-cover transition-transform hover:scale-[1.02]"
                              />
                            </button>
                          )}

                          {msg.fileUrl && (
                            <a
                              href={msg.fileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={cn(
                                "flex max-w-xs items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors",
                                isMine
                                  ? "border-white/25 bg-white/15 text-white hover:bg-white/25"
                                  : "border-border bg-muted/60 text-foreground hover:bg-muted",
                                msg.content && "mb-2"
                              )}
                            >
                              <div
                                className={cn(
                                  "flex size-9 shrink-0 items-center justify-center rounded-lg",
                                  isMine
                                    ? "bg-white/20"
                                    : "bg-primary/10 text-primary"
                                )}
                              >
                                <FileText className="size-4" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-medium">
                                  {msg.fileName || "Tệp đính kèm"}
                                </p>
                                <p
                                  className={cn(
                                    "text-[10px]",
                                    isMine
                                      ? "text-white/75"
                                      : "text-muted-foreground"
                                  )}
                                >
                                  {formatFileSize(msg.fileSize)}
                                </p>
                              </div>
                              <Download className="size-4 shrink-0 opacity-80" />
                            </a>
                          )}

                          {msg.content && (
                            <p className="text-sm leading-relaxed whitespace-pre-wrap">
                              {msg.content}
                            </p>
                          )}

                          <div
                            className={cn(
                              "mt-1 text-right text-[10px] leading-none",
                              isMine
                                ? "text-white/75"
                                : "text-muted-foreground"
                            )}
                          >
                            {formatMessageTime(msg.createdAt)}
                          </div>
                        </div>
                      </div>
                    </div>

                    {showSeen && (
                      <span className="inline-flex items-center gap-1 pr-1 text-[11px] text-muted-foreground">
                        <CheckCheck className="size-3.5 text-primary" />
                        Đã xem
                      </span>
                    )}
                  </div>
                );
              })
            )}

            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Composer Bar */}
      <footer className="shrink-0 border-t border-border/70 bg-card/90 p-3 backdrop-blur-md sm:px-5">
        <div className="mx-auto max-w-3xl space-y-2">
          {selectedFile && (
            <div className="flex items-center gap-3 rounded-xl border border-border/80 bg-muted/50 px-3 py-2">
              {selectedPreviewUrl ? (
                <img
                  src={selectedPreviewUrl}
                  alt={selectedFile.name}
                  className="size-12 shrink-0 rounded-lg border object-cover"
                />
              ) : (
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <FileText className="size-5" />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium">
                  {selectedFile.name}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {uploadingFile
                    ? "Đang tải tệp..."
                    : formatFileSize(selectedFile.size)}
                </p>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={uploadingFile}
                onClick={clearSelectedFile}
                aria-label="Xóa tệp đính kèm"
                className="size-7 shrink-0 rounded-full text-muted-foreground hover:text-destructive"
              >
                <X className="size-4" />
              </Button>
            </div>
          )}

          <form
            onSubmit={(e) => void handleSend(e)}
            className="flex items-center gap-2"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept={ALLOWED_FILE_MIME_TYPES.join(",")}
              onChange={handleFileChange}
              className="hidden"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={isBusy}
              onClick={() => fileInputRef.current?.click()}
              aria-label="Đính kèm ảnh hoặc tệp"
              title="Đính kèm ảnh hoặc tệp"
              className="size-10 shrink-0 rounded-full text-muted-foreground hover:text-foreground"
            >
              <Paperclip className="size-4" />
            </Button>

            <Input
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                uploadingFile
                  ? "Đang tải tệp..."
                  : `Nhắn tin tới ${headerName}...`
              }
              disabled={isBusy}
              className="h-10 flex-1 rounded-full bg-muted/50 px-4"
            />

            <EmojiPicker onSelect={handleEmojiSelect} disabled={isBusy} />

            <Button
              type="submit"
              size="icon"
              disabled={isBusy || (!draft.trim() && !selectedFile)}
              aria-label="Gửi tin nhắn"
              className="size-10 shrink-0 rounded-full"
            >
              {isBusy ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <SendHorizontal className="size-4" />
              )}
            </Button>
          </form>
        </div>
      </footer>

      {/* Image Preview Lightbox */}
      <Dialog
        open={Boolean(lightboxImage)}
        onOpenChange={(open) => {
          if (!open) setLightboxImage(null);
        }}
      >
        <DialogContent className="max-w-3xl gap-3 p-4">
          <DialogHeader className="flex-row items-center justify-between space-y-0 pr-6">
            <DialogTitle className="text-base">Xem hình ảnh</DialogTitle>
            {lightboxImage && (
              <a
                href={lightboxImage}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
              >
                <ExternalLink className="size-3.5" />
                Mở tab mới
              </a>
            )}
          </DialogHeader>
          {lightboxImage && (
            <div className="flex max-h-[72vh] items-center justify-center overflow-hidden rounded-xl bg-muted/40">
              <img
                src={lightboxImage}
                alt="Xem trước hình ảnh"
                className="max-h-[72vh] w-auto object-contain"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

export default ChatWindow;
