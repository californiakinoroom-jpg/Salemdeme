import Link from "next/link";

import { Button, Card, Select } from "@/components/ui";

export const SORT_OPTIONS = [
  { value: "created_desc", label: "Сначала новые" },
  { value: "name_asc", label: "По ФИО (А→Я)" },
  { value: "balance_desc", label: "Баланс: больше → меньше" },
  { value: "balance_asc", label: "Баланс: меньше → больше" },
  { value: "deposited_desc", label: "Больше всего зачислено" },
  { value: "spent_desc", label: "Больше всего потрачено" },
  { value: "orders_desc", label: "Больше всего заказов" },
  { value: "lastorder_desc", label: "По дате последнего заказа" },
] as const;

export const STATUS_OPTIONS = [
  { value: "all", label: "Все статусы" },
  { value: "active", label: "Только активные" },
  { value: "blocked", label: "Только заблокированные" },
] as const;

export const BALANCE_OPTIONS = [
  { value: "all", label: "Любой баланс" },
  { value: "zero", label: "Нулевой баланс" },
  { value: "positive", label: "Есть деньги" },
  { value: "low", label: "Меньше 2 000 ₸" },
  { value: "rich", label: "Больше 50 000 ₸" },
] as const;

export const DEPOSIT_OPTIONS = [
  { value: "all", label: "Любые пополнения" },
  { value: "never", label: "Ни разу не пополнялся" },
  { value: "has", label: "Есть пополнения" },
] as const;

export type InmateFilters = {
  q: string;
  status: string;
  balance: string;
  deposits: string;
  facility: string;
  sort: string;
};

export function FiltersBar({
  filters,
  facilities,
  resultCount,
}: {
  filters: InmateFilters;
  facilities: string[];
  resultCount: number;
}) {
  const isFiltered =
    filters.q !== "" ||
    filters.status !== "all" ||
    filters.balance !== "all" ||
    filters.deposits !== "all" ||
    filters.facility !== "";

  return (
    <Card className="mb-5 p-4">
      {/* Обычная GET-форма: фильтры остаются в адресе, ссылку можно переслать */}
      <form method="get" className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="search"
            name="q"
            defaultValue={filters.q}
            placeholder="Поиск по ФИО, логину или ИИН…"
            aria-label="Поиск"
            className="min-h-11 flex-1 rounded-xl border border-ink-300 bg-white px-3.5 py-2.5 text-base placeholder:text-ink-400 focus:border-brand-500 focus:outline-none"
          />
          <Button type="submit" className="sm:w-32">
            Найти
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
          <Select name="status" defaultValue={filters.status} aria-label="Статус">
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>

          <Select name="balance" defaultValue={filters.balance} aria-label="Баланс">
            {BALANCE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>

          <Select
            name="deposits"
            defaultValue={filters.deposits}
            aria-label="Пополнения"
          >
            {DEPOSIT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>

          <Select
            name="facility"
            defaultValue={filters.facility}
            aria-label="Учреждение"
          >
            <option value="">Все учреждения</option>
            {facilities.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </Select>

          <Select name="sort" defaultValue={filters.sort} aria-label="Сортировка">
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <p className="text-sm text-ink-500">
            Найдено: <span className="font-bold text-ink-900">{resultCount}</span>
          </p>
          <div className="flex gap-2">
            {isFiltered && (
              <Link href="/admin/inmates">
                <Button variant="ghost" type="button">
                  Сбросить
                </Button>
              </Link>
            )}
            <Button type="submit" variant="secondary">
              Применить
            </Button>
          </div>
        </div>
      </form>
    </Card>
  );
}
