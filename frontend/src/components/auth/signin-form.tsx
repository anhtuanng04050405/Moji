import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";
import { MojiLogo } from "@/components/moji-logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/useAuthStore";

const signInSchema = z.object({
  username: z.string().trim().min(1, "Tên đăng nhập bắt buộc phải có"),
  password: z.string().min(6, "Mật khẩu phải có ít nhất 6 ký tự"),
});

type SignInFormValues = z.infer<typeof signInSchema>;

export function SignInForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const signIn = useAuthStore((s) => s.signIn);
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignInFormValues>({
    resolver: zodResolver(signInSchema),
    mode: "onTouched",
  });

  const onSubmit = async (data: SignInFormValues) => {
    const ok = await signIn(data.username, data.password);
    if (ok) {
      navigate("/", { replace: true });
    }
  };

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card className="overflow-hidden border-border/70 shadow-xl shadow-primary/5">
        <CardContent className="grid p-0 md:grid-cols-2">
          <form
            className="flex flex-col justify-center gap-5 p-6 sm:p-8"
            onSubmit={handleSubmit(onSubmit)}
            noValidate
          >
            <div className="flex flex-col items-center gap-2 text-center">
              <MojiLogo size="sm" />
              <h1 className="mt-1 text-2xl font-bold tracking-tight">
                Chào mừng quay lại
              </h1>
              <p className="text-sm text-muted-foreground">
                Đăng nhập vào tài khoản Moji để tiếp tục trò chuyện
              </p>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="username">Tên đăng nhập</Label>
                <Input
                  id="username"
                  type="text"
                  placeholder="moji.user"
                  autoComplete="username"
                  aria-invalid={!!errors.username}
                  {...register("username")}
                />
                {errors.username && (
                  <p className="text-xs font-medium text-destructive">
                    {errors.username.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Mật khẩu</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••"
                    autoComplete="current-password"
                    aria-invalid={!!errors.password}
                    className="pr-10"
                    {...register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-xs font-medium text-destructive">
                    {errors.password.message}
                  </p>
                )}
              </div>
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Đang đăng nhập...
                </>
              ) : (
                "Đăng nhập"
              )}
            </Button>

            <p className="text-center text-sm text-muted-foreground">
              Chưa có tài khoản?{" "}
              <Link
                to="/signup"
                className="font-semibold text-primary underline-offset-4 hover:underline"
              >
                Đăng ký ngay
              </Link>
            </p>
          </form>

          <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-purple p-8 text-white md:flex">
            <div className="absolute -right-14 -top-14 size-56 rounded-full bg-white/10 blur-2xl" />
            <div className="absolute -bottom-16 -left-12 size-64 rounded-full bg-white/10 blur-2xl" />

            <div className="relative z-10">
              <span className="inline-flex rounded-full bg-white/20 px-3 py-1 text-xs font-medium backdrop-blur-sm">
                JWT · Refresh Token · Session
              </span>
            </div>

            <div className="relative z-10 space-y-3">
              <h2 className="text-2xl font-bold leading-snug">
                Kết nối bạn bè tức thì cùng Moji Chat
              </h2>
              <p className="text-sm text-white/85 leading-relaxed">
                Hệ thống xác thực an toàn với Access Token (JWT) lưu trong bộ nhớ
                và Refresh Token lưu trong HttpOnly Cookie.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
