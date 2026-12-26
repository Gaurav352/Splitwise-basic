import { Navigate, useLocation } from "react-router-dom";
import { useAuthStore } from "../store/useAuthStore.js";
import { LoadingState } from "./LoadingState.jsx";

export function ProtectedRoute({ children }) {
  const { isAuthenticated, isChecking } = useAuthStore();
  const location = useLocation();

  if (isChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <LoadingState label="Checking session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}
