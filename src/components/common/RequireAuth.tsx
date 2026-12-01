import { Navigate, useLocation } from "react-router-dom";
import { useAuthStore } from "@/src/store/authStore";
import { HOME_AFTER_LOGIN, PLANS_ENABLED } from "@/src/config/features";

export default function RequireAuth({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const user = useAuthStore((s) => s.user);
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const onOnboarding = location.pathname.startsWith("/onboarding");

  // Plans (and the onboarding that creates them) are hidden: no onboarding gate.
  if (!PLANS_ENABLED) {
    return onOnboarding ? <Navigate to={HOME_AFTER_LOGIN} replace /> : <>{children}</>;
  }

  if (!user?.onboarding_completed && !onOnboarding) {
    return <Navigate to="/onboarding" replace />;
  }

  if (user?.onboarding_completed && onOnboarding) {
    return <Navigate to="/plans/create" replace />;
  }

  return <>{children}</>;
}
