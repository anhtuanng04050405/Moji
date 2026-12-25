import { Navigate } from "react-router-dom";
import { SignInForm } from "@/components/auth/signin-form";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAuthStore } from "@/stores/useAuthStore";

const SignInPage = () => {
  const { accessToken, user } = useAuthStore();

  if (accessToken && user) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-moji-surface p-6 md:p-10">
      <div className="fixed right-5 top-5 z-20">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-sm md:max-w-4xl">
        <SignInForm />
      </div>
    </div>
  );
};

export default SignInPage;
