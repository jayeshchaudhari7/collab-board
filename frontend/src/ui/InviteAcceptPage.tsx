import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAcceptInvitationMutation, useAuth } from "../hooks";

export default function InviteAcceptPage() {
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { accessToken: token } = useAuth();
  const [accept, state] = useAcceptInvitationMutation();
  const [error, setError] = useState("");
  useEffect(() => {
    if (!token) return;
    const inviteToken = params.get("token") ?? new URLSearchParams(location.hash.slice(1)).get("token");
    if (!inviteToken) {
      setError("This invitation link is missing its token.");
      return;
    }
    accept({ token: inviteToken }).unwrap()
      .then(({ workspaceId }) => navigate(`/?workspace=${workspaceId}`, { replace: true }))
      .catch(() => setError("This invitation is invalid, expired, or addressed to a different email."));
  }, [accept, location.hash, navigate, params, token]);
  if (!token) {
    const redirect = encodeURIComponent(window.location.pathname + window.location.search + window.location.hash);
    return <main className="grid min-h-screen place-items-center bg-[#f7f7fa] p-5"><div className="rounded-3xl bg-white p-9 text-center shadow-card"><h1 className="text-xl font-semibold">You’ve been invited</h1><p className="mt-2 text-sm text-slate-500">Sign in or create an account with the invited email to join this workspace.</p><div className="mt-6 flex justify-center gap-3"><Link className="primary-button" to={`/login?redirect=${redirect}`}>Sign in</Link><Link className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700" to={`/register?redirect=${redirect}`}>Create account</Link></div></div></main>;
  }
  return <main className="grid min-h-screen place-items-center bg-[#f7f7fa] p-5"><div className="rounded-3xl bg-white p-9 text-center shadow-card"><h1 className="text-xl font-semibold">{error ? "Invitation unavailable" : "Joining workspace…"}</h1>{error && <p role="alert" className="mt-3 text-sm text-rose-600">{error}</p>}{state.isLoading && <div className="mt-4 text-sm text-slate-500">Checking invitation…</div>}</div></main>;
}
