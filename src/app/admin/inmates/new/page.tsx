import Link from "next/link";

import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { CreateInmateForm } from "./form";

export const metadata = { title: "Новый счёт — Панель администратора" };

export default async function NewInmatePage() {
  await requireAdmin();

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/admin/inmates"
        className="mb-4 inline-block text-sm font-semibold text-ink-500 hover:text-ink-900"
      >
        ← К списку счетов
      </Link>

      <PageHeader
        title="Создание лицевого счёта"
        subtitle="Учётную запись заводит только администратор"
      />

      <CreateInmateForm />
    </div>
  );
}
