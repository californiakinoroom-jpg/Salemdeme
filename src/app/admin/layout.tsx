import Link from "next/link";

import { requireAdmin } from "@/lib/auth";
import { logoutAction } from "@/actions/auth";
import { AdminNav } from "./nav";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await requireAdmin();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-ink-200 bg-ink-900">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/admin" className="flex items-center gap-2.5">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-lg"
              aria-hidden="true"
            >
              🍱
            </span>
            <span>
              <span className="block text-sm font-bold text-white">
                Sálemdeme
              </span>
              <span className="block text-xs text-ink-400">
                Панель администратора
              </span>
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-ink-300 sm:block">
              {admin.fullName}
            </span>
            <form action={logoutAction}>
              <button
                type="submit"
                className="min-h-10 rounded-xl px-3 py-2 text-sm font-semibold text-ink-300 ring-1 ring-ink-600 transition hover:bg-ink-700 hover:text-white"
              >
                Выйти
              </button>
            </form>
          </div>
        </div>

        <AdminNav />
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
        {children}
      </main>
    </div>
  );
}
