import { requireInmate } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { spentThisMonth } from "@/lib/ledger";
import { Catalog } from "./catalog";

export const metadata = { title: "Каталог — Sálemdeme" };

export default async function CabinetPage() {
  const user = await requireInmate();

  const categories = await prisma.category.findMany({
    where: { isActive: true, products: { some: { isActive: true } } },
    orderBy: { sortOrder: "asc" },
    select: {
      id: true,
      slug: true,
      name: true,
      emoji: true,
      products: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          name: true,
          description: true,
          price: true,
          unit: true,
          emoji: true,
          badge: true,
        },
      },
    },
  });

  // Остаток месячного лимита, если админ его выставил
  let monthlyLeft: number | null = null;
  if (user.monthlyLimit != null) {
    const spent = await spentThisMonth(user.id);
    monthlyLeft = Math.max(0, user.monthlyLimit - spent);
  }

  return (
    <Catalog
      categories={categories}
      balance={user.balance}
      userId={user.id}
      monthlyLeft={monthlyLeft}
    />
  );
}
