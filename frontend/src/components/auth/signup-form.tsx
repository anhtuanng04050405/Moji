import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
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

const signUpSchema = z.object({
  lastname: z.string().trim().min(1, "Họ bắt buộc phải có"),
  firstname: z.string().trim().min(1, "Tên bắt buộc phải có"),
  username: z
    .string()
    .trim()
    .min(3, "Tên đăng nhập phải có ít nhất 3 ký tự")
    .regex(
      /^[a-zA-Z0-9._]+$/,
      "Chỉ được dùng chữ cái không dấu, số, dấu chấm hoặc gạch dưới"
    ),
  email: z
    .string()
    .trim()
    .min(1, "Email bắt buộc phải có")
    .email("Email không đúng định dạng (ví dụ: ten@example.com)"),
  password: z.string().min(6, "Mật khẩu phải có ít nhất 6 ký tự"),
});

type SignUpFormValues = z.infer<typeof signUpSchema>;

export function SignUpForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const signUp = useAuthStore((s) => s.signUp);
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting, touchedFields, dirtyFields },
  } = useForm<SignUpFormValues>({
    resolver: zodResolver(signUpSchema),
    mode: "onTouched",
  });

  const emailValue = watch("email") || "";
  const isEmailValid =
    emailValue.length > 0 &&
    !errors.email &&
    (touchedFields.email || dirtyFields.email);

  const onSubmit = async (data: SignUpFormValues) => {
    const ok = await signUp(
      data.username,
      data.password,
      data.email,
      data.firstname,
      data.lastname
    );
    if (ok) {
      navigate("/signin", { replace: true });
    }
  };

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card className="overflow-hidden border-border/70 shadow-xl shadow-primary/5">
        <CardContent className="grid p-0 md:grid-cols-2">
          <form
            className="flex flex-col justify-center gap-4 p-6 sm:p-8"
            onSubmit={handleSubmit(onSubmit)}
            noValidate
          >
            <div className="flex flex-col items-center gap-1.5 text-center">
              <MojiLogo size="sm" />
              <h1 className="mt-1 text-2xl font-bold tracking-tight">
                Tạo tài khoản Moji
              </h1>
              <p className="text-sm text-muted-foreground">
                Điền thông tin để bắt đầu kết nối với bạn bè
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="lastname">Họ</Label>
                <Input
                  id="lastname"
                  type="text"
                  placeholder="Nguyễn"
                  aria-invalid={!!errors.lastname}
                  {...register("lastname")}
                />
                {errors.lastname && (
                  <p className="text-xs font-medium text-destructive">
                    {errors.lastname.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="firstname">Tên</Label>
                <Input
                  id="firstname"
                  type="text"
                  placeholder="Tuấn"
                  aria-invalid={!!errors.firstname}
                  {...register("firstname")}
                />
                {errors.firstname && (
                  <p className="text-xs font-medium text-destructive">
                    {errors.firstname.message}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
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

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="email">Email</Label>
                {isEmailValid && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="size-3.5" />
                    Email hợp lệ
                  </span>
                )}
              </div>
              <Input
                id="email"
                type="email"
                placeholder="ten@example.com"
                autoComplete="email"
                aria-invalid={!!errors.email}
                {...register("email")}
              />
              {errors.email && (
                <p className="text-xs font-medium text-destructive">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Mật khẩu</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Tối thiểu 6 ký tự"
                  autoComplete="new-password"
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

            <Button
              type="submit"
              size="lg"
              className="mt-1 w-full"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Đang tạo tài khoản...
                </>
              ) : (
                "Tạo tài khoản"
              )}
            </Button>

            <p className="text-center text-sm text-muted-foreground">
              Đã có tài khoản?{" "}
              <Link
                to="/signin"
                className="font-semibold text-primary underline-offset-4 hover:underline"
              >
                Đăng nhập
              </Link>
            </p>
          </form>

          <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-purple p-8 text-white md:flex">
            <div className="absolute -right-14 -top-14 size-56 rounded-full bg-white/10 blur-2xl" />
            <div className="absolute -bottom-16 -left-12 size-64 rounded-full bg-white/10 blur-2xl" />

            <div className="relative z-10">
              <span className="inline-flex rounded-full bg-white/20 px-3 py-1 text-xs font-medium backdrop-blur-sm">
                Xác thực email &amp; bảo mật
              </span>
            </div>

            <div className="relative z-10 space-y-3">
              <h2 className="text-2xl font-bold leading-snug">
                Bắt đầu hành trình trò chuyện trên Moji
              </h2>
              <p className="text-sm leading-relaxed text-white/85">
                Email của bạn được kiểm tra định dạng ngay trên biểu mẫu và xác
                minh tính duy nhất trực tiếp trên MongoDB Atlas. Mật khẩu được mã
                hóa an toàn bằng bcrypt.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
