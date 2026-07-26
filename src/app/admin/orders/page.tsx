import Link from "next/link";

import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { setOrderStatusAction } from "@/actions/admin";
import { formatDateTime, formatMoney } from "@/lib/money";
import {
  ORDER_STATUS,
  ORDER_STATUS_LABEL,
  ORDER_STATUS_STYLE,
  type OrderStatus,
} from "@/lib/constants";
import { Button, Card, EmptyState, PageHeader, Pill, cn } from "@/components/ui";

export const metadata = { title: "Заказы — Панель администратора" };

const TABS = [
  { value: "", label: "Все" },
  { value: ORDER_STATUS.NEW, label: "Новые" },
  { value: ORDER_STATUS.ACCEPTED, label: "Принятые" },
  { value: ORDER_STATUS.DELIVERED, label: "Выданные" },
  { value: ORDER_STATUS.CANCELLED, label: "Отменённые" },
];

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireAdmin();
  const { status: statusFilter } = await searchParams;

  const orders = await prisma.order.findMany({
    where: statusFilter ? { status: statusFilter } : undefined,
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      items: true,
      user: { select: { id: true, fullName: true, login: true, facility: true } },
      processedBy: { select: { fullName: true } },
    },
  });

  return (
    <>
      <PageHeader title="Заказы" subtitle="Последние 100 заказов" />

      <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
        {TABS.map((tab) => {
          const active = (statusFilter ?? "") === tab.value;
          return (
            <Link
              key={tab.value || "all"}
              href={tab.value ? `/admin/orders?status=${tab.value}` : "/admin/orders"}
              className={cn(
                "min-h-10 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition",
                active
                  ? "bg-ink-900 text-white"
                  : "bg-white text-ink-600 ring-1 ring-ink-200 hover:bg-ink-100",
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>

      {orders.length === 0 ? (
        <EmptyState icon="🧾" title="Заказов нет" description="По выбранному фильтру ничего не найдено." />
      ) : (
        <div className="space-y-3">
          {orders.map((order) => {
            const status = order.status as OrderStatus;
            const isOpen =
              status === ORDER_STATUS.NEW || status === ORDER_STATUS.ACCEPTED;

            return (
              <Card key={order.id} className="p-4">
                <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-ink-900">
                        Заказ №{order.id}
                      </span>
                      <Pill className={ORDER_STATUS_STYLE[status]}>
                        {ORDER_STATUS_LABEL[status]}
                      </Pill>
                    </div>
                    <Link
                      href={`/admin/inmates/${order.user.id}`}
                      className="text-sm font-semibold text-ink-700 hover:text-brand-600"
                    >
                      {order.user.fullName}
                    </Link>
                    <p className="text-xs text-ink-500">
                      {order.user.login}
                      {order.user.facility ? ` · ${order.user.facility}` : ""} ·{" "}
                      {formatDateTime(order.createdAt)}
                      {order.processedBy
                        ? ` · обработал ${order.processedBy.fullName}`
                        : ""}
                    </p>
                  </div>
                  <span className="tnum shrink-0 text-xl font-bold text-ink-900">
                    {formatMoney(order.total)}
                  </span>
                </div>

                <ul className="mb-3 grid gap-1 sm:grid-cols-2">
                  {order.items.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-baseline justify-between gap-2 text-sm"
                    >
                      <span className="min-w-0 truncate text-ink-700">
                        <span aria-hidden="true">{item.emoji}</span> {item.name}
                        <span className="font-bold text-ink-900"> ×{item.qty}</span>
                        {item.unit ? (
                          <span className="text-ink-400"> ({item.unit})</span>
                        ) : null}
                      </span>
                      <span className="tnum shrink-0 text-ink-500">
                        {formatMoney(item.subtotal)}
                      </span>
                    </li>
                  ))}
                </ul>

                {order.comment && (
                  <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                    Комментарий: {order.comment}
                  </p>
                )}

                {isOpen && (
                  <div className="flex flex-wrap gap-2 border-t border-ink-100 pt-3">
                    {status === ORDER_STATUS.NEW && (
                      <form action={setOrderStatusAction}>
                        <input type="hidden" name="orderId" value={order.id} />
                        <input
                          type="hidden"
                          name="status"
                          value={ORDER_STATUS.ACCEPTED}
                        />
                        <Button type="submit" variant="secondary">
                          Принять в работу
                        </Button>
                      </form>
                    )}

                    <form action={setOrderStatusAction}>
                      <input type="hidden" name="orderId" value={order.id} />
                      <input
                        type="hidden"
                        name="status"
                        value={ORDER_STATUS.DELIVERED}
                      />
                      <Button type="submit">Выдан</Button>
                    </form>

                    <form action={setOrderStatusAction}>
                      <input type="hidden" name="orderId" value={order.id} />
                      <input
                        type="hidden"
                        name="status"
                        value={ORDER_STATUS.CANCELLED}
                      />
                      <Button type="submit" variant="ghost">
                        Отменить и вернуть деньги
                      </Button>
                    </form>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
