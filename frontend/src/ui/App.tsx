import { useEffect } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { useAuth, useMeQuery } from "../hooks";
import AuthPage from "./AuthPage";
import Dashboard from "./Dashboard";
import ForgotPasswordPage from "./ForgotPasswordPage";
import ResetPasswordPage from "./ResetPasswordPage";
import InviteAcceptPage from "./InviteAcceptPage";

function ProtectedRoute() {
  const { accessToken: token } = useAuth();
  const { isLoading, isError } = useMeQuery(undefined, { skip: !token });
  if (!token || isError) return <Navigate to="/login" replace />;
  if (isLoading) return <div className="grid min-h-screen place-items-center text-sm text-slate-500">Loading your workspace…</div>;
  return <Dashboard />;
}

function OAuthCallback() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    const token = new URLSearchParams(window.location.hash.slice(1)).get("access_token");
    if (token) {
      signIn({ accessToken: token });
      const redirect = sessionStorage.getItem("authRedirect");
      const safeRedirect = redirect?.startsWith("/")
        && !redirect.startsWith("//")
        && !redirect.includes("\\")
        && !/[\u0000-\u001f]/.test(redirect);
      sessionStorage.removeItem("authRedirect");
      navigate(safeRedirect && redirect ? redirect : "/", { replace: true });
    } else {
      navigate("/login?oauth=failed", { replace: true });
    }
  }, [navigate, signIn]);
  return <div className="grid min-h-screen place-items-center text-sm text-slate-500">Finishing Google sign-in…</div>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage />} />
      <Route path="/register" element={<AuthPage register />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/invite/accept" element={<InviteAcceptPage />} />
      <Route path="/auth/callback" element={<OAuthCallback />} />
      <Route path="/*" element={<ProtectedRoute />} />
    </Routes>
  );
}
