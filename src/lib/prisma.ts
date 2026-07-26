import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL не задан. Скопируйте .env.example в .env");
  }

  const adapter = new PrismaPg({
    connectionString,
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
