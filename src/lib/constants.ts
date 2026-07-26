// Роли. SQLite не поддерживает enum, поэтому значения живут здесь.
export const ROLE = {
  ADMIN: "ADMIN",
  INMATE: "INMATE",
} as const;
export type Role = (typeof ROLE)[keyof typeof ROLE];

// Статусы заказа
export const ORDER_STATUS = {
  NEW: "NEW",
  ACCEPTED: "ACCEPTED",
  DELIVERED: "DELIVERED",
  CANCELLED: "CANCELLED",
} as const;
export type OrderStatus = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS];

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  NEW: "Новый",
  ACCEPTED: "Принят",
  DELIVERED: "Выдан",
  CANCELLED: "Отменён",
};

// Цвета статусов (классы Tailwind)
export const ORDER_STATUS_STYLE: Record<OrderStatus, string> = {
  NEW: "bg-amber-100 text-amber-900 ring-amber-200",
  ACCEPTED: "bg-sky-100 text-sky-900 ring-sky-200",
  DELIVERED: "bg-emerald-100 text-emerald-900 ring-emerald-200",
  CANCELLED: "bg-stone-200 text-stone-600 ring-stone-300",
};

// Типы операций по счёту
export const TX_TYPE = {
  DEPOSIT: "DEPOSIT", // админ зачислил
  WITHDRAWAL: "WITHDRAWAL", // админ списал вручную
  PURCHASE: "PURCHASE", // списание при оформлении заказа
  REFUND: "REFUND", // возврат при отмене заказа
} as const;
export type TxType = (typeof TX_TYPE)[keyof typeof TX_TYPE];

export const TX_TYPE_LABEL: Record<TxType, string> = {
  DEPOSIT: "Зачисление",
  WITHDRAWAL: "Списание",
  PURCHASE: "Покупка",
  REFUND: "Возврат",
};

// Сессия
export const SESSION_COOKIE = "sd_session";
export const SESSION_TTL_HOURS = 12;
