import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { toggleProductAction } from "@/actions/admin";
import { Card, PageHeader } from "@/components/ui";
import { PriceForm } from "./price-form";

export const metadata = { title: "Каталог — Панель администратора" };

export default async function AdminCatalogPage() {
  await requireAdmin();

  const categories = await prisma.category.findMany({
    orderBy: { sortOrder: "asc" },
    include: { products: { orderBy: { sortOrder: "asc" } } },
  });

  const total = categories.reduce((sum, c) => sum + c.products.length, 0);
  const hidden = categories.reduce(
    (sum, c) => sum + c.products.filter((p) => !p.isActive).length,
    0,
  );

  return (
    <>
      <PageHeader
        title="Каталог"
        subtitle={`${total} позиций${hidden > 0 ? `, скрыто ${hidden}` : ""}. Изменение цены сразу действует для новых заказов, уже оформленные не меняются.`}
      />

      <div className="space-y-6">
        {categories.map((category) => (
          <section key={category.id}>
            <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-ink-900">
              <span aria-hidden="true">{category.emoji}</span>
              {category.name}
              <span className="text-sm font-medium text-ink-400">
                {category.products.length}
              </span>
            </h2>

            <Card className="divide-y divide-ink-100">
              {category.products.map((product) => (
                <div
                  key={product.id}
                  className={`flex flex-wrap items-center gap-3 px-4 py-3 ${
                    product.isActive ? "" : "bg-ink-50"
                  }`}
                >
                  <span className="text-2xl" aria-hidden="true">
                    {product.emoji}
                  </span>

                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-semibold ${
                        product.isActive ? "text-ink-900" : "text-ink-400 line-through"
                      }`}
                    >
                      {product.name}
                    </p>
                    {product.description && (
                      <p className="truncate text-xs text-ink-500">
                        {product.description}
                      </p>
                    )}
                  </div>

                  {product.unit && (
                    <span className="shrink-0 rounded-lg bg-ink-100 px-2 py-1 text-xs font-semibold text-ink-600">
                      /{product.unit}
                    </span>
                  )}

                  <PriceForm productId={product.id} price={product.price} />

                  <form action={toggleProductAction} className="shrink-0">
                    <input type="hidden" name="productId" value={product.id} />
                    <button
                      type="submit"
                      className={`min-h-9 rounded-lg px-3 text-xs font-bold transition ${
                        product.isActive
                          ? "bg-ink-100 text-ink-600 hover:bg-ink-200"
                          : "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                      }`}
                    >
                      {product.isActive ? "Скрыть" : "Показать"}
                    </button>
                  </form>
                </div>
              ))}
            </Card>
          </section>
        ))}
      </div>
    </>
  );
}
