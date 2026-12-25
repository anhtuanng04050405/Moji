import { io, type Socket } from "socket.io-client";
import { toast } from "sonner";
import { create } from "zustand";
import { useChatStore } from "@/stores/useChatStore";
import { useFriendStore } from "@/stores/useFriendStore";
import type { Conversation, Message } from "@/types/chat";

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL || "http://localhost:5001";

interface OnlineUsersPayload {
  userIds?: string[];
}

interface UserStatusPayload {
  userId: string;
  status: "online" | "offline";
  lastSeen?: string | null;
}

interface NewMessagePayload {
  message: Message;
  conversation?: Conversation;
}

interface ReadMessagePayload {
  conversationId: string;
  seenBy: string[];
  userId: string;
}

interface NewGroupPayload {
  conversation?: Conversation;
}

interface SocketState {
  socket: Socket | null;
  connected: boolean;
  onlineUserIds: string[];
  lastSeenByUser: Record<string, string | null>;

  connectSocket: (accessToken: string) => void;
  disconnectSocket: () => void;
  joinConversation: (conversationId: string) => void;
  leaveConversation: (conversationId: string) => void;
  isUserOnline: (userId?: string | null) => boolean;
  getUserLastSeen: (
    userId?: string | null,
    fallback?: string | null
  ) => string | null;
}

export const useSocketStore = create<SocketState>((set, get) => ({
  socket: null,
  connected: false,
  onlineUserIds: [],
  lastSeenByUser: {},

  connectSocket: (accessToken: string) => {
    if (!accessToken) return;

    const existing = get().socket;
    if (existing) {
      const existingToken = (existing.auth as { token?: string } | undefined)
        ?.token;
      if (existingToken === accessToken) {
        if (!existing.connected) {
          existing.connect();
        }
        return;
      }
      existing.removeAllListeners();
      existing.disconnect();
    }

    const socket = io(SOCKET_URL, {
      auth: { token: accessToken },
      withCredentials: true,
      transports: ["websocket", "polling"],
    });

    socket.on("connect", () => {
      set({ connected: true });
    });

    socket.on("disconnect", () => {
      set({ connected: false });
    });

    socket.on("online-users", (payload: OnlineUsersPayload | string[]) => {
      const ids = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.userIds)
          ? payload.userIds
          : [];
      set({ onlineUserIds: ids });
    });

    socket.on("user-status", (payload: UserStatusPayload) => {
      if (!payload?.userId) return;
      set((state) => {
        const nextOnlineIds =
          payload.status === "online"
            ? state.onlineUserIds.includes(payload.userId)
              ? state.onlineUserIds
              : [...state.onlineUserIds, payload.userId]
            : state.onlineUserIds.filter((id) => id !== payload.userId);

        return {
          onlineUserIds: nextOnlineIds,
          lastSeenByUser: {
            ...state.lastSeenByUser,
            [payload.userId]:
              payload.lastSeen !== undefined
                ? payload.lastSeen
                : payload.status === "offline"
                  ? new Date().toISOString()
                  : (state.lastSeenByUser[payload.userId] ?? null),
          },
        };
      });
    });

    socket.on("new-message", (payload: NewMessagePayload) => {
      if (payload?.message) {
        useChatStore.getState().handleIncomingMessage(payload);
      }
    });

    socket.on("read-message", (payload: ReadMessagePayload) => {
      if (payload?.conversationId && payload?.userId) {
        useChatStore.getState().handleReadMessage(payload);
      }
    });

    socket.on("new-group", (payload: NewGroupPayload | Conversation) => {
      const conversation =
        "conversation" in payload && payload.conversation
          ? payload.conversation
          : (payload as Conversation);
      if (conversation?._id) {
        useChatStore.getState().handleNewGroup(conversation);
        toast.info(
          `Bạn đã được thêm vào nhóm "${conversation.group?.name || "Nhóm mới"}"`
        );
      }
    });

    socket.on("friend-request:received", () => {
      void useFriendStore.getState().fetchRequests();
      toast.info("Bạn có một lời mời kết bạn mới!");
    });

    socket.on("friend-request:accepted", () => {
      void useFriendStore.getState().fetchFriends();
      void useFriendStore.getState().fetchRequests();
      toast.success("Lời mời kết bạn đã được chấp nhận!");
    });

    set({ socket });
  },

  disconnectSocket: () => {
    const socket = get().socket;
    if (socket) {
      socket.removeAllListeners();
      socket.disconnect();
    }
    set({
      socket: null,
      connected: false,
      onlineUserIds: [],
      lastSeenByUser: {},
    });
  },

  joinConversation: (conversationId: string) => {
    const socket = get().socket;
    if (!socket || !conversationId) return;
    socket.emit("join-conversation", { conversationId });
  },

  leaveConversation: (conversationId: string) => {
    const socket = get().socket;
    if (!socket || !conversationId) return;
    socket.emit("leave-conversation", { conversationId });
  },

  isUserOnline: (userId?: string | null) => {
    if (!userId) return false;
    return get().onlineUserIds.includes(userId);
  },

  getUserLastSeen: (userId?: string | null, fallback?: string | null) => {
    if (!userId) return fallback ?? null;
    const map = get().lastSeenByUser;
    if (Object.prototype.hasOwnProperty.call(map, userId)) {
      return map[userId] ?? fallback ?? null;
    }
    return fallback ?? null;
  },
}));
