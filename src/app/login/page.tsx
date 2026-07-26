import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth";
import { ROLE } from "@/lib/constants";
import { Card } from "@/components/ui";
import { LoginForm } from "./login-form";

export const metadata = { title: "Вход — Sálemdeme" };

export default async function LoginPage() {
  // Уже авторизован — незачем показывать форму
  const user = await getCurrentUser();
  if (user) redirect(user.role === ROLE.ADMIN ? "/admin" : "/cabinet");

  return (
    <main className="flex min-h-dvh items-center justify-center bg-ink-100 px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-7 text-center">
          <div
            className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-500 text-3xl shadow-lg shadow-brand-500/25"
            aria-hidden="true"
          >
            🍱
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-900">
            Sálemdeme
          </h1>
          <p className="mt-1 text-sm text-ink-500">
            Вход в лицевой счёт
          </p>
        </div>

        <Card className="p-6">
          <LoginForm />
        </Card>

        <p className="mt-5 text-center text-xs leading-relaxed text-ink-500">
          Самостоятельная регистрация не предусмотрена.
          <br />
          Логин и пароль выдаёт администратор.
        </p>
      </div>
    </main>
  );
}
