import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

import { SESSION_COOKIE } from "@/lib/constants";

/**
 * Быстрая отсечка неавторизованных до рендера страницы.
 * Полноценная проверка (роль, блокировка) всё равно выполняется в layout'ах
 * с обращением к БД — здесь только чтобы не мигал пустой экран.
 */
export default async function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;

  if (!token) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  try {
    const secret = new TextEncoder().encode(process.env.AUTH_SECRET);
    const { payload } = await jwtVerify(token, secret);

    // В админку — только с ролью ADMIN
    if (
      request.nextUrl.pathname.startsWith("/admin") &&
      payload.role !== "ADMIN"
    ) {
      return NextResponse.redirect(new URL("/cabinet", request.url));
    }

    return NextResponse.next();
  } catch {
    // Просроченный или подделанный токен — чистим и отправляем на вход
    const response = NextResponse.redirect(new URL("/login", request.url));
    response.cookies.delete(SESSION_COOKIE);
    return response;
  }
}

export const config = {
  matcher: ["/admin/:path*", "/cabinet/:path*"],
};
