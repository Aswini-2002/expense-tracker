import { logout } from "@/app/actions";
import { Icon } from "@/components/Icons";
import NavLinks from "@/components/NavLinks";

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-brand-ink">
        <Icon name="wallet" size={20} />
      </span>
      <span className="text-[15px] font-semibold tracking-tight">Daily Ledger</span>
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen md:grid md:grid-cols-[15rem_1fr]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-line px-4 py-6 md:flex">
        <div className="px-2 pb-8">
          <Brand />
        </div>
        <nav className="flex flex-col gap-1">
          <NavLinks variant="side" />
        </nav>
        <form action={logout} className="mt-auto">
          <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink-2 transition hover:bg-surface-2 hover:text-ink">
            <Icon name="lock" /> Lock app
          </button>
        </form>
      </aside>

      <div className="min-w-0">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-bg/85 px-4 py-3 backdrop-blur md:hidden">
          <Brand />
          <form action={logout}>
            <button aria-label="Lock app" className="grid h-9 w-9 place-items-center rounded-xl text-ink-2 hover:bg-surface">
              <Icon name="lock" size={19} />
            </button>
          </form>
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 pb-32 pt-5 md:px-8 md:pb-12 md:pt-8">{children}</main>
      </div>

      {/* Mobile bottom tabs */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <NavLinks variant="tabs" />
      </nav>
    </div>
  );
}
