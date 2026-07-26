import Link from "next/link";

import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime, formatMoney } from "@/lib/money";
import {
  ORDER_STATUS,
  ORDER_STATUS_LABEL,
  ORDER_STATUS_STYLE,
  ROLE,
  type OrderStatus,
} from "@/lib/constants";
import { Button, Card, EmptyState, PageHeader, Pill } from "@/components/ui";

export const metadata = { title: "Сводка — Панель администратора" };

export default async function AdminDashboard() {
  await requireAdmin();

  const inmateFilter = { role: ROLE.INMATE } as const;

  const [totals, activeCount, blockedCount, newOrders, recentOrders, zeroBalance] =
    await Promise.all([
      prisma.user.aggregate({
        where: inmateFilter,
        _sum: { balance: true, totalDeposited: true, totalSpent: true },
        _count: true,
      }),
      prisma.user.count({ where: { ...inmateFilter, isActive: true } }),
      prisma.user.count({ where: { ...inmateFilter, isActive: false } }),
      prisma.order.count({ where: { status: ORDER_STATUS.NEW } }),
      prisma.order.findMany({
        orderBy: { createdAt: "desc" },
        take: 8,
        select: {
          id: true,
          total: true,
          status: true,
          createdAt: true,
          user: { select: { id: true, fullName: true } },
        },
      }),
      prisma.user.count({ where: { ...inmateFilter, balance: 0 } }),
    ]);

  return (
    <>
      <PageHeader
        title="Сводка"
        subtitle="Состояние счетов и последние заказы"
        action={
          <Link href="/admin/inmates/new">
            <Button>+ Создать счёт</Button>
          </Link>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Всего на счетах"
          value={formatMoney(totals._sum.balance ?? 0)}
          tone="emerald"
        />
        <Stat
          label="Зачислено за всё время"
          value={formatMoney(totals._sum.totalDeposited ?? 0)}
        />
        <Stat
          label="Потрачено за всё время"
          value={formatMoney(totals._sum.totalSpent ?? 0)}
        />
        <Stat
          label="Новых заказов"
          value={String(newOrders)}
          tone={newOrders > 0 ? "amber" : undefined}
          href="/admin/orders?status=NEW"
        />
      </div>

      <div className="mb-6 grid grid-cols-3 gap-3">
        <Stat label="Всего счетов" value={String(totals._count)} small />
        <Stat label="Активных" value={String(activeCount)} small />
        <Stat
          label="Заблокировано"
          value={String(blockedCount)}
          small
          href="/admin/inmates?status=blocked"
        />
      </div>

      {zeroBalance > 0 && (
        <Card className="mb-6 flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="text-sm text-ink-700">
            <span className="font-bold">{zeroBalance}</span> счетов с нулевым
            балансом — эти люди не могут ничего заказать.
          </p>
          <Link href="/admin/inmates?balance=zero">
            <Button variant="secondary">Показать</Button>
          </Link>
        </Card>
      )}

      <h2 className="mb-3 text-lg font-bold text-ink-900">Последние заказы</h2>

      {recentOrders.length === 0 ? (
        <EmptyState icon="🧾" title="Заказов ещё не было" />
      ) : (
        <Card className="divide-y divide-ink-100">
          {recentOrders.map((order) => {
            const status = order.status as OrderStatus;
            return (
              <Link
                key={order.id}
                href={`/admin/inmates/${order.user.id}`}
                className="flex items-center justify-between gap-4 px-4 py-3 transition hover:bg-ink-50"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink-900">
                    №{order.id} · {order.user.fullName}
                  </p>
                  <p className="text-xs text-ink-500">
                    {formatDateTime(order.createdAt)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <Pill className={ORDER_STATUS_STYLE[status]}>
                    {ORDER_STATUS_LABEL[status]}
                  </Pill>
                  <span className="tnum text-sm font-bold text-ink-900">
                    {formatMoney(order.total)}
                  </span>
                </div>
              </Link>
            );
          })}
        </Card>
      )}
    </>
  );
}

function Stat({
  label,
  value,
  tone,
  small,
  href,
}: {
  label: string;
  value: string;
  tone?: "emerald" | "amber";
  small?: boolean;
  href?: string;
}) {
  const toneClass =
    tone === "emerald"
      ? "text-emerald-700"
      : tone === "amber"
        ? "text-amber-700"
        : "text-ink-900";

  const content = (
    <Card
      className={`p-4 ${href ? "transition hover:border-ink-300 hover:shadow" : ""}`}
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">
        {label}
      </p>
      <p
        className={`tnum mt-1 font-bold ${small ? "text-xl" : "text-2xl"} ${toneClass}`}
      >
        {value}
      </p>
    </Card>
  );

  return href ? <Link href={href}>{content}</Link> : content;
}
