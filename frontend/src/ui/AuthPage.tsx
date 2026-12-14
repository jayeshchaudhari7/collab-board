import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Check, Layers3, LoaderCircle, LockKeyhole, Mail, Sparkles } from "lucide-react";
import { useAuth, useLoginMutation, useRegisterMutation } from "../hooks";

function apiMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "data" in error) {
    const data = error.data;
    if (typeof data === "object" && data !== null && "message" in data && typeof data.message === "string") return data.message;
  }
  return "Something went wrong. Please try again.";
}

export default function AuthPage({ register = false }: { register?: boolean }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { accessToken: token, signIn } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [login, loginState] = useLoginMutation();
  const [createAccount, registerState] = useRegisterMutation();
  const busy = loginState.isLoading || registerState.isLoading;
  const error = loginState.error ?? registerState.error;

  if (token) return <Navigate to="/" replace />;

  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      const result = register
        ? await createAccount({ name, email, password }).unwrap()
        : await login({ email, password }).unwrap();
      signIn(result);
      const redirect = params.get("redirect") ?? sessionStorage.getItem("authRedirect");
      const safeRedirect = redirect && redirect.startsWith("/")
        && !redirect.startsWith("//")
        && !redirect.includes("\\")
        && !/[\u0000-\u001f]/.test(redirect);
      sessionStorage.removeItem("authRedirect");
      navigate(safeRedirect ? redirect : "/", { replace: true });
    } catch {
      // RTK Query exposes the request error beside the form.
    }
  }

  return (
    <main className="min-h-screen bg-[#f7f7fa] px-5 py-10">
      <div className="mx-auto grid min-h-[calc(100vh-5rem)] max-w-6xl overflow-hidden rounded-[28px] bg-white shadow-[0_24px_90px_rgba(34,30,65,.09)] lg:grid-cols-[1.05fr_.95fr]">
        <section className="relative hidden flex-col justify-between overflow-hidden bg-[#6252df] p-12 text-white lg:flex">
          <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full border border-white/15" />
          <div className="absolute -bottom-48 -left-28 h-[30rem] w-[30rem] rounded-full border border-white/15" />
          <div className="relative flex items-center gap-3 text-lg font-bold"><span className="grid h-10 w-10 place-items-center rounded-xl bg-white/15"><Layers3 size={21} /></span> collab board</div>
          <div className="relative max-w-lg">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium"><Sparkles size={14} /> Your team, in sync</div>
            <h1 className="text-4xl font-semibold leading-[1.15] tracking-tight">Make good work happen, together.</h1>
            <p className="mt-5 max-w-md text-sm leading-6 text-white/75">A calm, clear place to plan projects, share progress, and keep every teammate moving forward.</p>
            <div className="mt-9 space-y-3">
              {["One view for all your projects", "Real-time updates that keep everyone aligned", "Thoughtful tools, less busywork"].map((item) => (
                <div key={item} className="flex items-center gap-3 text-sm text-white/90"><span className="grid h-5 w-5 place-items-center rounded-full bg-white/20"><Check size={12} /></span>{item}</div>
              ))}
            </div>
          </div>
          <p className="relative text-xs text-white/55">A little more focus. A lot more flow.</p>
        </section>

        <section className="flex items-center justify-center px-6 py-10 sm:px-12">
          <div className="w-full max-w-[390px]">
            <div className="mb-10 flex items-center gap-2 font-bold text-ink lg:hidden"><span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-500 text-white"><Layers3 size={19} /></span> collab board</div>
            <p className="text-sm font-semibold text-brand-600">{register ? "START YOUR WORKSPACE" : "WELCOME BACK"}</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-ink">{register ? "Create your account" : "Sign in to your account"}</h2>
            <p className="mt-2 text-sm text-slate-500">{register ? "Bring your team together in one place." : "Pick up right where your team left off."}</p>
            {params.get("oauth") === "failed" && <p role="alert" className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">Google sign-in could not be completed. Please try again.</p>}

            <a href="/api/v1/auth/google" onClick={() => {
              const redirect = params.get("redirect");
              if (redirect?.startsWith("/") && !redirect.startsWith("//") && !redirect.includes("\\")) sessionStorage.setItem("authRedirect", redirect);
            }} className="mt-8 flex h-11 w-full items-center justify-center gap-3 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 transition hover:bg-slate-50">
              <span className="font-bold text-base text-[#4285f4]">G</span> Continue with Google
            </a>
            <div className="my-6 flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200" />or continue with email<span className="h-px flex-1 bg-slate-200" /></div>

            <form onSubmit={submit} className="space-y-4">
              {register && <label className="block text-sm font-medium text-slate-700">Full name<input required minLength={2} maxLength={50} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} className="form-input mt-2" placeholder="Alex Morgan" /></label>}
              <label className="block text-sm font-medium text-slate-700">Email address<div className="relative mt-2"><Mail size={17} className="absolute left-3.5 top-3.5 text-slate-400" /><input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="form-input pl-10" placeholder="you@company.com" /></div></label>
              <label className="block text-sm font-medium text-slate-700">Password<div className="relative mt-2"><LockKeyhole size={17} className="absolute left-3.5 top-3.5 text-slate-400" /><input required minLength={register ? 8 : 1} type="password" autoComplete={register ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} className="form-input pl-10" placeholder={register ? "At least 8 characters" : "Enter your password"} /></div></label>
              {!register && <div className="text-right"><Link to="/forgot-password" className="text-xs font-medium text-brand-600 hover:text-brand-700">Forgot password?</Link></div>}
              {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{apiMessage(error)}</p>}
              <button disabled={busy} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-500 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-600 disabled:opacity-60">
                {busy ? <LoaderCircle size={17} className="animate-spin" /> : <>{register ? "Create account" : "Sign in"} <ArrowRight size={16} /></>}
              </button>
            </form>
            <p className="mt-7 text-center text-sm text-slate-500">{register ? "Already have an account?" : "New to Collab Board?"}{" "}<Link to={`${register ? "/login" : "/register"}${params.get("redirect") ? `?redirect=${encodeURIComponent(params.get("redirect") ?? "")}` : ""}`} className="font-semibold text-brand-600 hover:text-brand-700">{register ? "Sign in" : "Create an account"}</Link></p>
            <p className="mt-8 text-center text-[11px] leading-5 text-slate-400">By continuing, you agree to our Terms of Service and Privacy Policy.</p>
          </div>
        </section>
      </div>
    </main>
  );
}
