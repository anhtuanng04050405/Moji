import api from "@/lib/axios";
import type { FriendRequestItem, FriendSummary } from "@/types/chat";

export interface FriendRequestsResponse {
  sent: FriendRequestItem[];
  received: FriendRequestItem[];
}

export interface SendFriendRequestResponse {
  message: string;
  requestId: string;
  request: FriendRequestItem;
}

export interface AcceptFriendRequestResponse {
  message: string;
  newFriend: FriendSummary | null;
}

export const friendService = {
  getFriends: async (): Promise<FriendSummary[]> => {
    const res = await api.get<{ friends: FriendSummary[] }>("/friends");
    return res.data.friends ?? [];
  },

  getFriendRequests: async (): Promise<FriendRequestsResponse> => {
    const res = await api.get<FriendRequestsResponse>("/friends/requests");
    return {
      sent: res.data.sent ?? [],
      received: res.data.received ?? [],
    };
  },

  searchUserByUsername: async (
    username: string
  ): Promise<FriendSummary | null> => {
    const res = await api.get<{ user: FriendSummary | null }>("/users/search", {
      params: { username: username.trim() },
    });
    return res.data.user ?? null;
  },

  sendFriendRequest: async (
    to: string,
    message?: string
  ): Promise<SendFriendRequestResponse> => {
    const res = await api.post<SendFriendRequestResponse>("/friends/requests", {
      to,
      message: message?.trim() || undefined,
    });
    return res.data;
  },

  acceptFriendRequest: async (
    requestId: string
  ): Promise<AcceptFriendRequestResponse> => {
    const res = await api.post<AcceptFriendRequestResponse>(
      `/friends/requests/${requestId}/accept`
    );
    return res.data;
  },

  declineFriendRequest: async (requestId: string): Promise<void> => {
    await api.post(`/friends/requests/${requestId}/decline`);
  },
};
