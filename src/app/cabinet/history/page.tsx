import { requireInmate } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime, formatMoney, formatSigned } from "@/lib/money";
import { TX_TYPE_LABEL, type TxType } from "@/lib/constants";
import { Card, EmptyState, PageHeader } from "@/components/ui";

export const metadata = { title: "Операции по счёту — Sálemdeme" };

export default async function HistoryPage() {
  const user = await requireInmate();

  const transactions = await prisma.transaction.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <>
      <PageHeader
        title="Операции по счёту"
        subtitle="Все движения средств, последние 100 записей"
      />

      <Card className="mb-5 flex items-center justify-between p-5">
        <span className="text-sm font-semibold text-ink-500">
          Текущий остаток
        </span>
        <span className="tnum text-2xl font-bold text-emerald-700">
          {formatMoney(user.balance)}
        </span>
      </Card>

      {transactions.length === 0 ? (
        <EmptyState
          icon="📄"
          title="Операций пока нет"
          description="Здесь появятся зачисления от администратора и списания за заказы."
        />
      ) : (
        <Card className="divide-y divide-ink-100">
          {transactions.map((tx) => {
            const positive = tx.amount > 0;
            return (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-4 px-4 py-3.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink-900">
                    {TX_TYPE_LABEL[tx.type as TxType] ?? tx.type}
                  </p>
                  <p className="text-xs text-ink-500">
                    {formatDateTime(tx.createdAt)}
                    {tx.comment ? ` · ${tx.comment}` : ""}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p
                    className={`tnum text-base font-bold ${
                      positive ? "text-emerald-700" : "text-ink-900"
                    }`}
                  >
                    {formatSigned(tx.amount)}
                  </p>
                  <p className="tnum text-xs text-ink-400">
                    остаток {formatMoney(tx.balanceAfter)}
                  </p>
                </div>
              </div>
            );
          })}
        </Card>
      )}
    </>
  );
}
