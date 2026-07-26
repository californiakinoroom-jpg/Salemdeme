import { requireInmate } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime, formatMoney } from "@/lib/money";
import {
  ORDER_STATUS_LABEL,
  ORDER_STATUS_STYLE,
  type OrderStatus,
} from "@/lib/constants";
import { Alert, Card, EmptyState, PageHeader, Pill } from "@/components/ui";

export const metadata = { title: "Мои заказы — Sálemdeme" };

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ placed?: string }>;
}) {
  const user = await requireInmate();
  const { placed } = await searchParams;

  const orders = await prisma.order.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { items: true },
  });

  return (
    <>
      <PageHeader title="Мои заказы" subtitle="Последние 50 заказов" />

      {placed && (
        <div className="mb-5">
          <Alert tone="success">
            Заказ №{placed} принят. Сумма списана со счёта.
          </Alert>
        </div>
      )}

      {orders.length === 0 ? (
        <EmptyState
          icon="🧾"
          title="Заказов пока нет"
          description="Выберите товары в каталоге и оформите первый заказ."
        />
      ) : (
        <div className="space-y-3">
          {orders.map((order) => {
            const status = order.status as OrderStatus;
            return (
              <Card key={order.id} className="p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-base font-bold text-ink-900">
                      Заказ №{order.id}
                    </span>
                    <Pill className={ORDER_STATUS_STYLE[status]}>
                      {ORDER_STATUS_LABEL[status]}
                    </Pill>
                  </div>
                  <span className="text-xs text-ink-500">
                    {formatDateTime(order.createdAt)}
                  </span>
                </div>

                <ul className="space-y-1.5">
                  {order.items.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-baseline justify-between gap-3 text-sm"
                    >
                      <span className="min-w-0 text-ink-700">
                        <span aria-hidden="true">{item.emoji}</span>{" "}
                        {item.name}
                        <span className="text-ink-400"> × {item.qty}</span>
                      </span>
                      <span className="tnum shrink-0 font-medium text-ink-900">
                        {formatMoney(item.subtotal)}
                      </span>
                    </li>
                  ))}
                </ul>

                {order.comment && (
                  <p className="mt-3 rounded-lg bg-ink-50 px-3 py-2 text-xs text-ink-600">
                    Комментарий: {order.comment}
                  </p>
                )}

                <div className="mt-3 flex items-center justify-between border-t border-ink-100 pt-3">
                  <span className="text-sm font-semibold text-ink-500">
                    Итого
                  </span>
                  <span className="tnum text-lg font-bold text-ink-900">
                    {formatMoney(order.total)}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
