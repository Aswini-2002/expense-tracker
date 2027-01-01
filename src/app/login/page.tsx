import { Icon } from "@/components/Icons";
import LoginForm from "./LoginForm";

export default function LoginPage() {
  return (
    <main className="grid min-h-screen place-items-center px-4" style={{ background: "radial-gradient(90% 60% at 50% 0%, color-mix(in oklab, var(--brand) 16%, transparent), transparent 70%)" }}>
      <div className="w-full max-w-sm">
        <div className="mb-7 text-center">
          <span className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-brand text-brand-ink shadow-[0_14px_30px_-10px_rgb(15_107_87/0.6)]">
            <Icon name="wallet" size={28} />
          </span>
          <h1 className="text-2xl font-semibold tracking-tight">Daily Ledger</h1>
          <p className="mt-1 text-sm text-ink-2">Welcome back. Enter your passcode to continue.</p>
        </div>
        <LoginForm />
        <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-ink-2">
          <Icon name="lock" size={13} /> Private to you
        </p>
      </div>
    </main>
  );
}
