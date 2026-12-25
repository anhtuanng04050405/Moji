export interface Participant {
  _id: string;
  username?: string;
  displayName?: string;
  avatarUrl?: string | null;
  lastSeen?: string | null;
  joinedAt?: string;
}

export interface LastMessage {
  _id?: string;
  content: string | null;
  senderId: string | Participant;
  createdAt: string | null;
}

export interface ConversationGroup {
  name?: string;
  createdBy?: string;
}

export interface Conversation {
  _id: string;
  type: "direct" | "group";
  participants: Participant[];
  group?: ConversationGroup | null;
  lastMessage: LastMessage | null;
  lastMessageAt?: string | null;
  seenBy: Array<string | Participant>;
  unreadCounts: Record<string, number>;
  createdAt?: string;
  updatedAt?: string;
}

export interface Message {
  _id: string;
  conversationId: string;
  senderId: string;
  content?: string;
  imgUrl?: string | null;
  fileUrl?: string | null;
  fileName?: string | null;
  fileType?: string | null;
  fileSize?: number | null;
  createdAt: string;
  updatedAt?: string;
}

export interface UploadedFileResponse {
  url: string;
  key: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  isImage: boolean;
}

export interface FriendSummary {
  _id: string;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  lastSeen?: string | null;
}

export interface FriendRequestItem {
  _id: string;
  from: FriendSummary | string;
  to: FriendSummary | string;
  message?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ConversationsPagination {
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
}

export interface ConversationMessagesState {
  items: Message[];
  nextCursor: string | null;
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
}
