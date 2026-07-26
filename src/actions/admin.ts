"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { hashPassword, requireAdmin } from "@/lib/auth";
import { LedgerError, cancelOrderWithRefund, deposit, withdraw } from "@/lib/ledger";
import { ORDER_STATUS, ROLE } from "@/lib/constants";

export type ActionState = { error?: string; success?: string };

/* ── Создание учётной записи ────────────────────────────────── */

const loginRule = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Логин не короче 3 символов")
  .max(32, "Логин не длиннее 32 символов")
  .regex(
    /^[a-z0-9._-]+$/,
    "Логин: только латинские буквы, цифры, точка, дефис и подчёркивание",
  );

const passwordRule = z
  .string()
  .min(6, "Пароль не короче 6 символов")
  .max(100, "Пароль не длиннее 100 символов");

const inmateSchema = z.object({
  login: loginRule,
  password: passwordRule,
  fullName: z.string().trim().min(3, "Укажите ФИО полностью").max(200),
  iin: z
    .string()
    .trim()
    .regex(/^\d{12}$/, "ИИН состоит из 12 цифр")
    .optional()
    .or(z.literal("")),
  facility: z.string().trim().max(100).optional(),
  unit: z.string().trim().max(100).optional(),
  note: z.string().trim().max(1000).optional(),
  monthlyLimit: z.string().trim().optional(),
  initialBalance: z.string().trim().optional(),
});

/** Строка для регистронезависимого поиска: ФИО + логин + ИИН в нижнем регистре. */
function buildSearchIndex(parts: {
  fullName: string;
  login: string;
  iin?: string | null;
}) {
  return [parts.fullName, parts.login, parts.iin ?? ""]
    .join(" ")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function parseOptionalAmount(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[\s_]/g, "");
  if (cleaned === "") return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.round(value);
}

export async function createInmateAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const admin = await requireAdmin();

  const parsed = inmateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Проверьте поля формы" };
  }
  const data = parsed.data;

  const exists = await prisma.user.findUnique({
    where: { login: data.login },
    select: { id: true },
  });
  if (exists) {
    return { error: `Логин «${data.login}» уже занят. Выберите другой.` };
  }

  const initialBalance = parseOptionalAmount(data.initialBalance) ?? 0;
  const monthlyLimit = parseOptionalAmount(data.monthlyLimit);

  let newId: string;
  try {
    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          login: data.login,
          passwordHash: await hashPassword(data.password),
          role: ROLE.INMATE,
          fullName: data.fullName,
          iin: data.iin || null,
          facility: data.facility || null,
          unit: data.unit || null,
          note: data.note || null,
          monthlyLimit,
          createdById: admin.id,
          searchIndex: buildSearchIndex({
            fullName: data.fullName,
            login: data.login,
            iin: data.iin,
          }),
        },
        select: { id: true },
      });

      // Стартовое зачисление проводим тем же журналом, что и обычные
      if (initialBalance > 0) {
        await tx.user.update({
          where: { id: user.id },
          data: { balance: initialBalance, totalDeposited: initialBalance },
        });
        await tx.transaction.create({
          data: {
            userId: user.id,
            type: "DEPOSIT",
            amount: initialBalance,
            balanceAfter: initialBalance,
            comment: "Стартовое зачисление при создании счёта",
            adminId: admin.id,
          },
        });
      }

      return user;
    });
    newId = created.id;
  } catch (error) {
    console.error("createInmateAction", error);
    return { error: "Не удалось создать учётную запись" };
  }

  revalidatePath("/admin/inmates");
  revalidatePath("/admin");
  redirect(`/admin/inmates/${newId}?created=1`);
}

/* ── Изменение анкеты ───────────────────────────────────────── */

const updateSchema = z.object({
  userId: z.string().min(1),
  fullName: z.string().trim().min(3, "Укажите ФИО полностью").max(200),
  iin: z
    .string()
    .trim()
    .regex(/^\d{12}$/, "ИИН состоит из 12 цифр")
    .optional()
    .or(z.literal("")),
  facility: z.string().trim().max(100).optional(),
  unit: z.string().trim().max(100).optional(),
  note: z.string().trim().max(1000).optional(),
  monthlyLimit: z.string().trim().optional(),
});

export async function updateInmateAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const parsed = updateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Проверьте поля формы" };
  }
  const data = parsed.data;

  const current = await prisma.user.findUnique({
    where: { id: data.userId },
    select: { login: true },
  });
  if (!current) return { error: "Пользователь не найден" };

  await prisma.user.update({
    where: { id: data.userId },
    data: {
      fullName: data.fullName,
      iin: data.iin || null,
      facility: data.facility || null,
      unit: data.unit || null,
      note: data.note || null,
      monthlyLimit: parseOptionalAmount(data.monthlyLimit),
      searchIndex: buildSearchIndex({
        fullName: data.fullName,
        login: current.login,
        iin: data.iin,
      }),
    },
  });

  revalidatePath(`/admin/inmates/${data.userId}`);
  revalidatePath("/admin/inmates");
  return { success: "Анкета сохранена" };
}

/* ── Смена пароля ───────────────────────────────────────────── */

export async function resetPasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const userId = String(formData.get("userId") ?? "");
  const parsed = passwordRule.safeParse(formData.get("password"));
  if (!userId) return { error: "Не указан пользователь" };
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Некорректный пароль" };
  }

  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(parsed.data) },
  });

  revalidatePath(`/admin/inmates/${userId}`);
  return { success: "Пароль изменён. Передайте новый пароль владельцу счёта." };
}

/* ── Блокировка и удаление ──────────────────────────────────── */

export async function toggleActiveAction(formData: FormData) {
  await requireAdmin();
  const userId = String(formData.get("userId") ?? "");
  if (!userId) return;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { isActive: true, role: true },
  });
  if (!user || user.role === ROLE.ADMIN) return;

  await prisma.user.update({
    where: { id: userId },
    data: { isActive: !user.isActive },
  });

  revalidatePath(`/admin/inmates/${userId}`);
  revalidatePath("/admin/inmates");
}

/**
 * Безвозвратное удаление вместе с заказами и журналом операций.
 * Требует точного ввода логина — защита от случайного нажатия.
 */
export async function deleteInmateAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const userId = String(formData.get("userId") ?? "");
  const confirmation = String(formData.get("confirmation") ?? "").trim().toLowerCase();

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { login: true, role: true },
  });
  if (!user) return { error: "Пользователь не найден" };
  if (user.role === ROLE.ADMIN) {
    return { error: "Учётную запись администратора удалить нельзя" };
  }
  if (confirmation !== user.login) {
    return { error: `Для подтверждения введите логин точно: ${user.login}` };
  }

  await prisma.user.delete({ where: { id: userId } });

  revalidatePath("/admin/inmates");
  revalidatePath("/admin");
  redirect("/admin/inmates?deleted=1");
}

/* ── Операции по счёту ──────────────────────────────────────── */

const moneySchema = z.object({
  userId: z.string().min(1),
  amount: z.string().trim().min(1, "Введите сумму"),
  comment: z.string().trim().max(300).optional(),
});

function parsePositiveAmount(raw: string): number | null {
  const cleaned = raw.replace(/[\s_]/g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const value = Math.round(Number(cleaned));
  return value > 0 ? value : null;
}

export async function depositAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const admin = await requireAdmin();

  const parsed = moneySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Проверьте поля" };
  }

  const amount = parsePositiveAmount(parsed.data.amount);
  if (amount === null) {
    return { error: "Сумма должна быть целым числом больше нуля" };
  }

  try {
    await deposit({
      userId: parsed.data.userId,
      amount,
      adminId: admin.id,
      comment: parsed.data.comment || undefined,
    });
  } catch (error) {
    if (error instanceof LedgerError) return { error: error.message };
    console.error("depositAction", error);
    return { error: "Не удалось провести зачисление" };
  }

  revalidatePath(`/admin/inmates/${parsed.data.userId}`);
  revalidatePath("/admin/inmates");
  revalidatePath("/admin");
  return { success: `Зачислено ${amount.toLocaleString("ru-RU")} ₸` };
}

export async function withdrawAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const admin = await requireAdmin();

  const parsed = moneySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Проверьте поля" };
  }

  const amount = parsePositiveAmount(parsed.data.amount);
  if (amount === null) {
    return { error: "Сумма должна быть целым числом больше нуля" };
  }

  try {
    await withdraw({
      userId: parsed.data.userId,
      amount,
      adminId: admin.id,
      comment: parsed.data.comment || undefined,
    });
  } catch (error) {
    if (error instanceof LedgerError) return { error: error.message };
    console.error("withdrawAction", error);
    return { error: "Не удалось провести списание" };
  }

  revalidatePath(`/admin/inmates/${parsed.data.userId}`);
  revalidatePath("/admin/inmates");
  revalidatePath("/admin");
  return { success: `Списано ${amount.toLocaleString("ru-RU")} ₸` };
}

/* ── Заказы ─────────────────────────────────────────────────── */

export async function setOrderStatusAction(formData: FormData) {
  const admin = await requireAdmin();

  const orderId = Number(formData.get("orderId"));
  const status = String(formData.get("status") ?? "");
  if (!Number.isInteger(orderId)) return;

  if (status === ORDER_STATUS.CANCELLED) {
    try {
      await cancelOrderWithRefund({ orderId, adminId: admin.id });
    } catch (error) {
      console.error("cancelOrder", error);
    }
  } else if (
    status === ORDER_STATUS.ACCEPTED ||
    status === ORDER_STATUS.DELIVERED
  ) {
    await prisma.order.update({
      where: { id: orderId },
      data: { status, processedById: admin.id, processedAt: new Date() },
    });
  }

  revalidatePath("/admin/orders");
  revalidatePath("/admin");
}

/* ── Каталог ────────────────────────────────────────────────── */

export async function toggleProductAction(formData: FormData) {
  await requireAdmin();
  const productId = String(formData.get("productId") ?? "");
  if (!productId) return;

  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { isActive: true },
  });
  if (!product) return;

  await prisma.product.update({
    where: { id: productId },
    data: { isActive: !product.isActive },
  });

  revalidatePath("/admin/catalog");
}

export async function updatePriceAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const productId = String(formData.get("productId") ?? "");
  const price = parsePositiveAmount(String(formData.get("price") ?? ""));
  if (!productId) return { error: "Не указан товар" };
  if (price === null) return { error: "Цена должна быть числом больше нуля" };

  await prisma.product.update({ where: { id: productId }, data: { price } });

  revalidatePath("/admin/catalog");
  revalidatePath("/cabinet");
  return { success: "Цена обновлена" };
}
