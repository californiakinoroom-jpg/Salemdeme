"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import { updatePriceAction, type ActionState } from "@/actions/admin";
import { cn } from "@/components/ui";

function SaveButton({ dirty }: { dirty: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={cn(
        "min-h-9 rounded-lg px-3 text-xs font-bold transition disabled:opacity-50",
        dirty
          ? "bg-brand-500 text-white hover:bg-brand-600"
          : "bg-ink-100 text-ink-500 hover:bg-ink-200",
      )}
    >
      {pending ? "…" : "OK"}
    </button>
  );
}

export function PriceForm({
  productId,
  price,
}: {
  productId: string;
  price: number;
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    updatePriceAction,
    {},
  );

  return (
    <form action={formAction} className="flex items-center gap-1.5">
      <input type="hidden" name="productId" value={productId} />
      <input
        name="price"
        defaultValue={price}
        inputMode="numeric"
        aria-label="Цена, ₸"
        className="tnum min-h-9 w-24 rounded-lg border border-ink-300 bg-white px-2 py-1.5 text-right text-sm font-bold focus:border-brand-500 focus:outline-none"
      />
      <SaveButton dirty={Boolean(state.error)} />
      {state.error && (
        <span className="text-xs font-semibold text-red-700">{state.error}</span>
      )}
    </form>
  );
}
