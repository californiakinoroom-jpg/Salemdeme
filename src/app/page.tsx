import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth";
import { ROLE } from "@/lib/constants";

/** Корень только распределяет по ролям, своего содержимого не имеет. */
export default async function RootPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  redirect(user.role === ROLE.ADMIN ? "/admin" : "/cabinet");
}
