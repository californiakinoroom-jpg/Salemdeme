"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { createSession, destroySession, verifyPassword } from "@/lib/auth";
import { ROLE, type Role } from "@/lib/constants";

const loginSchema = z.object({
  login: z.string().trim().min(1, "Введите логин").max(64),
  password: z.string().min(1, "Введите пароль").max(200),
});

export type LoginState = { error?: string };

export async function loginAction(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    login: formData.get("login"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Проверьте поля" };
  }

  const login = parsed.data.login.toLowerCase();

  const user = await prisma.user.findUnique({
    where: { login },
    select: {
      id: true,
      passwordHash: true,
      role: true,
      isActive: true,
    },
  });

  // Одинаковый текст при неверном логине и при неверном пароле —
  // чтобы нельзя было перебором выяснить, какие логины существуют.
  const invalid = { error: "Неверный логин или пароль" };

  if (!user) {
    // Холостая проверка, чтобы ответ занимал столько же времени, что и при
    // существующем пользователе, и по задержке нельзя было угадать логин.
    await verifyPassword(
      parsed.data.password,
      "$2b$12$0000000000000000000000000000000000000000000000000000",
    ).catch(() => false);
    return invalid;
  }

  const ok = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!ok) return invalid;

  if (!user.isActive) {
    return { error: "Учётная запись заблокирована. Обратитесь к администратору." };
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  await createSession(user.id, user.role as Role);

  redirect(user.role === ROLE.ADMIN ? "/admin" : "/cabinet");
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}
