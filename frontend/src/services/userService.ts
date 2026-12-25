import api from "@/lib/axios";
import type { User } from "@/types/user";

export interface UpdateProfilePayload {
  displayName?: string;
  email?: string;
  phone?: string;
  bio?: string;
}

export interface UploadAvatarResponse {
  message: string;
  avatarUrl: string;
  avatarId: string;
  user: User;
}

export const userService = {
  updateProfile: async (payload: UpdateProfilePayload): Promise<User> => {
    const res = await api.patch<{ user: User }>("/users/me", payload);
    return res.data.user;
  },

  uploadAvatar: async (file: File): Promise<UploadAvatarResponse> => {
    const formData = new FormData();
    formData.append("file", file);
    const res = await api.post<UploadAvatarResponse>(
      "/users/uploadAvatar",
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      }
    );
    return res.data;
  },
};
