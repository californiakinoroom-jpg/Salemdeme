-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "login" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'INMATE',
    "fullName" TEXT NOT NULL,
    "iin" TEXT,
    "facility" TEXT,
    "unit" TEXT,
    "birthDate" DATETIME,
    "note" TEXT,
    "searchIndex" TEXT NOT NULL DEFAULT '',
    "balance" INTEGER NOT NULL DEFAULT 0,
    "monthlyLimit" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "totalDeposited" INTEGER NOT NULL DEFAULT 0,
    "totalSpent" INTEGER NOT NULL DEFAULT 0,
    "ordersCount" INTEGER NOT NULL DEFAULT 0,
    "lastOrderAt" DATETIME,
    "lastLoginAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "createdById" TEXT,
    CONSTRAINT "User_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_User" ("balance", "birthDate", "createdAt", "createdById", "facility", "fullName", "id", "iin", "isActive", "lastLoginAt", "lastOrderAt", "login", "monthlyLimit", "note", "ordersCount", "passwordHash", "role", "totalDeposited", "totalSpent", "unit", "updatedAt") SELECT "balance", "birthDate", "createdAt", "createdById", "facility", "fullName", "id", "iin", "isActive", "lastLoginAt", "lastOrderAt", "login", "monthlyLimit", "note", "ordersCount", "passwordHash", "role", "totalDeposited", "totalSpent", "unit", "updatedAt" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_login_key" ON "User"("login");
CREATE INDEX "User_role_isActive_idx" ON "User"("role", "isActive");
CREATE INDEX "User_balance_idx" ON "User"("balance");
CREATE INDEX "User_totalDeposited_idx" ON "User"("totalDeposited");
CREATE INDEX "User_fullName_idx" ON "User"("fullName");
CREATE INDEX "User_searchIndex_idx" ON "User"("searchIndex");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
