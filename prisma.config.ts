import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Команды Prisma CLI (migrate, studio) идут в обход transaction pooler:
    // он не поддерживает часть операций, нужных для миграций.
    url: process.env["DIRECT_URL"] ?? process.env["DATABASE_URL"],
  },
});
