import { useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Cookie,
  Database,
  KeyRound,
  Mail,
  RefreshCw,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";
import { toast } from "sonner";
import Logout from "@/components/auth/Logout";
import { MojiLogo } from "@/components/moji-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useAuthStore } from "@/stores/useAuthStore";

const getInitials = (displayName?: string) => {
  if (!displayName) return "MJ";
  const parts = displayName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const formatDate = (iso?: string) => {
  if (!iso) return "Vừa tạo";
  return new Date(iso).toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const LoginOkPage = () => {
  const { user, accessToken, fetchMe, refresh } = useAuthStore();
  const [refreshing, setRefreshing] = useState(false);
  const [fetching, setFetching] = useState(false);

  const handleTestRefresh = async () => {
    setRefreshing(true);
    const ok = await refresh();
    setRefreshing(false);
    if (ok) {
      toast.success("Đã làm mới Access Token thành công bằng Refresh Cookie!");
    } else {
      toast.error("Không thể làm mới phiên đăng nhập.");
    }
  };

  const handleReloadProfile = async () => {
    setFetching(true);
    const ok = await fetchMe();
    setFetching(false);
    if (ok) {
      toast.success("Đã tải lại thông tin người dùng từ /api/users/me");
    }
  };

  return (
    <div className="min-h-screen bg-moji-surface">
      <header className="sticky top-0 z-10 border-b border-border/70 bg-card/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <MojiLogo size="sm" />
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Logout variant="outline" />
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6">
        <Card className="overflow-hidden border-border/70 shadow-lg shadow-primary/5">
          <div className="h-24 bg-gradient-purple" />
          <CardContent className="relative pt-0">
            <div className="-mt-12 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex items-end gap-4">
                <Avatar className="size-24 border-4 border-card shadow-md">
                  <AvatarImage src={user?.avatarUrl} alt={user?.displayName} />
                  <AvatarFallback className="text-2xl">
                    {getInitials(user?.displayName)}
                  </AvatarFallback>
                </Avatar>
                <div className="pb-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl font-bold tracking-tight">
                      {user?.displayName}
                    </h1>
                    <Badge variant="success">
                      <CheckCircle2 className="size-3.5" />
                      Đăng nhập thành công
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    @{user?.username}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pb-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleReloadProfile}
                  disabled={fetching}
                >
                  <RefreshCw
                    className={`size-3.5 ${fetching ? "animate-spin" : ""}`}
                  />
                  Tải lại hồ sơ
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleTestRefresh}
                  disabled={refreshing}
                >
                  <KeyRound
                    className={`size-3.5 ${refreshing ? "animate-spin" : ""}`}
                  />
                  Làm mới phiên (Refresh Token)
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-6 md:grid-cols-2">
          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <UserIcon className="size-5 text-primary" />
                Thông tin tài khoản
              </CardTitle>
              <CardDescription>
                Dữ liệu được trả về từ API bảo vệ{" "}
                <code className="rounded bg-muted px-1.5 py-0.5 text-xs">
                  GET /api/users/me
                </code>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between gap-4 text-sm">
                <span className="flex items-center gap-2 text-muted-foreground">
                  <Mail className="size-4" />
                  Email
                </span>
                <span className="font-medium">{user?.email}</span>
              </div>
              <Separator />
              <div className="flex items-center justify-between gap-4 text-sm">
                <span className="flex items-center gap-2 text-muted-foreground">
                  <UserIcon className="size-4" />
                  Username
                </span>
                <span className="font-medium">@{user?.username}</span>
              </div>
              <Separator />
              <div className="flex items-center justify-between gap-4 text-sm">
                <span className="flex items-center gap-2 text-muted-foreground">
                  <Database className="size-4" />
                  User ID
                </span>
                <code className="rounded bg-muted px-2 py-0.5 text-xs font-mono">
                  {user?._id}
                </code>
              </div>
              <Separator />
              <div className="flex items-center justify-between gap-4 text-sm">
                <span className="flex items-center gap-2 text-muted-foreground">
                  <Calendar className="size-4" />
                  Ngày tạo
                </span>
                <span className="font-medium">{formatDate(user?.createdAt)}</span>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <ShieldCheck className="size-5 text-primary" />
                Trạng thái xác thực
              </CardTitle>
              <CardDescription>
                Quản lý bởi Zustand store, JWT Access Token và HttpOnly Cookie
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-start justify-between gap-3 rounded-xl border bg-muted/40 p-3.5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <KeyRound className="size-4 text-primary" />
                    Access Token (JWT)
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Lưu trong bộ nhớ tạm (Zustand), hết hạn sau 30 phút.
                  </p>
                </div>
                <Badge variant="success">
                  {accessToken ? "Đang hoạt động" : "Trống"}
                </Badge>
              </div>

              <div className="flex items-start justify-between gap-3 rounded-xl border bg-muted/40 p-3.5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Cookie className="size-4 text-primary" />
                    Refresh Token (HttpOnly Cookie)
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Tự động gửi qua Cookie &amp; đối chiếu với Session trên
                    MongoDB.
                  </p>
                </div>
                <Badge variant="secondary">Đã bảo vệ</Badge>
              </div>

              {accessToken && (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">
                    Xem trước Access Token (rút gọn):
                  </p>
                  <code className="block truncate rounded-lg border bg-muted/60 px-3 py-2 text-xs font-mono text-muted-foreground">
                    {accessToken.slice(0, 48)}...{accessToken.slice(-16)}
                  </code>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="flex justify-end">
          <Logout />
        </div>
      </main>
    </div>
  );
};

export default LoginOkPage;
