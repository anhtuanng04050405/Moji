import axios from "axios";
import { toast } from "sonner";
import { create } from "zustand";
import { friendService } from "@/services/friendService";
import type { FriendRequestItem, FriendSummary } from "@/types/chat";

const getErrorMessage = (error: unknown, fallback: string) => {
  if (axios.isAxiosError(error)) {
    const msg = error.response?.data?.message;
    if (typeof msg === "string" && msg.trim().length > 0) {
      return msg;
    }
  }
  return fallback;
};

interface FriendState {
  friends: FriendSummary[];
  sentRequests: FriendRequestItem[];
  receivedRequests: FriendRequestItem[];
  loading: boolean;
  error: string | null;

  fetchFriends: () => Promise<void>;
  fetchRequests: () => Promise<void>;
  searchByUsername: (username: string) => Promise<FriendSummary | null>;
  sendRequest: (to: string, message?: string) => Promise<boolean>;
  acceptRequest: (requestId: string) => Promise<FriendSummary | null>;
  declineRequest: (requestId: string) => Promise<boolean>;
  reset: () => void;
}

const initialState = {
  friends: [] as FriendSummary[],
  sentRequests: [] as FriendRequestItem[],
  receivedRequests: [] as FriendRequestItem[],
  loading: false,
  error: null as string | null,
};

export const useFriendStore = create<FriendState>((set, get) => ({
  ...initialState,

  fetchFriends: async () => {
    try {
      set({ loading: true, error: null });
      const friends = await friendService.getFriends();
      set({ friends });
    } catch (error) {
      const msg = getErrorMessage(error, "Không thể tải danh sách bạn bè.");
      set({ error: msg });
      toast.error(msg);
    } finally {
      set({ loading: false });
    }
  },

  fetchRequests: async () => {
    try {
      set({ loading: true, error: null });
      const { sent, received } = await friendService.getFriendRequests();
      set({ sentRequests: sent, receivedRequests: received });
    } catch (error) {
      const msg = getErrorMessage(error, "Không thể tải lời mời kết bạn.");
      set({ error: msg });
      toast.error(msg);
    } finally {
      set({ loading: false });
    }
  },

  searchByUsername: async (username: string) => {
    const trimmed = username.trim();
    if (!trimmed) return null;

    try {
      const user = await friendService.searchUserByUsername(trimmed);
      return user;
    } catch (error) {
      const msg = getErrorMessage(error, "Lỗi khi tìm kiếm người dùng.");
      toast.error(msg);
      throw new Error(msg);
    }
  },

  sendRequest: async (to: string, message?: string) => {
    try {
      const res = await friendService.sendFriendRequest(to, message);
      toast.success(res.message || "Đã gửi lời mời kết bạn!");
      await get().fetchRequests();
      return true;
    } catch (error) {
      toast.error(
        getErrorMessage(error, "Không thể gửi lời mời kết bạn.")
      );
      return false;
    }
  },

  acceptRequest: async (requestId: string) => {
    try {
      const res = await friendService.acceptFriendRequest(requestId);
      set((state) => {
        const nextReceived = state.receivedRequests.filter(
          (req) => req._id !== requestId
        );
        const alreadyExists =
          res.newFriend &&
          state.friends.some((f) => f._id === res.newFriend?._id);
        const nextFriends =
          res.newFriend && !alreadyExists
            ? [res.newFriend, ...state.friends]
            : state.friends;
        return {
          receivedRequests: nextReceived,
          friends: nextFriends,
        };
      });
      toast.success(res.message || "Đã chấp nhận lời mời kết bạn!");
      return res.newFriend;
    } catch (error) {
      toast.error(
        getErrorMessage(error, "Không thể chấp nhận lời mời kết bạn.")
      );
      return null;
    }
  },

  declineRequest: async (requestId: string) => {
    try {
      await friendService.declineFriendRequest(requestId);
      set((state) => ({
        receivedRequests: state.receivedRequests.filter(
          (req) => req._id !== requestId
        ),
      }));
      toast.success("Đã từ chối lời mời kết bạn.");
      return true;
    } catch (error) {
      toast.error(
        getErrorMessage(error, "Không thể từ chối lời mời kết bạn.")
      );
      return false;
    }
  },

  reset: () => {
    set(initialState);
  },
}));
