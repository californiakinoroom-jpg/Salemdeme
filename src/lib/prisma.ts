import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Клиент создаётся при загрузке модуля, но подключение не открывает —
 * пул соединений ленивый. Проверять здесь наличие DATABASE_URL нельзя:
 * Next подгружает модули на этапе сборки, где переменных окружения
 * может ещё не быть, и сборка упадёт. Отсутствие адреса выяснится
 * при первом запросе, а заранее его проверяет `npm run db:check`.
 */
function createClient() {
  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL,
    // Приложение работает через transaction pooler Supabase (порт 6543),
    // который держит соединения общими. Одно соединение на экземпляр
    // функции — иначе на serverless пул выбирается за считанные минуты.
    max: 1,
  });

  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
