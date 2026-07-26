import { prisma } from "@/lib/prisma";
import { ORDER_STATUS, TX_TYPE, type TxType } from "@/lib/constants";

/**
 * Все движения денег проходят только через этот модуль.
 *
 * Правила:
 *  1. Баланс и запись в журнале меняются в одной транзакции БД. Разойтись не могут.
 *  2. Журнал append-only: записи никогда не редактируются и не удаляются.
 *  3. Баланс не может уйти в минус — проверка внутри транзакции, а не в UI.
 */

export class LedgerError extends Error {}

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/** Начало текущего месяца — для проверки месячного лимита трат. */
function startOfMonth(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

/** Сколько уже потрачено в этом месяце (покупки минус возвраты). */
export async function spentThisMonth(userId: string, tx: Tx | typeof prisma = prisma) {
  const rows = await tx.transaction.findMany({
    where: {
      userId,
      type: { in: [TX_TYPE.PURCHASE, TX_TYPE.REFUND] },
      createdAt: { gte: startOfMonth() },
    },
    select: { amount: true },
  });
  // amount у покупок отрицательный, у возвратов положительный
  return rows.reduce((sum, r) => sum - r.amount, 0);
}

/** Общее ядро: применить движение к счёту и записать в журнал. */
async function applyMovement(
  tx: Tx,
  params: {
    userId: string;
    type: TxType;
    amount: number; // со знаком
    comment?: string | null;
    orderId?: number | null;
    adminId?: string | null;
  },
) {
  const user = await tx.user.findUnique({
    where: { id: params.userId },
    select: { id: true, balance: true, totalDeposited: true, totalSpent: true },
  });
  if (!user) throw new LedgerError("Пользователь не найден");

  const balanceAfter = user.balance + params.amount;
  if (balanceAfter < 0) {
    throw new LedgerError("Недостаточно средств на счёте");
  }

  await tx.user.update({
    where: { id: params.userId },
    data: {
      balance: balanceAfter,
      // Агрегаты для фильтров и сортировки в админке
      totalDeposited:
        params.amount > 0 && params.type === TX_TYPE.DEPOSIT
          ? user.totalDeposited + params.amount
          : user.totalDeposited,
      totalSpent:
        params.type === TX_TYPE.PURCHASE
          ? user.totalSpent + Math.abs(params.amount)
          : params.type === TX_TYPE.REFUND
            ? user.totalSpent - Math.abs(params.amount)
            : user.totalSpent,
    },
  });

  return tx.transaction.create({
    data: {
      userId: params.userId,
      type: params.type,
      amount: params.amount,
      balanceAfter,
      comment: params.comment ?? null,
      orderId: params.orderId ?? null,
      adminId: params.adminId ?? null,
    },
  });
}

/** Админ зачисляет деньги на счёт. */
export async function deposit(params: {
  userId: string;
  amount: number;
  adminId: string;
  comment?: string;
}) {
  if (params.amount <= 0) throw new LedgerError("Сумма должна быть больше нуля");

  return prisma.$transaction((tx) =>
    applyMovement(tx, {
      userId: params.userId,
      type: TX_TYPE.DEPOSIT,
      amount: params.amount,
      comment: params.comment,
      adminId: params.adminId,
    }),
  );
}

/** Админ списывает деньги со счёта вручную (корректировка, ошибочное зачисление). */
export async function withdraw(params: {
  userId: string;
  amount: number;
  adminId: string;
  comment?: string;
}) {
  if (params.amount <= 0) throw new LedgerError("Сумма должна быть больше нуля");

  return prisma.$transaction((tx) =>
    applyMovement(tx, {
      userId: params.userId,
      type: TX_TYPE.WITHDRAWAL,
      amount: -params.amount,
      comment: params.comment,
      adminId: params.adminId,
    }),
  );
}

export type CartLine = { productId: string; qty: number };

/**
 * Оформление заказа: цены берутся из БД (не из клиента), баланс списывается,
 * заказ и журнальная запись создаются в одной транзакции.
 */
export async function placeOrder(params: {
  userId: string;
  lines: CartLine[];
  comment?: string;
}) {
  const lines = params.lines.filter((l) => l.qty > 0);
  if (lines.length === 0) throw new LedgerError("Корзина пуста");

  return prisma.$transaction(async (tx) => {
    const products = await tx.product.findMany({
      where: { id: { in: lines.map((l) => l.productId) }, isActive: true },
      select: {
        id: true,
        name: true,
        price: true,
        unit: true,
        emoji: true,
      },
    });

    const byId = new Map(products.map((p) => [p.id, p]));
    const missing = lines.filter((l) => !byId.has(l.productId));
    if (missing.length > 0) {
      throw new LedgerError(
        "Часть товаров больше не доступна. Обновите страницу и соберите корзину заново.",
      );
    }

    const items = lines.map((line) => {
      const product = byId.get(line.productId)!;
      const qty = Math.min(Math.max(1, Math.trunc(line.qty)), 999);
      return {
        productId: product.id,
        name: product.name,
        price: product.price,
        unit: product.unit,
        emoji: product.emoji,
        qty,
        subtotal: product.price * qty,
      };
    });

    const total = items.reduce((sum, i) => sum + i.subtotal, 0);

    // Месячный лимит трат, если админ его выставил
    const user = await tx.user.findUnique({
      where: { id: params.userId },
      select: { monthlyLimit: true, balance: true },
    });
    if (!user) throw new LedgerError("Пользователь не найден");

    if (user.balance < total) {
      throw new LedgerError("Недостаточно средств на счёте");
    }

    if (user.monthlyLimit != null) {
      const alreadySpent = await spentThisMonth(params.userId, tx);
      if (alreadySpent + total > user.monthlyLimit) {
        const left = Math.max(0, user.monthlyLimit - alreadySpent);
        throw new LedgerError(
          `Превышен месячный лимит. Доступно к трате в этом месяце: ${left.toLocaleString("ru-RU")} ₸`,
        );
      }
    }

    const order = await tx.order.create({
      data: {
        userId: params.userId,
        status: ORDER_STATUS.NEW,
        total,
        comment: params.comment?.trim() || null,
        items: { create: items },
      },
      select: { id: true, total: true },
    });

    await applyMovement(tx, {
      userId: params.userId,
      type: TX_TYPE.PURCHASE,
      amount: -total,
      comment: `Заказ №${order.id}`,
      orderId: order.id,
    });

    await tx.user.update({
      where: { id: params.userId },
      data: { ordersCount: { increment: 1 }, lastOrderAt: new Date() },
    });

    return order;
  });
}

/**
 * Отмена заказа с возвратом денег. Идемпотентна по статусу:
 * повторная отмена уже отменённого заказа ничего не делает.
 */
export async function cancelOrderWithRefund(params: {
  orderId: number;
  adminId: string;
  comment?: string;
}) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: params.orderId },
      select: { id: true, userId: true, total: true, status: true },
    });
    if (!order) throw new LedgerError("Заказ не найден");
    if (order.status === ORDER_STATUS.CANCELLED) return order;
    if (order.status === ORDER_STATUS.DELIVERED) {
      throw new LedgerError("Заказ уже выдан — отменить нельзя");
    }

    await tx.order.update({
      where: { id: order.id },
      data: {
        status: ORDER_STATUS.CANCELLED,
        processedById: params.adminId,
        processedAt: new Date(),
      },
    });

    await applyMovement(tx, {
      userId: order.userId,
      type: TX_TYPE.REFUND,
      amount: order.total,
      comment: params.comment?.trim() || `Возврат за отменённый заказ №${order.id}`,
      orderId: order.id,
      adminId: params.adminId,
    });

    await tx.user.update({
      where: { id: order.userId },
      data: { ordersCount: { decrement: 1 } },
    });

    return order;
  });
}
