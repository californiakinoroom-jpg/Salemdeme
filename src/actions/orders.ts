"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireInmate } from "@/lib/auth";
import { LedgerError, placeOrder } from "@/lib/ledger";

const schema = z.object({
  lines: z
    .array(
      z.object({
        productId: z.string().min(1),
        qty: z.number().int().min(1).max(999),
      }),
    )
    .min(1, "Корзина пуста")
    .max(200, "Слишком много позиций в заказе"),
  comment: z.string().trim().max(500).optional(),
});

export type PlaceOrderResult =
  | { ok: true; orderId: number }
  | { ok: false; error: string };

export async function placeOrderAction(input: unknown): Promise<PlaceOrderResult> {
  const user = await requireInmate();

  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Некорректный заказ" };
  }

  try {
    const order = await placeOrder({
      userId: user.id,
      lines: parsed.data.lines,
      comment: parsed.data.comment,
    });

    revalidatePath("/cabinet");
    revalidatePath("/cabinet/orders");
    revalidatePath("/cabinet/history");

    return { ok: true, orderId: order.id };
  } catch (error) {
    if (error instanceof LedgerError) {
      return { ok: false, error: error.message };
    }
    console.error("placeOrderAction", error);
    return { ok: false, error: "Не удалось оформить заказ. Попробуйте ещё раз." };
  }
}
