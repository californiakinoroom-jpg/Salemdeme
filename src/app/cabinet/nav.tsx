"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/components/ui";

const LINKS = [
  { href: "/cabinet", label: "Каталог" },
  { href: "/cabinet/orders", label: "Мои заказы" },
  { href: "/cabinet/history", label: "Операции" },
];

export function CabinetNav() {
  const pathname = usePathname();

  return (
    <nav className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-2">
      {LINKS.map((link) => {
        const active =
          link.href === "/cabinet"
            ? pathname === "/cabinet"
            : pathname.startsWith(link.href);

        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-semibold transition",
              active
                ? "border-brand-500 text-brand-600"
                : "border-transparent text-ink-500 hover:text-ink-900",
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
