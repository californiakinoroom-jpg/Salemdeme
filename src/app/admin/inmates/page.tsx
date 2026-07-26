import Link from "next/link";

import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ROLE } from "@/lib/constants";
import { formatDate, formatMoney } from "@/lib/money";
import { Alert, Button, Card, EmptyState, PageHeader, Pill } from "@/components/ui";
import { FiltersBar, type InmateFilters } from "./filters";
import type { Prisma } from "@/generated/prisma/client";

export const metadata = { title: "Счета — Панель администратора" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

function buildOrderBy(sort: string): Prisma.UserOrderByWithRelationInput[] {
  switch (sort) {
    case "name_asc":
      return [{ fullName: "asc" }];
    case "balance_desc":
      return [{ balance: "desc" }];
    case "balance_asc":
      return [{ balance: "asc" }];
    case "deposited_desc":
      return [{ totalDeposited: "desc" }];
    case "spent_desc":
      return [{ totalSpent: "desc" }];
    case "orders_desc":
      return [{ ordersCount: "desc" }];
    case "lastorder_desc":
      return [{ lastOrderAt: "desc" }];
    default:
      return [{ createdAt: "desc" }];
  }
}

export default async function InmatesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdmin();
  const params = await searchParams;

  const filters: InmateFilters = {
    q: first(params.q).trim(),
    status: first(params.status) || "all",
    balance: first(params.balance) || "all",
    deposits: first(params.deposits) || "all",
    facility: first(params.facility),
    sort: first(params.sort) || "created_desc",
  };

  const where: Prisma.UserWhereInput = { role: ROLE.INMATE };

  if (filters.q) {
    // searchIndex хранится в нижнем регистре — сравниваем с приведённым запросом
    where.searchIndex = { contains: filters.q.toLowerCase() };
  }
  if (filters.status === "active") where.isActive = true;
  if (filters.status === "blocked") where.isActive = false;
  if (filters.facility) where.facility = filters.facility;

  switch (filters.balance) {
    case "zero":
      where.balance = 0;
      break;
    case "positive":
      where.balance = { gt: 0 };
      break;
    case "low":
      where.balance = { lt: 2000 };
      break;
    case "rich":
      where.balance = { gt: 50000 };
      break;
  }

  if (filters.deposits === "never") where.totalDeposited = 0;
  if (filters.deposits === "has") where.totalDeposited = { gt: 0 };

  const [inmates, facilityRows] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: buildOrderBy(filters.sort),
      take: 300,
      select: {
        id: true,
        login: true,
        fullName: true,
        facility: true,
        unit: true,
        balance: true,
        totalDeposited: true,
        totalSpent: true,
        ordersCount: true,
        isActive: true,
        createdAt: true,
        lastOrderAt: true,
      },
    }),
    prisma.user.findMany({
      where: { role: ROLE.INMATE, facility: { not: null } },
      select: { facility: true },
      distinct: ["facility"],
      orderBy: { facility: "asc" },
    }),
  ]);

  const facilities = facilityRows
    .map((r) => r.facility)
    .filter((f): f is string => Boolean(f));

  return (
    <>
      <PageHeader
        title="Лицевые счета"
        subtitle="Все учётные записи осуждённых"
        action={
          <Link href="/admin/inmates/new">
            <Button>+ Создать счёт</Button>
          </Link>
        }
      />

      {first(params.deleted) && (
        <div className="mb-5">
          <Alert tone="success">Учётная запись удалена вместе со всеми данными.</Alert>
        </div>
      )}

      <FiltersBar
        filters={filters}
        facilities={facilities}
        resultCount={inmates.length}
      />

      {inmates.length === 0 ? (
        <EmptyState
          icon="👤"
          title="Ничего не найдено"
          description="Измените условия фильтра или создайте новый счёт."
          action={
            <Link href="/admin/inmates/new">
              <Button>Создать счёт</Button>
            </Link>
          }
        />
      ) : (
        <>
          {/* Таблица — на широких экранах */}
          <Card className="hidden overflow-hidden lg:block">
            <table className="w-full text-sm">
              <thead className="bg-ink-100 text-left text-xs uppercase tracking-wide text-ink-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Осуждённый</th>
                  <th className="px-4 py-3 font-semibold">Учреждение</th>
                  <th className="px-4 py-3 text-right font-semibold">Баланс</th>
                  <th className="px-4 py-3 text-right font-semibold">Зачислено</th>
                  <th className="px-4 py-3 text-right font-semibold">Потрачено</th>
                  <th className="px-4 py-3 text-right font-semibold">Заказов</th>
                  <th className="px-4 py-3 font-semibold">Статус</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {inmates.map((inmate) => (
                  <tr key={inmate.id} className="transition hover:bg-ink-50">
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/inmates/${inmate.id}`}
                        className="block font-semibold text-ink-900 hover:text-brand-600"
                      >
                        {inmate.fullName}
                      </Link>
                      <span className="text-xs text-ink-500">{inmate.login}</span>
                    </td>
                    <td className="px-4 py-3 text-ink-600">
                      {[inmate.facility, inmate.unit].filter(Boolean).join(" · ") ||
                        "—"}
                    </td>
                    <td
                      className={`tnum px-4 py-3 text-right font-bold ${
                        inmate.balance > 0 ? "text-emerald-700" : "text-ink-400"
                      }`}
                    >
                      {formatMoney(inmate.balance)}
                    </td>
                    <td className="tnum px-4 py-3 text-right text-ink-600">
                      {formatMoney(inmate.totalDeposited)}
                    </td>
                    <td className="tnum px-4 py-3 text-right text-ink-600">
                      {formatMoney(inmate.totalSpent)}
                    </td>
                    <td className="tnum px-4 py-3 text-right text-ink-600">
                      {inmate.ordersCount}
                    </td>
                    <td className="px-4 py-3">
                      {inmate.isActive ? (
                        <Pill className="bg-emerald-100 text-emerald-900 ring-emerald-200">
                          Активен
                        </Pill>
                      ) : (
                        <Pill className="bg-ink-200 text-ink-600 ring-ink-300">
                          Заблокирован
                        </Pill>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          {/* Карточки — на телефоне и планшете */}
          <div className="space-y-2.5 lg:hidden">
            {inmates.map((inmate) => (
              <Link
                key={inmate.id}
                href={`/admin/inmates/${inmate.id}`}
                className="block"
              >
                <Card className="p-4 transition active:bg-ink-50">
                  <div className="mb-2 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink-900">
                        {inmate.fullName}
                      </p>
                      <p className="truncate text-xs text-ink-500">
                        {inmate.login}
                        {inmate.facility ? ` · ${inmate.facility}` : ""}
                        {inmate.unit ? ` · ${inmate.unit}` : ""}
                      </p>
                    </div>
                    {!inmate.isActive && (
                      <Pill className="shrink-0 bg-ink-200 text-ink-600 ring-ink-300">
                        Блок
                      </Pill>
                    )}
                  </div>

                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-ink-400">
                        Баланс
                      </p>
                      <p
                        className={`tnum text-lg font-bold ${
                          inmate.balance > 0 ? "text-emerald-700" : "text-ink-400"
                        }`}
                      >
                        {formatMoney(inmate.balance)}
                      </p>
                    </div>
                    <div className="text-right text-xs text-ink-500">
                      <p className="tnum">
                        зачислено {formatMoney(inmate.totalDeposited)}
                      </p>
                      <p className="tnum">
                        потрачено {formatMoney(inmate.totalSpent)}
                      </p>
                      <p className="tnum">
                        заказов {inmate.ordersCount} · с{" "}
                        {formatDate(inmate.createdAt)}
                      </p>
                    </div>
                  </div>
                </Card>
              </Link>
            ))}
          </div>

          {inmates.length === 300 && (
            <p className="mt-4 text-center text-sm text-ink-500">
              Показаны первые 300 записей. Уточните фильтр, чтобы увидеть остальные.
            </p>
          )}
        </>
      )}
    </>
  );
}
