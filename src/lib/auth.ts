import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";

import { prisma } from "@/lib/prisma";
import { ROLE, SESSION_COOKIE, SESSION_TTL_HOURS, type Role } from "@/lib/constants";

function secret() {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 32) {
    throw new Error(
      "AUTH_SECRET не задан или короче 32 символов. Добавьте его в .env",
    );
  }
  return new TextEncoder().encode(value);
}

export type SessionPayload = { userId: string; role: Role };

export async function hashPassword(plain: string) {
  return bcrypt.hash(plain, 12);
}

export async function verifyPassword(plain: string, hash: string) {
  return bcrypt.compare(plain, hash);
}

export async function createSession(userId: string, role: Role) {
  const token = await new SignJWT({ userId, role })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_HOURS}h`)
    .sign(secret());

  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_HOURS * 60 * 60,
  });
}

export async function destroySession() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

export async function readSession(): Promise<SessionPayload | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, secret());
    const userId = payload.userId;
    const role = payload.role;
    if (typeof userId !== "string" || typeof role !== "string") return null;
    return { userId, role: role as Role };
  } catch {
    return null;
  }
}

/**
 * Текущий пользователь из БД. Не доверяем данным из токена, кроме id:
 * баланс, роль и признак блокировки читаем свежими на каждый запрос,
 * чтобы блокировка админом срабатывала немедленно.
 */
export async function getCurrentUser() {
  const session = await readSession();
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      login: true,
      role: true,
      fullName: true,
      balance: true,
      monthlyLimit: true,
      isActive: true,
      facility: true,
      unit: true,
    },
  });

  if (!user || !user.isActive) return null;
  return user;
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== ROLE.ADMIN) redirect("/");
  return user;
}

export async function requireInmate() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role === ROLE.ADMIN) redirect("/admin");
  return user;
}
