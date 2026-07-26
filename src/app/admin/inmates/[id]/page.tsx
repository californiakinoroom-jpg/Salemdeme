import Link from "next/link";
import { notFound } from "next/navigation";

import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { spentThisMonth } from "@/lib/ledger";
import { toggleActiveAction } from "@/actions/admin";
import { formatDateTime, formatMoney, formatSigned } from "@/lib/money";
import {
  ORDER_STATUS_LABEL,
  ORDER_STATUS_STYLE,
  ROLE,
  TX_TYPE_LABEL,
  type OrderStatus,
  type TxType,
} from "@/lib/constants";
import { Alert, Button, Card, Pill } from "@/components/ui";
import { DeletePanel, EditPanel, MoneyPanel, PasswordPanel } from "./panels";

export default async function InmatePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const { created } = await searchParams;

  const user = await prisma.user.findUnique({
    where: { id },
    include: {
      createdBy: { select: { fullName: true } },
      transactions: {
        orderBy: { createdAt: "desc" },
        take: 50,
        include: { admin: { select: { fullName: true } } },
      },
      orders: {
        orderBy: { createdAt: "desc" },
        take: 20,
        include: { items: true },
      },
    },
  });

  if (!user || user.role === ROLE.ADMIN) notFound();

  const monthSpent = await spentThisMonth(user.id);

  return (
    <div className="mx-auto max-w-6xl">
      <Link
        href="/admin/inmates"
        className="mb-4 inline-block text-sm font-semibold text-ink-500 hover:text-ink-900"
      >
        ← К списку счетов
      </Link>

      {created && (
        <div className="mb-5">
          <Alert tone="success">
            Счёт создан. Передайте владельцу логин и пароль — войти можно на
            странице входа.
          </Alert>
        </div>
      )}

      {/* Шапка профиля */}
      <Card className="mb-5 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-ink-900">
                {user.fullName}
              </h1>
              {user.isActive ? (
                <Pill className="bg-emerald-100 text-emerald-900 ring-emerald-200">
                  Активен
                </Pill>
              ) : (
                <Pill className="bg-ink-200 text-ink-600 ring-ink-300">
                  Заблокирован
                </Pill>
              )}
            </div>
            <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-500">
              <div>
                <dt className="inline font-semibold">Логин: </dt>
                <dd className="inline text-ink-900">{user.login}</dd>
              </div>
              {user.iin && (
                <div>
                  <dt className="inline font-semibold">ИИН: </dt>
                  <dd className="inline tnum">{user.iin}</dd>
                </div>
              )}
              {user.facility && (
                <div>
                  <dt className="inline font-semibold">Учреждение: </dt>
                  <dd className="inline">{user.facility}</dd>
                </div>
              )}
              {user.unit && (
                <div>
                  <dt className="inline font-semibold">Отряд: </dt>
                  <dd className="inline">{user.unit}</dd>
                </div>
              )}
            </dl>
            <p className="mt-2 text-xs text-ink-400">
              Счёт создан {formatDateTime(user.createdAt)}
              {user.createdBy ? ` · ${user.createdBy.fullName}` : ""}
              {user.lastLoginAt
                ? ` · последний вход ${formatDateTime(user.lastLoginAt)}`
                : " · ни разу не входил"}
            </p>
          </div>

          <form action={toggleActiveAction} className="shrink-0">
            <input type="hidden" name="userId" value={user.id} />
            <Button variant="secondary" type="submit">
              {user.isActive ? "Заблокировать доступ" : "Разблокировать"}
            </Button>
          </form>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-ink-100 pt-5 lg:grid-cols-4">
          <Metric
            label="Баланс"
            value={formatMoney(user.balance)}
            tone={user.balance > 0 ? "emerald" : undefined}
          />
          <Metric label="Всего зачислено" value={formatMoney(user.totalDeposited)} />
          <Metric label="Всего потрачено" value={formatMoney(user.totalSpent)} />
          <Metric
            label={
              user.monthlyLimit
                ? `Потрачено за месяц из ${formatMoney(user.monthlyLimit)}`
                : "Потрачено за месяц"
            }
            value={formatMoney(monthSpent)}
          />
        </div>

        {user.note && (
          <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
            <span className="font-semibold">Заметка: </span>
            {user.note}
          </p>
        )}
      </Card>

      <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
        {/* Левая колонка — управление */}
        <div className="space-y-5">
          <MoneyPanel userId={user.id} balance={user.balance} />
          <PasswordPanel userId={user.id} />
          <DeletePanel userId={user.id} login={user.login} />
        </div>

        {/* Правая колонка — данные */}
        <div className="space-y-5">
          <EditPanel user={user} />

          <Card className="overflow-hidden">
            <h2 className="border-b border-ink-100 px-5 py-4 text-base font-bold text-ink-900">
              Журнал операций
            </h2>
            {user.transactions.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-ink-500">
                Операций пока не было
              </p>
            ) : (
              <div className="divide-y divide-ink-100">
                {user.transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-4 px-5 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink-900">
                        {TX_TYPE_LABEL[tx.type as TxType] ?? tx.type}
                      </p>
                      <p className="text-xs text-ink-500">
                        {formatDateTime(tx.createdAt)}
                        {tx.admin ? ` · ${tx.admin.fullName}` : ""}
                        {tx.comment ? ` · ${tx.comment}` : ""}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p
                        className={`tnum text-sm font-bold ${
                          tx.amount > 0 ? "text-emerald-700" : "text-ink-900"
                        }`}
                      >
                        {formatSigned(tx.amount)}
                      </p>
                      <p className="tnum text-xs text-ink-400">
                        {formatMoney(tx.balanceAfter)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="overflow-hidden">
            <h2 className="border-b border-ink-100 px-5 py-4 text-base font-bold text-ink-900">
              Заказы
            </h2>
            {user.orders.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-ink-500">
                Заказов пока не было
              </p>
            ) : (
              <div className="divide-y divide-ink-100">
                {user.orders.map((order) => {
                  const status = order.status as OrderStatus;
                  return (
                    <div key={order.id} className="px-5 py-4">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-ink-900">
                            №{order.id}
                          </span>
                          <Pill className={ORDER_STATUS_STYLE[status]}>
                            {ORDER_STATUS_LABEL[status]}
                          </Pill>
                        </div>
                        <span className="tnum text-sm font-bold text-ink-900">
                          {formatMoney(order.total)}
                        </span>
                      </div>
                      <p className="text-xs text-ink-500">
                        {formatDateTime(order.createdAt)} ·{" "}
                        {order.items
                          .map((i) => `${i.name} ×${i.qty}`)
                          .join(", ")}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function Metric({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "emerald";
}) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">
        {label}
      </p>
      <p
        className={`tnum mt-0.5 text-xl font-bold ${
          tone === "emerald" ? "text-emerald-700" : "text-ink-900"
        }`}
      >
        {value}
      </p>
    </div>
  );
}
