import { useEffect, useRef, useState } from "react";
import axios from "axios";
import {
  ArrowLeft,
  Camera,
  Loader2,
  LogOut,
  Mail,
  Phone,
  Save,
  User as UserIcon,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { UserAvatar } from "@/components/chat/UserAvatar";
import { MojiLogo } from "@/components/moji-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { userService } from "@/services/userService";
import { useAuthStore } from "@/stores/useAuthStore";
import { useChatStore } from "@/stores/useChatStore";
import { useFriendStore } from "@/stores/useFriendStore";
import { useSocketStore } from "@/stores/useSocketStore";

const ALLOWED_AVATAR_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
];
const MAX_AVATAR_SIZE = 5 * 1024 * 1024;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const getErrorMessage = (error: unknown, fallback: string) => {
  if (axios.isAxiosError(error)) {
    const msg = error.response?.data?.message;
    if (typeof msg === "string" && msg.trim().length > 0) {
      return msg;
    }
  }
  return fallback;
};

const ProfilePage = () => {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const signOut = useAuthStore((s) => s.signOut);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState(user?.displayName ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [bio, setBio] = useState(user?.bio ?? "");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(user?.displayName ?? "");
    setEmail(user?.email ?? "");
    setPhone(user?.phone ?? "");
    setBio(user?.bio ?? "");
  }, [user]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleLogout = async () => {
    useSocketStore.getState().disconnectSocket();
    useChatStore.getState().reset();
    useFriendStore.getState().reset();
    await signOut();
    navigate("/signin", { replace: true });
  };

  const handleAvatarChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setAvatarError(null);

    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      const msg = "Định dạng không hợp lệ. Chỉ chấp nhận JPEG, PNG, WEBP, GIF.";
      setAvatarError(msg);
      toast.error(msg);
      return;
    }

    if (file.size > MAX_AVATAR_SIZE) {
      const msg = "Ảnh đại diện không được vượt quá 5MB.";
      setAvatarError(msg);
      toast.error(msg);
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    const localPreview = URL.createObjectURL(file);
    setPreviewUrl(localPreview);
    setUploadingAvatar(true);

    try {
      const res = await userService.uploadAvatar(file);
      setUser(res.user);
      toast.success(res.message || "Cập nhật ảnh đại diện thành công!");
      URL.revokeObjectURL(localPreview);
      setPreviewUrl(null);
    } catch (error) {
      const msg = getErrorMessage(
        error,
        "Không thể tải lên ảnh đại diện. Vui lòng thử lại."
      );
      setAvatarError(msg);
      toast.error(msg);
      URL.revokeObjectURL(localPreview);
      setPreviewUrl(null);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = displayName.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();
    const trimmedBio = bio.trim();

    if (!trimmedName) {
      setFormError("Tên hiển thị không được để trống.");
      return;
    }

    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setFormError("Email không hợp lệ.");
      return;
    }

    if (trimmedBio.length > 500) {
      setFormError("Giới thiệu bản thân tối đa 500 ký tự.");
      return;
    }

    setSaving(true);
    try {
      const updatedUser = await userService.updateProfile({
        displayName: trimmedName,
        email: trimmedEmail,
        phone: trimmedPhone,
        bio: trimmedBio,
      });
      setUser(updatedUser);
      toast.success("Cập nhật hồ sơ thành công!");
    } catch (error) {
      const msg = getErrorMessage(
        error,
        "Không thể cập nhật thông tin hồ sơ."
      );
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-moji-surface">
      <header className="sticky top-0 z-10 border-b border-border/70 bg-card/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-2 sm:gap-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => navigate("/")}
              className="gap-1.5"
            >
              <ArrowLeft className="size-4" />
              <span className="hidden sm:inline">Quay lại chat</span>
            </Button>
            <Separator orientation="vertical" className="h-5" />
            <MojiLogo size="sm" />
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleLogout()}
              className="text-destructive hover:text-destructive"
            >
              <LogOut className="size-4" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
        <Card className="overflow-hidden border-border/70 shadow-lg shadow-primary/5">
          <div className="h-24 bg-gradient-purple" />
          <CardContent className="relative pt-0 pb-6">
            <div className="-mt-11 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex flex-col items-center gap-3 text-center sm:flex-row sm:items-end sm:gap-4 sm:text-left">
                <div className="relative">
                  <UserAvatar
                    type="profile"
                    name={user?.displayName || user?.username || "Moji"}
                    avatarUrl={previewUrl || user?.avatarUrl}
                    isOnline={true}
                    showStatus={true}
                    className="border-4 border-card shadow-md"
                  />
                  {uploadingAvatar && (
                    <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/45 text-white">
                      <Loader2 className="size-6 animate-spin" />
                    </div>
                  )}
                </div>

                <div className="pb-1">
                  <h1 className="text-2xl font-bold tracking-tight">
                    {user?.displayName || "Người dùng Moji"}
                  </h1>
                  <p className="text-sm text-muted-foreground">
                    @{user?.username}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-center gap-1 sm:items-end">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={(e) => void handleAvatarChange(e)}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={uploadingAvatar}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {uploadingAvatar ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Camera className="size-4 text-primary" />
                  )}
                  {uploadingAvatar ? "Đang tải ảnh..." : "Đổi ảnh đại diện"}
                </Button>
                <span className="text-[11px] text-muted-foreground">
                  JPEG, PNG, WEBP, GIF — tối đa 5MB
                </span>
              </div>
            </div>

            {avatarError && (
              <p className="mt-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {avatarError}
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/70 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <UserIcon className="size-5 text-primary" />
              Thông tin cá nhân
            </CardTitle>
            <CardDescription>
              Chỉnh sửa tên hiển thị, email, số điện thoại và giới thiệu bản
              thân của bạn.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form
              onSubmit={(e) => void handleSaveProfile(e)}
              className="space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="profile-display-name">Tên hiển thị</Label>
                  <div className="relative">
                    <UserIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="profile-display-name"
                      value={displayName}
                      onChange={(e) => {
                        setDisplayName(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder="Nhập tên hiển thị"
                      className="pl-9"
                      disabled={saving}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="profile-username">Username</Label>
                  <Input
                    id="profile-username"
                    value={`@${user?.username ?? ""}`}
                    disabled
                    className="bg-muted/60 text-muted-foreground"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="profile-email">Email</Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="profile-email"
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder="example@email.com"
                      className="pl-9"
                      disabled={saving}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="profile-phone">Số điện thoại</Label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="profile-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder="0901 234 567"
                      className="pl-9"
                      disabled={saving}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="profile-bio">Giới thiệu bản thân</Label>
                  <span className="text-xs text-muted-foreground">
                    {bio.length}/500
                  </span>
                </div>
                <textarea
                  id="profile-bio"
                  value={bio}
                  onChange={(e) => {
                    setBio(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  maxLength={500}
                  rows={4}
                  disabled={saving}
                  placeholder="Viết vài dòng giới thiệu về bạn..."
                  className="w-full resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm shadow-xs outline-none transition-[color,box-shadow] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
                />
              </div>

              {formError && (
                <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate("/")}
                  disabled={saving}
                >
                  Hủy
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Save className="size-4" />
                  )}
                  {saving ? "Đang lưu..." : "Lưu thay đổi"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default ProfilePage;
