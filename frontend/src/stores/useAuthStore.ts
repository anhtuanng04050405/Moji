import axios from "axios";
import { toast } from "sonner";
import { create } from "zustand";
import { authService } from "@/services/authService";
import type { AuthState } from "@/types/store";

const getErrorMessage = (error: unknown, fallback: string) => {
  if (axios.isAxiosError(error)) {
    const msg = error.response?.data?.message;
    if (typeof msg === "string" && msg.trim().length > 0) {
      return msg;
    }
  }
  return fallback;
};

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: null,
  user: null,
  loading: false,

  setAccessToken: (accessToken) => {
    set({ accessToken });
  },

  setUser: (user) => {
    set({ user });
  },

  clearState: () => {
    set({ accessToken: null, user: null, loading: false });
  },

  signUp: async (username, password, email, firstName, lastName) => {
    try {
      set({ loading: true });
      await authService.signUp(username, password, email, firstName, lastName);
      toast.success("Đăng ký thành công! Bạn sẽ được chuyển sang trang đăng nhập.");
      return true;
    } catch (error) {
      console.error("signUp error:", error);
      toast.error(getErrorMessage(error, "Đăng ký không thành công."));
      return false;
    } finally {
      set({ loading: false });
    }
  },

  signIn: async (username, password) => {
    try {
      set({ loading: true });
      const { accessToken } = await authService.signIn(username, password);
      get().setAccessToken(accessToken);
      await get().fetchMe();
      toast.success("Chào mừng bạn quay lại với Moji!");
      return true;
    } catch (error) {
      console.error("signIn error:", error);
      toast.error(
        getErrorMessage(error, "Đăng nhập không thành công. Vui lòng thử lại.")
      );
      return false;
    } finally {
      set({ loading: false });
    }
  },

  signOut: async () => {
    try {
      await authService.signOut();
      toast.success("Đăng xuất thành công!");
    } catch (error) {
      console.error("signOut error:", error);
      toast.error("Lỗi xảy ra khi đăng xuất.");
    } finally {
      get().clearState();
    }
  },

  fetchMe: async () => {
    try {
      set({ loading: true });
      const user = await authService.fetchMe();
      set({ user });
      return true;
    } catch (error) {
      console.error("fetchMe error:", error);
      set({ user: null, accessToken: null });
      toast.error(
        getErrorMessage(error, "Lỗi xảy ra khi lấy dữ liệu người dùng.")
      );
      return false;
    } finally {
      set({ loading: false });
    }
  },

  refresh: async () => {
    try {
      set({ loading: true });
      const { user, fetchMe, setAccessToken } = get();
      const accessToken = await authService.refresh();
      setAccessToken(accessToken);

      if (!user) {
        await fetchMe();
      }
      return true;
    } catch {
      get().clearState();
      return false;
    } finally {
      set({ loading: false });
    }
  },
}));
