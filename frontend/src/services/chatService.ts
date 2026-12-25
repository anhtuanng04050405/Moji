import api from "@/lib/axios";
import type {
  Conversation,
  ConversationsPagination,
  Message,
  UploadedFileResponse,
} from "@/types/chat";

export interface CreateConversationPayload {
  type: "direct" | "group";
  name?: string;
  memberIds: string[];
}

export interface ConversationsResponse {
  conversations: Conversation[];
  pagination: ConversationsPagination;
}

export interface MessagesResponse {
  messages: Message[];
  nextCursor: string | null;
}

export interface MarkAsSeenResponse {
  message: string;
  seenBy: string[];
  myUnreadCount: number;
}

export interface MessageAttachmentPayload {
  imgUrl?: string;
  fileUrl?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
}

export interface SendDirectMessagePayload extends MessageAttachmentPayload {
  recipientId: string;
  conversationId?: string;
  content?: string;
}

export interface SendGroupMessagePayload extends MessageAttachmentPayload {
  conversationId: string;
  content?: string;
}

export const chatService = {
  getConversations: async (
    page = 1,
    limit = 20
  ): Promise<ConversationsResponse> => {
    const res = await api.get<ConversationsResponse>("/conversations", {
      params: { page, limit },
    });
    return {
      conversations: res.data.conversations ?? [],
      pagination: res.data.pagination,
    };
  },

  createConversation: async (
    payload: CreateConversationPayload
  ): Promise<Conversation> => {
    const res = await api.post<{ conversation: Conversation }>(
      "/conversations",
      payload
    );
    return res.data.conversation;
  },

  getMessages: async (
    conversationId: string,
    params?: { limit?: number; cursor?: string }
  ): Promise<MessagesResponse> => {
    const res = await api.get<MessagesResponse>(
      `/conversations/${conversationId}/messages`,
      { params }
    );
    return {
      messages: res.data.messages ?? [],
      nextCursor: res.data.nextCursor ?? null,
    };
  },

  markAsSeen: async (conversationId: string): Promise<MarkAsSeenResponse> => {
    const res = await api.patch<Partial<MarkAsSeenResponse>>(
      `/conversations/${conversationId}/seen`
    );
    return {
      message: res.data.message ?? "",
      seenBy: res.data.seenBy ?? [],
      myUnreadCount: res.data.myUnreadCount ?? 0,
    };
  },

  uploadChatFile: async (file: File): Promise<UploadedFileResponse> => {
    const formData = new FormData();
    formData.append("file", file);
    const res = await api.post<UploadedFileResponse>("/uploads", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return res.data;
  },

  sendDirectMessage: async (
    payload: SendDirectMessagePayload
  ): Promise<Message> => {
    const res = await api.post<{ message: Message }>(
      "/messages/direct",
      payload
    );
    return res.data.message;
  },

  sendGroupMessage: async (
    payload: SendGroupMessagePayload
  ): Promise<Message> => {
    const res = await api.post<{ message: Message }>(
      "/messages/group",
      payload
    );
    return res.data.message;
  },
};
