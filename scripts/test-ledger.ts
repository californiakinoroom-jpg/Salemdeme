/**
 * Интеграционные проверки денежной части — самого критичного места системы.
 * Работают на отдельной временной базе, боевые данные не трогают.
 *
 * Запуск: npm run test:ledger
 */
import { execSync } from "node:child_process";
import { existsSync, unlinkSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const TEST_DB = path.join(process.cwd(), "test-ledger.db");
process.env.DATABASE_URL = `file:./test-ledger.db`;

/** Windows какое-то время держит файл базы открытым — удаление не должно валить прогон. */
function removeTestDb() {
  for (const suffix of ["", "-journal", "-wal", "-shm"]) {
    const file = TEST_DB + suffix;
    try {
      if (existsSync(file)) unlinkSync(file);
    } catch {
      /* удалится при следующем запуске */
    }
  }
}

removeTestDb();

execSync("npx prisma migrate deploy", {
  stdio: "pipe",
  env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL },
});

// Загружаем модули только сейчас: обычный import поднялся бы выше строк,
// задающих DATABASE_URL, и клиент подключился бы к боевой базе.
const load = createRequire(import.meta.url ?? __filename);
const { prisma } = load("../src/lib/prisma") as typeof import("../src/lib/prisma");
const ledger = load("../src/lib/ledger") as typeof import("../src/lib/ledger");

let passed = 0;
let failed = 0;

function check(name: string, condition: boolean, detail?: string) {
  if (condition) {
    passed++;
    console.log(`  ok   ${name}`);
  } else {
    failed++;
    console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

async function expectReject(name: string, fn: () => Promise<unknown>, fragment: string) {
  try {
    await fn();
    check(name, false, "ожидалась ошибка, но операция прошла");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    check(name, message.includes(fragment), `получено: "${message}"`);
  }
}

async function balanceOf(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { balance: true },
  });
  return user.balance;
}

async function main() {
  console.log("\nПроверки журнала операций\n");

  const admin = await prisma.user.create({
    data: { login: "adm", passwordHash: "x", role: "ADMIN", fullName: "Админ" },
  });
  const user = await prisma.user.create({
    data: { login: "u1", passwordHash: "x", role: "INMATE", fullName: "Тест" },
  });

  const category = await prisma.category.create({
    data: { name: "Тест", slug: "test" },
  });
  const cheap = await prisma.product.create({
    data: { categoryId: category.id, name: "Дешёвый", price: 1000 },
  });
  const pricey = await prisma.product.create({
    data: { categoryId: category.id, name: "Дорогой", price: 9000 },
  });

  // ── Зачисление ────────────────────────────────────────────
  await ledger.deposit({ userId: user.id, amount: 10000, adminId: admin.id });
  check("зачисление увеличивает баланс", (await balanceOf(user.id)) === 10000);

  const firstTx = await prisma.transaction.findFirstOrThrow({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });
  check("в журнале зафиксирован остаток после операции", firstTx.balanceAfter === 10000);
  check("зачисление помечено типом DEPOSIT", firstTx.type === "DEPOSIT");

  await expectReject(
    "нельзя зачислить ноль",
    () => ledger.deposit({ userId: user.id, amount: 0, adminId: admin.id }),
    "больше нуля",
  );
  await expectReject(
    "нельзя зачислить отрицательную сумму",
    () => ledger.deposit({ userId: user.id, amount: -500, adminId: admin.id }),
    "больше нуля",
  );

  // ── Покупка ───────────────────────────────────────────────
  const order = await ledger.placeOrder({
    userId: user.id,
    lines: [{ productId: cheap.id, qty: 3 }],
  });
  check("цена берётся из базы, а не от клиента", order.total === 3000);
  check("баланс уменьшился на сумму заказа", (await balanceOf(user.id)) === 7000);

  // ── Ключевая защита: нельзя уйти в минус ──────────────────
  await expectReject(
    "заказ дороже баланса отклоняется на сервере",
    () => ledger.placeOrder({ userId: user.id, lines: [{ productId: pricey.id, qty: 1 }] }),
    "Недостаточно средств",
  );
  check("после отклонённого заказа баланс не изменился", (await balanceOf(user.id)) === 7000);
  check(
    "отклонённый заказ не сохранился в базе",
    (await prisma.order.count({ where: { userId: user.id } })) === 1,
  );

  await expectReject(
    "нельзя списать больше, чем есть на счёте",
    () => ledger.withdraw({ userId: user.id, amount: 999999, adminId: admin.id }),
    "Недостаточно средств",
  );
  check("после отклонённого списания баланс не изменился", (await balanceOf(user.id)) === 7000);

  // ── Скрытый товар нельзя купить ───────────────────────────
  await prisma.product.update({ where: { id: cheap.id }, data: { isActive: false } });
  await expectReject(
    "скрытый администратором товар купить нельзя",
    () => ledger.placeOrder({ userId: user.id, lines: [{ productId: cheap.id, qty: 1 }] }),
    "больше не доступна",
  );
  await prisma.product.update({ where: { id: cheap.id }, data: { isActive: true } });

  // ── Месячный лимит ────────────────────────────────────────
  await prisma.user.update({ where: { id: user.id }, data: { monthlyLimit: 3500 } });
  await expectReject(
    "превышение месячного лимита отклоняется",
    () => ledger.placeOrder({ userId: user.id, lines: [{ productId: cheap.id, qty: 1 }] }),
    "месячный лимит",
  );
  await prisma.user.update({ where: { id: user.id }, data: { monthlyLimit: null } });

  // ── Возврат при отмене ────────────────────────────────────
  await ledger.cancelOrderWithRefund({ orderId: order.id, adminId: admin.id });
  check("отмена заказа возвращает деньги", (await balanceOf(user.id)) === 10000);

  const cancelled = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
  check("заказ помечен отменённым", cancelled.status === "CANCELLED");

  // Повторная отмена не должна начислить деньги второй раз
  await ledger.cancelOrderWithRefund({ orderId: order.id, adminId: admin.id });
  check(
    "повторная отмена не возвращает деньги дважды",
    (await balanceOf(user.id)) === 10000,
  );

  // ── Выданный заказ отменить нельзя ────────────────────────
  const second = await ledger.placeOrder({
    userId: user.id,
    lines: [{ productId: cheap.id, qty: 1 }],
  });
  await prisma.order.update({ where: { id: second.id }, data: { status: "DELIVERED" } });
  await expectReject(
    "выданный заказ отменить нельзя",
    () => ledger.cancelOrderWithRefund({ orderId: second.id, adminId: admin.id }),
    "уже выдан",
  );

  // ── Пустой заказ ──────────────────────────────────────────
  await expectReject(
    "пустой заказ отклоняется",
    () => ledger.placeOrder({ userId: user.id, lines: [] }),
    "Корзина пуста",
  );

  // ── Сверка: баланс равен сумме журнала ────────────────────
  const all = await prisma.transaction.findMany({
    where: { userId: user.id },
    select: { amount: true },
  });
  const sum = all.reduce((s, t) => s + t.amount, 0);
  check(
    "баланс сходится с суммой всех операций журнала",
    sum === (await balanceOf(user.id)),
    `журнал ${sum}, баланс ${await balanceOf(user.id)}`,
  );

  console.log(`\nПройдено ${passed}, провалено ${failed}\n`);
  await prisma.$disconnect();
  removeTestDb();

  process.exit(failed > 0 ? 1 : 0);
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
