import { LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/stores/useAuthStore";

interface LogoutProps {
  variant?: "default" | "outline" | "destructive" | "ghost";
  className?: string;
}

const Logout = ({ variant = "destructive", className }: LogoutProps) => {
  const signOut = useAuthStore((s) => s.signOut);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await signOut();
    navigate("/signin", { replace: true });
  };

  return (
    <Button
      type="button"
      variant={variant}
      onClick={handleLogout}
      className={className}
    >
      <LogOut className="size-4" />
      Đăng xuất
    </Button>
  );
};

export default Logout;
