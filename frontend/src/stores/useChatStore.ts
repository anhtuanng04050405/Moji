import axios from "axios";
import { toast } from "sonner";
import { create } from "zustand";
import {
  chatService,
  type CreateConversationPayload,
  type MessageAttachmentPayload,
} from "@/services/chatService";
import { useAuthStore } from "@/stores/useAuthStore";
import type {
  Conversation,
  ConversationMessagesState,
  Message,
} from "@/types/chat";

const getErrorMessage = (error: unknown, fallback: string) => {
  if (axios.isAxiosError(error)) {
    const msg = error.response?.data?.message;
    if (typeof msg === "string" && msg.trim().length > 0) {
      return msg;
    }
  }
  return fallback;
};

const createEmptyMessagesState = (): ConversationMessagesState => ({
  items: [],
  nextCursor: null,
  loading: false,
  loadingMore: false,
  error: null,
});

const getLastMessagePreview = (message: Message): string => {
  if (message.content && message.content.trim()) {
    return message.content;
  }
  if (message.imgUrl) {
    return "[Hình ảnh]";
  }
  if (message.fileUrl) {
    return message.fileName ? `[Tệp] ${message.fileName}` : "[Tệp đính kèm]";
  }
  return "";
};

const mergeMessagesDeduplicated = (
  existing: Message[],
  incoming: Message[],
  position: "prepend" | "append"
): Message[] => {
  const ordered =
    position === "prepend"
      ? [...incoming, ...existing]
      : [...existing, ...incoming];
  const seen = new Set<string>();
  const result: Message[] = [];

  for (const msg of ordered) {
    if (!seen.has(msg._id)) {
      seen.add(msg._id);
      result.push(msg);
    }
  }

  return result;
};

const moveConversationToTopWithMessage = (
  conversations: Conversation[],
  message: Message,
  myUserId?: string,
  options?: {
    incrementUnreadForMe?: boolean;
    incomingConversation?: Conversation;
  }
): { updated: Conversation[]; found: boolean } => {
  const index = conversations.findIndex((c) => c._id === message.conversationId);
  const preview = getLastMessagePreview(message);

  if (index === -1) {
    if (options?.incomingConversation) {
      const nextUnreadCounts = {
        ...options.incomingConversation.unreadCounts,
      };
      if (myUserId && !options.incrementUnreadForMe) {
        nextUnreadCounts[myUserId] = 0;
      }
      const nextConvo: Conversation = {
        ...options.incomingConversation,
        lastMessageAt: message.createdAt,
        lastMessage: {
          _id: message._id,
          content: preview,
          senderId: message.senderId,
          createdAt: message.createdAt,
        },
        unreadCounts: nextUnreadCounts,
      };
      return { updated: [nextConvo, ...conversations], found: true };
    }
    return { updated: conversations, found: false };
  }

  const target = conversations[index];
  const nextUnreadCounts = {
    ...(options?.incomingConversation?.unreadCounts ?? target.unreadCounts),
  };

  if (myUserId) {
    if (options?.incrementUnreadForMe) {
      if (!options.incomingConversation) {
        nextUnreadCounts[myUserId] = (target.unreadCounts?.[myUserId] ?? 0) + 1;
      }
    } else {
      nextUnreadCounts[myUserId] = 0;
    }
  }

  const updatedTarget: Conversation = {
    ...target,
    ...(options?.incomingConversation
      ? {
          participants:
            options.incomingConversation.participants?.length > 0
              ? options.incomingConversation.participants
              : target.participants,
          group: options.incomingConversation.group ?? target.group,
        }
      : {}),
    seenBy: options?.incomingConversation?.seenBy ?? [],
    lastMessageAt: message.createdAt,
    lastMessage: {
      _id: message._id,
      content: preview,
      senderId: message.senderId,
      createdAt: message.createdAt,
    },
    unreadCounts: nextUnreadCounts,
  };

  const rest = conversations.filter((c) => c._id !== message.conversationId);
  return { updated: [updatedTarget, ...rest], found: true };
};

interface ChatState {
  conversations: Conversation[];
  activeConversationId: string | null;
  messagesByConversation: Record<string, ConversationMessagesState>;
  loadingConversations: boolean;
  sendingMessage: boolean;
  error: string | null;

  fetchConversations: () => Promise<void>;
  selectConversation: (conversationId: string | null) => Promise<void>;
  fetchMessages: (conversationId: string) => Promise<void>;
  loadMoreMessages: (conversationId: string) => Promise<void>;
  sendDirectMessage: (
    recipientId: string,
    content: string,
    conversationId?: string,
    attachment?: MessageAttachmentPayload
  ) => Promise<Message | null>;
  sendGroupMessage: (
    conversationId: string,
    content: string,
    attachment?: MessageAttachmentPayload
  ) => Promise<Message | null>;
  createConversation: (
    payload: CreateConversationPayload
  ) => Promise<Conversation | null>;
  markAsSeen: (conversationId: string) => Promise<void>;
  handleIncomingMessage: (payload: {
    message: Message;
    conversation?: Conversation;
  }) => void;
  handleReadMessage: (payload: {
    conversationId: string;
    seenBy: string[];
    userId: string;
  }) => void;
  handleNewGroup: (conversation: Conversation) => void;
  reset: () => void;
}

const initialState = {
  conversations: [] as Conversation[],
  activeConversationId: null as string | null,
  messagesByConversation: {} as Record<string, ConversationMessagesState>,
  loadingConversations: false,
  sendingMessage: false,
  error: null as string | null,
};

export const useChatStore = create<ChatState>((set, get) => ({
  ...initialState,

  fetchConversations: async () => {
    try {
      set({ loadingConversations: true, error: null });
      const { conversations } = await chatService.getConversations(1, 50);
      set({ conversations });
    } catch (error) {
      const msg = getErrorMessage(
        error,
        "Không thể tải danh sách cuộc trò chuyện."
      );
      set({ error: msg });
      toast.error(msg);
    } finally {
      set({ loadingConversations: false });
    }
  },

  selectConversation: async (conversationId: string | null) => {
    set({ activeConversationId: conversationId });

    if (!conversationId) return;

    const existingState = get().messagesByConversation[conversationId];
    if (!existingState) {
      await get().fetchMessages(conversationId);
    }

    const myUserId = useAuthStore.getState().user?._id;
    const conversation = get().conversations.find(
      (c) => c._id === conversationId
    );
    const unreadCount = myUserId
      ? conversation?.unreadCounts?.[myUserId] ?? 0
      : 0;

    if (unreadCount > 0) {
      await get().markAsSeen(conversationId);
    }
  },

  fetchMessages: async (conversationId: string) => {
    set((state) => ({
      messagesByConversation: {
        ...state.messagesByConversation,
        [conversationId]: {
          ...(state.messagesByConversation[conversationId] ??
            createEmptyMessagesState()),
          loading: true,
          error: null,
        },
      },
    }));

    try {
      const { messages, nextCursor } = await chatService.getMessages(
        conversationId,
        { limit: 50 }
      );
      set((state) => ({
        messagesByConversation: {
          ...state.messagesByConversation,
          [conversationId]: {
            items: messages,
            nextCursor,
            loading: false,
            loadingMore: false,
            error: null,
          },
        },
      }));
    } catch (error) {
      const msg = getErrorMessage(error, "Không thể tải tin nhắn.");
      set((state) => ({
        messagesByConversation: {
          ...state.messagesByConversation,
          [conversationId]: {
            ...(state.messagesByConversation[conversationId] ??
              createEmptyMessagesState()),
            loading: false,
            error: msg,
          },
        },
      }));
      toast.error(msg);
    }
  },

  loadMoreMessages: async (conversationId: string) => {
    const current = get().messagesByConversation[conversationId];
    if (
      !current ||
      !current.nextCursor ||
      current.loading ||
      current.loadingMore
    ) {
      return;
    }

    set((state) => ({
      messagesByConversation: {
        ...state.messagesByConversation,
        [conversationId]: {
          ...current,
          loadingMore: true,
          error: null,
        },
      },
    }));

    try {
      const { messages, nextCursor } = await chatService.getMessages(
        conversationId,
        { limit: 50, cursor: current.nextCursor }
      );
      set((state) => {
        const latest =
          state.messagesByConversation[conversationId] ??
          createEmptyMessagesState();
        return {
          messagesByConversation: {
            ...state.messagesByConversation,
            [conversationId]: {
              items: mergeMessagesDeduplicated(latest.items, messages, "prepend"),
              nextCursor,
              loading: false,
              loadingMore: false,
              error: null,
            },
          },
        };
      });
    } catch (error) {
      const msg = getErrorMessage(error, "Không thể tải thêm tin nhắn cũ.");
      set((state) => {
        const latest =
          state.messagesByConversation[conversationId] ??
          createEmptyMessagesState();
        return {
          messagesByConversation: {
            ...state.messagesByConversation,
            [conversationId]: {
              ...latest,
              loadingMore: false,
              error: msg,
            },
          },
        };
      });
      toast.error(msg);
    }
  },

  sendDirectMessage: async (
    recipientId: string,
    content: string,
    conversationId?: string,
    attachment?: MessageAttachmentPayload
  ) => {
    const trimmedContent = content.trim();
    const imgUrl = attachment?.imgUrl?.trim() || undefined;
    const fileUrl = attachment?.fileUrl?.trim() || undefined;
    if (!trimmedContent && !imgUrl && !fileUrl) return null;

    const myUserId = useAuthStore.getState().user?._id;
    set({ sendingMessage: true });

    try {
      const message = await chatService.sendDirectMessage({
        recipientId,
        conversationId,
        content: trimmedContent || undefined,
        imgUrl,
        fileUrl,
        fileName: attachment?.fileName,
        fileType: attachment?.fileType,
        fileSize: attachment?.fileSize,
      });

      let needsRefresh = false;
      set((state) => {
        const convoId = message.conversationId;
        const currentMessages =
          state.messagesByConversation[convoId] ?? createEmptyMessagesState();
        const { updated, found } = moveConversationToTopWithMessage(
          state.conversations,
          message,
          myUserId
        );
        needsRefresh = !found;

        return {
          conversations: updated,
          activeConversationId: state.activeConversationId ?? convoId,
          messagesByConversation: {
            ...state.messagesByConversation,
            [convoId]: {
              ...currentMessages,
              items: mergeMessagesDeduplicated(
                currentMessages.items,
                [message],
                "append"
              ),
            },
          },
        };
      });

      if (needsRefresh) {
        await get().fetchConversations();
      }

      return message;
    } catch (error) {
      toast.error(getErrorMessage(error, "Không thể gửi tin nhắn."));
      return null;
    } finally {
      set({ sendingMessage: false });
    }
  },

  sendGroupMessage: async (
    conversationId: string,
    content: string,
    attachment?: MessageAttachmentPayload
  ) => {
    const trimmedContent = content.trim();
    const imgUrl = attachment?.imgUrl?.trim() || undefined;
    const fileUrl = attachment?.fileUrl?.trim() || undefined;
    if (!trimmedContent && !imgUrl && !fileUrl) return null;

    const myUserId = useAuthStore.getState().user?._id;
    set({ sendingMessage: true });

    try {
      const message = await chatService.sendGroupMessage({
        conversationId,
        content: trimmedContent || undefined,
        imgUrl,
        fileUrl,
        fileName: attachment?.fileName,
        fileType: attachment?.fileType,
        fileSize: attachment?.fileSize,
      });

      set((state) => {
        const currentMessages =
          state.messagesByConversation[conversationId] ??
          createEmptyMessagesState();
        const { updated } = moveConversationToTopWithMessage(
          state.conversations,
          message,
          myUserId
        );

        return {
          conversations: updated,
          messagesByConversation: {
            ...state.messagesByConversation,
            [conversationId]: {
              ...currentMessages,
              items: mergeMessagesDeduplicated(
                currentMessages.items,
                [message],
                "append"
              ),
            },
          },
        };
      });

      return message;
    } catch (error) {
      toast.error(getErrorMessage(error, "Không thể gửi tin nhắn nhóm."));
      return null;
    } finally {
      set({ sendingMessage: false });
    }
  },

  createConversation: async (payload: CreateConversationPayload) => {
    try {
      const conversation = await chatService.createConversation(payload);
      set((state) => {
        const rest = state.conversations.filter(
          (c) => c._id !== conversation._id
        );
        return {
          conversations: [conversation, ...rest],
          activeConversationId: conversation._id,
        };
      });

      if (!get().messagesByConversation[conversation._id]) {
        await get().fetchMessages(conversation._id);
      }

      return conversation;
    } catch (error) {
      toast.error(getErrorMessage(error, "Không thể tạo cuộc trò chuyện."));
      return null;
    }
  },

  markAsSeen: async (conversationId: string) => {
    const myUserId = useAuthStore.getState().user?._id;
    if (!myUserId) return;

    try {
      const res = await chatService.markAsSeen(conversationId);
      set((state) => ({
        conversations: state.conversations.map((c) => {
          if (c._id !== conversationId) return c;
          return {
            ...c,
            seenBy: res.seenBy.length > 0 ? res.seenBy : c.seenBy,
            unreadCounts: {
              ...c.unreadCounts,
              [myUserId]: 0,
            },
          };
        }),
      }));
    } catch {
      // Fail silently for background seen tracking
    }
  },

  handleIncomingMessage: ({ message, conversation }) => {
    if (!message || !message._id || !message.conversationId) return;

    const myUserId = useAuthStore.getState().user?._id;
    const isFromOther = Boolean(myUserId && message.senderId !== myUserId);
    const isActive = get().activeConversationId === message.conversationId;
    const shouldMarkSeen = isFromOther && isActive;
    const incrementUnreadForMe = isFromOther && !isActive;

    let needsRefresh = false;

    set((state) => {
      const convoId = message.conversationId;
      const existingConvoMessages = state.messagesByConversation[convoId];
      const alreadyHasMessage =
        existingConvoMessages?.items.some((m) => m._id === message._id) ?? false;

      const { updated, found } = moveConversationToTopWithMessage(
        state.conversations,
        message,
        myUserId,
        {
          incrementUnreadForMe: alreadyHasMessage ? false : incrementUnreadForMe,
          incomingConversation: conversation,
        }
      );

      needsRefresh = !found;

      const nextMessagesByConversation = existingConvoMessages
        ? {
            ...state.messagesByConversation,
            [convoId]: {
              ...existingConvoMessages,
              items: mergeMessagesDeduplicated(
                existingConvoMessages.items,
                [message],
                "append"
              ),
            },
          }
        : isActive
          ? {
              ...state.messagesByConversation,
              [convoId]: {
                ...createEmptyMessagesState(),
                items: [message],
              },
            }
          : state.messagesByConversation;

      return {
        conversations: updated,
        messagesByConversation: nextMessagesByConversation,
      };
    });

    if (needsRefresh) {
      void get().fetchConversations();
    }

    if (shouldMarkSeen) {
      void get().markAsSeen(message.conversationId);
    }
  },

  handleReadMessage: ({ conversationId, seenBy, userId }) => {
    set((state) => ({
      conversations: state.conversations.map((c) => {
        if (c._id !== conversationId) return c;
        return {
          ...c,
          seenBy,
          unreadCounts: {
            ...c.unreadCounts,
            [userId]: 0,
          },
        };
      }),
    }));
  },

  handleNewGroup: (conversation) => {
    if (!conversation || !conversation._id) return;
    set((state) => {
      if (state.conversations.some((c) => c._id === conversation._id)) {
        return state;
      }
      return {
        conversations: [conversation, ...state.conversations],
      };
    });
  },

  reset: () => {
    set(initialState);
  },
}));
