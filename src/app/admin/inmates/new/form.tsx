"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";

import { createInmateAction, type ActionState } from "@/actions/admin";
import { Alert, Button, Card, Field, Input, Textarea } from "@/components/ui";

function generatePassword() {
  // Без похожих символов (0/O, 1/l/I) — пароль диктуют вслух и переписывают от руки
  const alphabet = "abcdefghijkmnpqrstuvwxyz23456789";
  const values = new Uint32Array(10);
  crypto.getRandomValues(values);
  return Array.from(values, (v) => alphabet[v % alphabet.length]).join("");
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className="px-8 py-3 text-base">
      {pending ? "Создаём…" : "Создать счёт"}
    </Button>
  );
}

export function CreateInmateForm() {
  const [state, formAction] = useActionState<ActionState, FormData>(
    createInmateAction,
    {},
  );
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(true);

  return (
    <form action={formAction} className="space-y-5">
      {state.error && <Alert tone="error">{state.error}</Alert>}

      <Card className="space-y-4 p-5">
        <h2 className="text-base font-bold text-ink-900">Данные для входа</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Логин"
            required
            hint="Латиница, цифры, точка, дефис. Изменить потом нельзя."
          >
            <Input
              name="login"
              required
              minLength={3}
              maxLength={32}
              pattern="[A-Za-z0-9._\-]+"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="ivanov.ai"
            />
          </Field>

          <Field label="Пароль" required hint="Минимум 6 символов">
            <div className="flex gap-2">
              <Input
                name="password"
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                maxLength={100}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setPassword(generatePassword());
                  setShowPassword(true);
                }}
                className="shrink-0"
                title="Сгенерировать пароль"
              >
                Создать
              </Button>
            </div>
            <label className="mt-2 flex items-center gap-2 text-xs text-ink-500">
              <input
                type="checkbox"
                checked={showPassword}
                onChange={(e) => setShowPassword(e.target.checked)}
                className="h-4 w-4"
              />
              Показывать пароль
            </label>
          </Field>
        </div>

        <Alert tone="info">
          Запишите пароль сейчас — в системе он хранится в зашифрованном виде и
          посмотреть его позже нельзя. Забытый пароль можно только заменить новым.
        </Alert>
      </Card>

      <Card className="space-y-4 p-5">
        <h2 className="text-base font-bold text-ink-900">Осуждённый</h2>

        <Field label="ФИО полностью" required>
          <Input
            name="fullName"
            required
            minLength={3}
            maxLength={200}
            placeholder="Иванов Иван Иванович"
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="ИИН" hint="12 цифр, необязательно">
            <Input
              name="iin"
              inputMode="numeric"
              pattern="\d{12}"
              maxLength={12}
              placeholder="000000000000"
            />
          </Field>

          <Field label="Учреждение">
            <Input name="facility" maxLength={100} placeholder="УЧ-1" />
          </Field>

          <Field label="Отряд">
            <Input name="unit" maxLength={100} placeholder="Отряд 3" />
          </Field>
        </div>

        <Field label="Служебная заметка" hint="Видит только администратор">
          <Textarea name="note" maxLength={1000} rows={2} />
        </Field>
      </Card>

      <Card className="space-y-4 p-5">
        <h2 className="text-base font-bold text-ink-900">Счёт</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Стартовое зачисление, ₸"
            hint="Можно оставить пустым и пополнить позже"
          >
            <Input
              name="initialBalance"
              inputMode="numeric"
              placeholder="0"
              className="tnum"
            />
          </Field>

          <Field
            label="Месячный лимит трат, ₸"
            hint="Пусто — без ограничений"
          >
            <Input
              name="monthlyLimit"
              inputMode="numeric"
              placeholder="без лимита"
              className="tnum"
            />
          </Field>
        </div>
      </Card>

      <div className="flex justify-end">
        <SubmitButton />
      </div>
    </form>
  );
}
