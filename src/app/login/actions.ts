"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { endSession, startSession } from "@/lib/auth/current-user";
import { LOCK_MINUTES, login } from "@/lib/auth/login";

export type LoginState = { error?: string; username?: string };

export async function loginAction(_previous: LoginState, form: FormData): Promise<LoginState> {
  const username = String(form.get("username") ?? "");
  const password = String(form.get("password") ?? "").slice(0, 200);
  // On Vercel this header is set by the platform and cannot be faked by the client.
  const forwarded = (await headers()).get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || "unknown";

  const result = await login(username, password, ip);
  if (!result.ok) {
    const error =
      result.reason === "blocked"
        ? `Too many failed logins. Try again in ${LOCK_MINUTES} minutes.`
        : "Wrong username or password.";
    return { error, username };
  }
  await startSession(result.userId);
  redirect("/");
}

export async function logoutAction() {
  await endSession();
  redirect("/login");
}
