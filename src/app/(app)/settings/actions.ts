"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { requireUser } from "@/lib/auth/current-user";
import { THEME_COOKIE, toTheme } from "@/lib/theme";

export async function saveSettings(
  _previous: { saved?: boolean; error?: string },
  form: FormData,
): Promise<{ saved?: boolean; error?: string }> {
  const user = await requireUser();
  const dailyGoal = Number(form.get("dailyGoal"));
  const timezone = String(form.get("timezone") ?? "");
  if (![1, 2, 3].includes(dailyGoal)) return { error: "Choose a daily goal." };
  if (!Intl.supportedValuesOf("timeZone").includes(timezone) && timezone !== user.timezone) {
    return { error: "Choose a timezone from the list." };
  }
  await getDb()
    .update(users)
    .set({ dailyGoal, timezone, shareProgress: form.get("shareProgress") === "on" })
    .where(eq(users.id, user.id));
  (await cookies()).set(THEME_COOKIE, toTheme(form.get("theme")), {
    path: "/",
    sameSite: "lax",
    maxAge: 31_536_000,
  });
  revalidatePath("/", "layout");
  return { saved: true };
}
