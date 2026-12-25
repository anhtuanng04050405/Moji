import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Navigate, Outlet } from "react-router-dom";
import { useAuthStore } from "@/stores/useAuthStore";

const ProtectedRoute = () => {
  const { accessToken, user, loading, refresh, fetchMe } = useAuthStore();
  const [starting, setStarting] = useState(true);

  useEffect(() => {
    let active = true;

    const init = async () => {
      try {
        if (!useAuthStore.getState().accessToken) {
          await refresh();
        }
        const state = useAuthStore.getState();
        if (state.accessToken && !state.user) {
          await fetchMe();
        }
      } finally {
        if (active) {
          setStarting(false);
        }
      }
    };

    init();
    return () => {
      active = false;
    };
  }, [fetchMe, refresh]);

  if (starting || loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-moji-surface">
        <Loader2 className="size-8 animate-spin text-primary" />
        <p className="text-sm font-medium text-muted-foreground">
          Đang kiểm tra phiên đăng nhập...
        </p>
      </div>
    );
  }

  if (!accessToken || !user) {
    return <Navigate to="/signin" replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
