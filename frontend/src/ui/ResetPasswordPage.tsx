import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useResetPasswordMutation } from "../hooks";

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const location = useLocation();
  const [password, setPassword] = useState("");
  const [resetPassword, state] = useResetPasswordMutation();
  const navigate = useNavigate();
  async function submit(event: FormEvent) {
    event.preventDefault();
    const token = params.get("token") ?? new URLSearchParams(location.hash.slice(1)).get("token");
    if (!token) return;
    try {
      await resetPassword({ token, password }).unwrap();
      navigate("/login?passwordReset=success", { replace: true });
    } catch {
      // The API error is shown inline below.
    }
  }
  const resetToken = params.get("token") ?? new URLSearchParams(location.hash.slice(1)).get("token");
  return (
    <main className="grid min-h-screen place-items-center bg-[#f7f7fa] p-5">
      <section className="w-full max-w-md rounded-3xl bg-white p-8 shadow-card sm:p-10">
        <h1 className="text-2xl font-semibold text-ink">Choose a new password</h1>
        <p className="mt-2 text-sm text-slate-500">Use at least 8 characters, including a letter and a number.</p>
        <form onSubmit={submit} className="mt-7 space-y-4">
          <input required minLength={8} type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="form-input" placeholder="New password" />
          {state.error && <p role="alert" className="text-sm text-rose-600">That reset link is invalid or has expired.</p>}
          <button disabled={!resetToken || state.isLoading} className="primary-button w-full">Reset password</button>
        </form>
        {!resetToken && <p className="mt-4 text-sm text-rose-600">This reset link is missing its token.</p>}
        <Link to="/login" className="mt-6 inline-block text-sm font-medium text-brand-600">Back to sign in</Link>
      </section>
    </main>
  );
}
