"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { placeOrderAction } from "@/actions/orders";
import { Alert, Button, Textarea, cn } from "@/components/ui";
import { formatMoney } from "@/lib/money";

export type CatalogProduct = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  unit: string | null;
  emoji: string;
  badge: string | null;
};

export type CatalogCategory = {
  id: string;
  slug: string;
  name: string;
  emoji: string;
  products: CatalogProduct[];
};

type Cart = Record<string, number>;

export function Catalog({
  categories,
  balance,
  userId,
  monthlyLeft,
}: {
  categories: CatalogCategory[];
  balance: number;
  userId: string;
  monthlyLeft: number | null;
}) {
  const router = useRouter();
  const storageKey = `sd_cart_${userId}`;

  const [cart, setCart] = useState<Cart>({});
  const [restored, setRestored] = useState(false);
  const [query, setQuery] = useState("");
  const [activeSlug, setActiveSlug] = useState<string>("all");
  const [cartOpen, setCartOpen] = useState(false);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  // Корзина переживает перезагрузку страницы и потерю связи
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) setCart(JSON.parse(saved) as Cart);
    } catch {
      /* повреждённые данные — просто начинаем с пустой корзины */
    }
    setRestored(true);
  }, [storageKey]);

  useEffect(() => {
    if (!restored) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(cart));
    } catch {
      /* переполнено или приватный режим — не критично */
    }
  }, [cart, restored, storageKey]);

  // Закрытие корзины по Escape
  useEffect(() => {
    if (!cartOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCartOpen(false);
    };
    window.addEventListener("keydown", onKey);
    closeButtonRef.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [cartOpen]);

  const productById = useMemo(
    () =>
      new Map<string, CatalogProduct>(
        categories.flatMap((c) => c.products.map((p) => [p.id, p] as const)),
      ),
    [categories],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return categories
      .map((c) => ({
        ...c,
        products: c.products.filter((p) => {
          if (activeSlug !== "all" && c.slug !== activeSlug) return false;
          if (!q) return true;
          return (
            p.name.toLowerCase().includes(q) ||
            (p.description?.toLowerCase().includes(q) ?? false)
          );
        }),
      }))
      .filter((c) => c.products.length > 0);
  }, [categories, activeSlug, query]);

  const lines = useMemo(
    () =>
      Object.entries(cart)
        .filter(([, qty]) => qty > 0)
        .map(([id, qty]) => {
          const product = productById.get(id);
          return product ? { product, qty } : null;
        })
        .filter((x): x is { product: CatalogProduct; qty: number } => x !== null),
    [cart, productById],
  );

  const total = lines.reduce((sum, l) => sum + l.product.price * l.qty, 0);
  const itemCount = lines.reduce((sum, l) => sum + l.qty, 0);
  const shortfall = Math.max(0, total - balance);
  const overMonthly = monthlyLeft !== null && total > monthlyLeft;

  function setQty(productId: string, qty: number) {
    setError(null);
    setCart((prev) => {
      const next = { ...prev };
      if (qty <= 0) delete next[productId];
      else next[productId] = Math.min(qty, 999);
      return next;
    });
  }

  function clearCart() {
    setCart({});
    setComment("");
  }

  function submit() {
    setError(null);
    startTransition(async () => {
      const result = await placeOrderAction({
        lines: lines.map((l) => ({ productId: l.product.id, qty: l.qty })),
        comment: comment.trim() || undefined,
      });

      if (result.ok) {
        clearCart();
        setCartOpen(false);
        router.push(`/cabinet/orders?placed=${result.orderId}`);
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <div className={itemCount > 0 ? "pb-24" : undefined}>
      {/* Поиск и категории */}
      <div className="mb-5 space-y-3">
        <div className="relative">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск по каталогу…"
            aria-label="Поиск по каталогу"
            className="min-h-11 w-full rounded-xl border border-ink-300 bg-white py-2.5 pl-10 pr-3.5 text-base placeholder:text-ink-400 focus:border-brand-500 focus:outline-none"
          />
          <span
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400"
            aria-hidden="true"
          >
            🔍
          </span>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          <CategoryChip
            active={activeSlug === "all"}
            onClick={() => setActiveSlug("all")}
          >
            Все
          </CategoryChip>
          {categories.map((c) => (
            <CategoryChip
              key={c.slug}
              active={activeSlug === c.slug}
              onClick={() => setActiveSlug(c.slug)}
            >
              <span aria-hidden="true">{c.emoji}</span> {c.name}
            </CategoryChip>
          ))}
        </div>
      </div>

      {monthlyLeft !== null && (
        <div className="mb-5">
          <Alert tone="info">
            Месячный лимит трат: доступно {formatMoney(monthlyLeft)}
          </Alert>
        </div>
      )}

      {/* Товары */}
      {visible.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-ink-300 bg-white px-6 py-12 text-center text-sm text-ink-500">
          Ничего не найдено. Измените запрос или выберите другую категорию.
        </p>
      ) : (
        <div className="space-y-8">
          {visible.map((category) => (
            <section key={category.id} aria-labelledby={`cat-${category.slug}`}>
              <h2
                id={`cat-${category.slug}`}
                className="mb-3 flex items-center gap-2 text-lg font-bold text-ink-900"
              >
                <span aria-hidden="true">{category.emoji}</span>
                {category.name}
                <span className="text-sm font-medium text-ink-400">
                  {category.products.length}
                </span>
              </h2>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {category.products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    qty={cart[product.id] ?? 0}
                    onChange={(qty) => setQty(product.id, qty)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Нижняя панель корзины */}
      {itemCount > 0 && !cartOpen && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-ink-200 bg-white/95 p-3 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs text-ink-500">
                {itemCount} {plural(itemCount, "позиция", "позиции", "позиций")}
              </p>
              <p className="tnum truncate text-lg font-bold text-ink-900">
                {formatMoney(total)}
              </p>
            </div>
            <Button
              onClick={() => setCartOpen(true)}
              className="px-6 py-3 text-base"
            >
              Корзина
            </Button>
          </div>
        </div>
      )}

      {/* Корзина */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
          <div
            className="absolute inset-0 bg-ink-900/50"
            onClick={() => setCartOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Корзина"
            className="relative flex max-h-[90dvh] w-full max-w-lg flex-col rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
          >
            <div className="flex items-center justify-between border-b border-ink-200 px-5 py-4">
              <h2 className="text-lg font-bold text-ink-900">Корзина</h2>
              <button
                ref={closeButtonRef}
                onClick={() => setCartOpen(false)}
                aria-label="Закрыть корзину"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-ink-500 hover:bg-ink-100"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-3">
              {lines.map((line) => (
                <div
                  key={line.product.id}
                  className="flex items-center gap-3 border-b border-ink-100 py-3 last:border-0"
                >
                  <span className="text-2xl" aria-hidden="true">
                    {line.product.emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink-900">
                      {line.product.name}
                    </p>
                    <p className="tnum text-xs text-ink-500">
                      {formatMoney(line.product.price)}
                      {line.product.unit ? `/${line.product.unit}` : ""} × {line.qty}
                    </p>
                  </div>
                  <QtyControl
                    qty={line.qty}
                    onChange={(qty) => setQty(line.product.id, qty)}
                    compact
                  />
                  <p className="tnum w-20 shrink-0 text-right text-sm font-bold text-ink-900">
                    {formatMoney(line.product.price * line.qty)}
                  </p>
                </div>
              ))}

              <div className="mt-4">
                <label
                  htmlFor="order-comment"
                  className="mb-1.5 block text-sm font-semibold text-ink-700"
                >
                  Комментарий к заказу
                </label>
                <Textarea
                  id="order-comment"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  maxLength={500}
                  rows={2}
                  placeholder="Необязательно"
                />
              </div>
            </div>

            <div className="space-y-3 border-t border-ink-200 bg-ink-50 px-5 py-4">
              {error && <Alert tone="error">{error}</Alert>}

              <div className="space-y-1 text-sm">
                <Row label="Итого" value={formatMoney(total)} strong />
                <Row label="На счёте" value={formatMoney(balance)} />
                {shortfall > 0 ? (
                  <Row
                    label="Не хватает"
                    value={formatMoney(shortfall)}
                    tone="danger"
                    strong
                  />
                ) : (
                  <Row label="Останется" value={formatMoney(balance - total)} />
                )}
              </div>

              {shortfall > 0 && (
                <Alert tone="error">
                  Недостаточно средств. Пополнение счёта выполняет администратор.
                </Alert>
              )}

              {shortfall === 0 && overMonthly && (
                <Alert tone="error">
                  Сумма превышает остаток месячного лимита ({formatMoney(monthlyLeft!)}).
                </Alert>
              )}

              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  onClick={clearCart}
                  disabled={pending}
                  className="shrink-0"
                >
                  Очистить
                </Button>
                <Button
                  onClick={submit}
                  disabled={pending || shortfall > 0 || overMonthly || lines.length === 0}
                  className="flex-1 py-3 text-base"
                >
                  {pending ? "Оформляем…" : "Оформить заказ"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Вспомогательные элементы ───────────────────────────────── */

function Row({
  label,
  value,
  strong,
  tone,
}: {
  label: string;
  value: string;
  strong?: boolean;
  tone?: "danger";
}) {
  return (
    <div className="flex justify-between">
      <span className={tone === "danger" ? "text-red-700" : "text-ink-500"}>
        {label}
      </span>
      <span
        className={cn(
          "tnum",
          strong ? "font-bold" : "font-medium",
          tone === "danger" ? "text-red-700" : "text-ink-900",
        )}
      >
        {value}
      </span>
    </div>
  );
}

function CategoryChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "min-h-10 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-semibold transition",
        active
          ? "bg-ink-900 text-white"
          : "bg-white text-ink-600 ring-1 ring-ink-200 hover:bg-ink-100",
      )}
    >
      {children}
    </button>
  );
}

function QtyControl({
  qty,
  onChange,
  compact,
}: {
  qty: number;
  onChange: (qty: number) => void;
  compact?: boolean;
}) {
  const size = compact ? "h-9 w-9" : "h-10 w-10";
  return (
    <div className="flex shrink-0 items-center gap-1">
      <button
        onClick={() => onChange(qty - 1)}
        aria-label="Уменьшить количество"
        className={cn(
          size,
          "flex items-center justify-center rounded-lg bg-ink-100 text-lg font-bold text-ink-700 hover:bg-ink-200",
        )}
      >
        −
      </button>
      <span
        className="tnum w-7 text-center text-sm font-bold text-ink-900"
        aria-live="polite"
      >
        {qty}
      </span>
      <button
        onClick={() => onChange(qty + 1)}
        aria-label="Увеличить количество"
        className={cn(
          size,
          "flex items-center justify-center rounded-lg bg-ink-100 text-lg font-bold text-ink-700 hover:bg-ink-200",
        )}
      >
        +
      </button>
    </div>
  );
}

function ProductCard({
  product,
  qty,
  onChange,
}: {
  product: CatalogProduct;
  qty: number;
  onChange: (qty: number) => void;
}) {
  return (
    <div
      className={cn(
        "flex flex-col rounded-2xl border bg-white p-3 transition",
        qty > 0 ? "border-brand-500 ring-1 ring-brand-500" : "border-ink-200",
      )}
    >
      <div className="mb-2 flex items-start justify-between gap-1">
        <span className="text-3xl" aria-hidden="true">
          {product.emoji}
        </span>
        {product.badge && (
          <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-bold uppercase text-brand-700">
            {product.badge}
          </span>
        )}
      </div>

      <p className="text-sm font-semibold leading-snug text-ink-900">
        {product.name}
      </p>
      {product.description && (
        <p className="mt-0.5 line-clamp-2 text-xs text-ink-500">
          {product.description}
        </p>
      )}

      <div className="mt-auto pt-3">
        <p className="tnum mb-2 text-base font-bold text-ink-900">
          {formatMoney(product.price)}
          {product.unit && (
            <span className="text-xs font-medium text-ink-500">
              /{product.unit}
            </span>
          )}
        </p>

        {qty === 0 ? (
          <Button
            variant="secondary"
            onClick={() => onChange(1)}
            className="w-full"
          >
            Добавить
          </Button>
        ) : (
          <div className="flex justify-center">
            <QtyControl qty={qty} onChange={onChange} />
          </div>
        )}
      </div>
    </div>
  );
}

function plural(n: number, one: string, few: string, many: string) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}
