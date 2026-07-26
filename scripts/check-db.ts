/**
 * Проверка связи с базой: обе строки подключения, наличие таблиц,
 * количество записей и закрытость от публичного API.
 *
 * Запуск: npm run db:check
 */
import { Client } from "pg";
import "dotenv/config";

const TABLES = ["User", "Category", "Product", "Order", "OrderItem", "Transaction"];

async function probe(label: string, url: string | undefined) {
  if (!url) {
    console.log(`  ✗ ${label}: переменная не задана`);
    return null;
  }

  const client = new Client({ connectionString: url });
  const started = Date.now();
  try {
    await client.connect();
    const { rows } = await client.query("SELECT current_database() AS db, version() AS v");
    const version = String(rows[0].v).split(" ").slice(0, 2).join(" ");
    console.log(
      `  ✓ ${label}: подключение есть (${Date.now() - started} мс, ${version})`,
    );
    return client;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.log(`  ✗ ${label}: ${message}`);
    await client.end().catch(() => {});
    return null;
  }
}

async function main() {
  console.log("\nСвязь с базой\n");

  const pooled = await probe("DATABASE_URL (пул, порт 6543)", process.env.DATABASE_URL);
  if (pooled) await pooled.end();

  const direct = await probe("DIRECT_URL (порт 5432)", process.env.DIRECT_URL);

  if (!direct) {
    console.log("\nБез прямого подключения проверить таблицы нельзя.\n");
    process.exit(1);
  }

  console.log("\nТаблицы\n");

  let missing = 0;
  let totalRows = 0;

  for (const table of TABLES) {
    const { rows } = await direct.query(
      `SELECT to_regclass('public."${table}"') IS NOT NULL AS exists`,
    );
    if (!rows[0].exists) {
      console.log(`  ✗ ${table} — не создана`);
      missing++;
      continue;
    }

    const count = await direct.query(`SELECT COUNT(*)::int AS n FROM public."${table}"`);
    const n = count.rows[0].n as number;
    totalRows += n;

    const rls = await direct.query(
      `SELECT relrowsecurity AS on FROM pg_class WHERE oid = 'public."${table}"'::regclass`,
    );
    const shield = rls.rows[0].on ? "закрыта от публичного API" : "ОТКРЫТА ЧЕРЕЗ API";

    console.log(`  ✓ ${table.padEnd(12)} записей: ${String(n).padStart(4)}  ${shield}`);
  }

  await direct.end();

  console.log("");
  if (missing > 0) {
    console.log(`Не хватает таблиц: ${missing}. Выполните supabase/schema.sql в SQL Editor.\n`);
    process.exit(1);
  }
  if (totalRows === 0) {
    console.log("Структура на месте, но данных нет. Заполните базу: npm run db:seed\n");
    process.exit(0);
  }
  console.log("База готова к работе.\n");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
