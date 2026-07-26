"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";

import {
  deleteInmateAction,
  depositAction,
  resetPasswordAction,
  updateInmateAction,
  withdrawAction,
  type ActionState,
} from "@/actions/admin";
import { Alert, Button, Card, Field, Input, Textarea } from "@/components/ui";
import { formatMoney } from "@/lib/money";

function Submit({
  children,
  variant,
  className,
}: {
  children: React.ReactNode;
  variant?: "primary" | "secondary" | "danger";
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant={variant} disabled={pending} className={className}>
      {pending ? "Выполняем…" : children}
    </Button>
  );
}

/* ── Зачисление и списание ──────────────────────────────────── */

const QUICK_AMOUNTS = [1000, 2000, 5000, 10000, 20000];

export function MoneyPanel({
  userId,
  balance,
}: {
  userId: string;
  balance: number;
}) {
  const [mode, setMode] = useState<"deposit" | "withdraw">("deposit");
  const action = mode === "deposit" ? depositAction : withdrawAction;
  const [state, formAction] = useActionState<ActionState, FormData>(action, {});
  const [amount, setAmount] = useState("");

  return (
    <Card className="p-5">
      <h2 className="mb-4 text-base font-bold text-ink-900">Операция по счёту</h2>

      <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-ink-100 p-1">
        <button
          type="button"
          onClick={() => setMode("deposit")}
          aria-pressed={mode === "deposit"}
          className={`min-h-10 rounded-lg py-2 text-sm font-bold transition ${
            mode === "deposit"
              ? "bg-white text-emerald-700 shadow-sm"
              : "text-ink-500 hover:text-ink-900"
          }`}
        >
          Зачислить
        </button>
        <button
          type="button"
          onClick={() => setMode("withdraw")}
          aria-pressed={mode === "withdraw"}
          className={`min-h-10 rounded-lg py-2 text-sm font-bold transition ${
            mode === "withdraw"
              ? "bg-white text-red-700 shadow-sm"
              : "text-ink-500 hover:text-ink-900"
          }`}
        >
          Списать
        </button>
      </div>

      {/* key сбрасывает состояние формы при переключении режима */}
      <form key={mode} action={formAction} className="space-y-3">
        <input type="hidden" name="userId" value={userId} />

        {state.error && <Alert tone="error">{state.error}</Alert>}
        {state.success && <Alert tone="success">{state.success}</Alert>}

        <Field label="Сумма, ₸" required>
          <Input
            name="amount"
            inputMode="numeric"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0"
            className="tnum text-lg font-bold"
          />
        </Field>

        <div className="flex flex-wrap gap-1.5">
          {QUICK_AMOUNTS.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setAmount(String(value))}
              className="min-h-9 rounded-lg bg-ink-100 px-3 py-1.5 text-xs font-bold text-ink-700 transition hover:bg-ink-200"
            >
              +{value.toLocaleString("ru-RU")}
            </button>
          ))}
        </div>

        {mode === "withdraw" && (
          <p className="text-xs text-ink-500">
            Доступно к списанию: {formatMoney(balance)}
          </p>
        )}

        <Field label="Основание" hint="Попадёт в журнал операций">
          <Input
            name="comment"
            maxLength={300}
            placeholder={
              mode === "deposit"
                ? "Например: перевод от родственника"
                : "Например: возврат ошибочного зачисления"
            }
          />
        </Field>

        <Submit
          variant={mode === "deposit" ? "primary" : "danger"}
          className="w-full py-3 text-base"
        >
          {mode === "deposit" ? "Зачислить на счёт" : "Списать со счёта"}
        </Submit>
      </form>
    </Card>
  );
}

/* ── Анкета ─────────────────────────────────────────────────── */

export function EditPanel({
  user,
}: {
  user: {
    id: string;
    fullName: string;
    iin: string | null;
    facility: string | null;
    unit: string | null;
    note: string | null;
    monthlyLimit: number | null;
  };
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    updateInmateAction,
    {},
  );

  return (
    <Card className="p-5">
      <h2 className="mb-4 text-base font-bold text-ink-900">Анкета</h2>

      <form action={formAction} className="space-y-4">
        <input type="hidden" name="userId" value={user.id} />

        {state.error && <Alert tone="error">{state.error}</Alert>}
        {state.success && <Alert tone="success">{state.success}</Alert>}

        <Field label="ФИО полностью" required>
          <Input name="fullName" defaultValue={user.fullName} required maxLength={200} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="ИИН">
            <Input
              name="iin"
              defaultValue={user.iin ?? ""}
              inputMode="numeric"
              pattern="\d{12}"
              maxLength={12}
            />
          </Field>
          <Field label="Учреждение">
            <Input name="facility" defaultValue={user.facility ?? ""} maxLength={100} />
          </Field>
          <Field label="Отряд">
            <Input name="unit" defaultValue={user.unit ?? ""} maxLength={100} />
          </Field>
        </div>

        <Field label="Месячный лимит трат, ₸" hint="Пусто — без ограничений">
          <Input
            name="monthlyLimit"
            defaultValue={user.monthlyLimit ?? ""}
            inputMode="numeric"
            placeholder="без лимита"
            className="tnum"
          />
        </Field>

        <Field label="Служебная заметка">
          <Textarea name="note" defaultValue={user.note ?? ""} maxLength={1000} rows={2} />
        </Field>

        <Submit variant="secondary">Сохранить анкету</Submit>
      </form>
    </Card>
  );
}

/* ── Пароль ─────────────────────────────────────────────────── */

export function PasswordPanel({ userId }: { userId: string }) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    resetPasswordAction,
    {},
  );

  return (
    <Card className="p-5">
      <h2 className="mb-1 text-base font-bold text-ink-900">Смена пароля</h2>
      <p className="mb-4 text-sm text-ink-500">
        Старый пароль восстановить нельзя — можно только задать новый.
      </p>

      <form action={formAction} className="space-y-3">
        <input type="hidden" name="userId" value={userId} />

        {state.error && <Alert tone="error">{state.error}</Alert>}
        {state.success && <Alert tone="success">{state.success}</Alert>}

        <Field label="Новый пароль" required hint="Минимум 6 символов">
          <Input name="password" type="text" required minLength={6} maxLength={100} />
        </Field>

        <Submit variant="secondary">Установить пароль</Submit>
      </form>
    </Card>
  );
}

/* ── Удаление ───────────────────────────────────────────────── */

export function DeletePanel({
  userId,
  login,
}: {
  userId: string;
  login: string;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState<ActionState, FormData>(
    deleteInmateAction,
    {},
  );

  return (
    <Card className="border-red-200 p-5">
      <h2 className="mb-1 text-base font-bold text-red-900">Удаление счёта</h2>
      <p className="mb-4 text-sm text-ink-600">
        Вместе с учётной записью безвозвратно удаляются все её заказы и весь журнал
        операций. Если нужно просто закрыть доступ — используйте блокировку, она
        сохраняет историю.
      </p>

      {!open ? (
        <Button variant="secondary" onClick={() => setOpen(true)}>
          Удалить навсегда
        </Button>
      ) : (
        <form action={formAction} className="space-y-3">
          <input type="hidden" name="userId" value={userId} />

          {state.error && <Alert tone="error">{state.error}</Alert>}

          <Field
            label={`Для подтверждения введите логин: ${login}`}
            required
          >
            <Input
              name="confirmation"
              required
              autoComplete="off"
              autoCapitalize="none"
              placeholder={login}
            />
          </Field>

          <div className="flex gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Отмена
            </Button>
            <Submit variant="danger">Удалить безвозвратно</Submit>
          </div>
        </form>
      )}
    </Card>
  );
}
