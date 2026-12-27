"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { requireUser } from "@/lib/auth/current-user";
import { isLevel } from "@/lib/levels";

export async function setLevel(level: string) {
  const user = await requireUser();
  if (!isLevel(level)) return;
  await getDb()
    .update(users)
    .set({ currentLevel: level, placedAt: new Date() })
    .where(eq(users.id, user.id));
  revalidatePath("/", "layout");
}
