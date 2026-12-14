import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { useForgotPasswordMutation } from "../hooks";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [forgotPassword, state] = useForgotPasswordMutation();
  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      await forgotPassword({ email }).unwrap();
      setSent(true);
    } catch {
      setSent(false);
    }
  }
  return (
    <main className="grid min-h-screen place-items-center bg-[#f7f7fa] p-5">
      <section className="w-full max-w-md rounded-3xl bg-white p-8 shadow-card sm:p-10">
        <Link to="/login" className="mb-8 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-ink"><ArrowLeft size={16} /> Back to sign in</Link>
        <div className="mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600"><CheckCircle2 size={23} /></div>
        <h1 className="text-2xl font-semibold text-ink">Forgot your password?</h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">Enter your email and we’ll send you a link to reset your password.</p>
        {sent ? <p role="status" className="mt-6 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700">If an account exists, a reset link has been sent.</p> : (
          <form onSubmit={submit} className="mt-7 space-y-4">
            <input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="form-input" placeholder="you@company.com" />
            {state.error && <p className="text-sm text-rose-600">Email delivery is unavailable right now. Please try again later.</p>}
            <button disabled={state.isLoading} className="primary-button w-full">Send reset link</button>
          </form>
        )}
      </section>
    </main>
  );
}
