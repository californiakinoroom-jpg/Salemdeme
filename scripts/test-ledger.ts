/**
 * Интеграционные проверки денежной части — самого критичного места системы.
 *
 * Работают в отдельной схеме PostgreSQL (`ledger_test`), которая создаётся
 * заново перед прогоном и удаляется после. Боевые таблицы в `public`
 * не затрагиваются.
 *
 * Запуск: TEST_DATABASE_URL=... npm run test:ledger
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Client } from "pg";
import "dotenv/config";

const TEST_SCHEMA = "ledger_test";

// Отдельная переменная, а не DATABASE_URL: так тесты нельзя случайно
// запустить по боевой базе.
const TEST_URL = process.env.TEST_DATABASE_URL;

if (!TEST_URL) {
  console.error(
    [
      "",
      "Не задан TEST_DATABASE_URL — прогон отменён.",
      "",
      "Укажите строку подключения к любой базе PostgreSQL, которую не жалко:",
      "локальную, отдельный проект Supabase или ветку основного.",
      "Проверки создают схему ledger_test и удаляют её после себя,",
      "но по боевой базе гонять их всё равно не стоит.",
      "",
      "  Windows PowerShell:  $env:TEST_DATABASE_URL=\"postgresql://...\"; npm run test:ledger",
      "  bash:                TEST_DATABASE_URL=\"postgresql://...\" npm run test:ledger",
      "",
    ].join("\n"),
  );
  process.exit(1);
}

/** Подключение с search_path на тестовую схему. */
function urlWithSchema(url: string) {
  const parsed = new URL(url);
  parsed.searchParams.set("options", `-c search_path=${TEST_SCHEMA}`);
  // pgbouncer=true нужен приложению, но мешает создавать структуру
  parsed.searchParams.delete("pgbouncer");
  return parsed.toString();
}

process.env.DATABASE_URL = urlWithSchema(TEST_URL);

// Загружаем после подмены DATABASE_URL: обычный import поднялся бы выше
// и клиент подключился бы к базе из .env.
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

/** Создаёт чистую тестовую схему и накатывает в неё структуру. */
async function prepareSchema() {
  const client = new Client({ connectionString: urlWithSchema(TEST_URL!) });
  await client.connect();
  try {
    await client.query(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
    await client.query(`CREATE SCHEMA ${TEST_SCHEMA}`);
    await client.query(`SET search_path TO ${TEST_SCHEMA}`);

    const migration = readFileSync(
      path.join(process.cwd(), "prisma/migrations/20260726190000_init/migration.sql"),
      "utf8",
    ).replace(/CREATE SCHEMA IF NOT EXISTS "public";/g, "");

    await client.query(migration);
  } finally {
    await client.end();
  }
}

async function dropSchema() {
  const client = new Client({ connectionString: urlWithSchema(TEST_URL!) });
  await client.connect();
  try {
    await client.query(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  } finally {
    await client.end();
  }
}

async function main() {
  console.log("\nПроверки журнала операций\n");
  await prepareSchema();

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
  const finalBalance = await balanceOf(user.id);
  check(
    "баланс сходится с суммой всех операций журнала",
    sum === finalBalance,
    `журнал ${sum}, баланс ${finalBalance}`,
  );

  console.log(`\nПройдено ${passed}, провалено ${failed}\n`);

  await prisma.$disconnect();
  await dropSchema();

  process.exit(failed > 0 ? 1 : 0);
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect().catch(() => {});
  await dropSchema().catch(() => {});
  process.exit(1);
});
