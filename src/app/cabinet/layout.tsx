import Link from "next/link";

import { requireInmate } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { logoutAction } from "@/actions/auth";
import { CabinetNav } from "./nav";

export default async function CabinetLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireInmate();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-ink-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/cabinet" className="flex min-w-0 items-center gap-2.5">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-lg"
              aria-hidden="true"
            >
              🍱
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold text-ink-900">
                {user.fullName}
              </span>
              <span className="block truncate text-xs text-ink-500">
                {[user.facility, user.unit].filter(Boolean).join(" · ") ||
                  `Логин: ${user.login}`}
              </span>
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-2">
            <div className="rounded-xl bg-emerald-50 px-3 py-1.5 text-right ring-1 ring-emerald-200">
              <span className="block text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                Баланс
              </span>
              <span className="tnum block text-base font-bold leading-tight text-emerald-900">
                {formatMoney(user.balance)}
              </span>
            </div>
            <form action={logoutAction}>
              <button
                type="submit"
                title="Выйти"
                aria-label="Выйти"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-500 ring-1 ring-ink-200 transition hover:bg-ink-100 hover:text-ink-900"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
              </button>
            </form>
          </div>
        </div>

        <CabinetNav />
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
