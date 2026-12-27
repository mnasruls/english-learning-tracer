import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb, getDb } from "@/db";
import { loginAttempts, sessions, users } from "@/db/schema";
import { login } from "@/lib/auth/login";
import { createSession, deleteSession, getSessionUser } from "@/lib/auth/sessions";
import { resetPassword } from "@/lib/auth/users";
import { makeUser, PASSWORD, resetDb } from "./helpers";

beforeEach(resetDb);
afterAll(closeDb);

describe("usernames", () => {
  it("are unique without looking at upper or lower case", async () => {
    await makeUser("budi");
    await expect(makeUser("Budi")).rejects.toThrow("already in use");
  });

  it("can be reused after the account is deleted", async () => {
    const old = await makeUser("budi");
    await getDb().update(users).set({ deletedAt: new Date() }).where(eq(users.id, old.id));
    const fresh = await makeUser("Budi");
    expect(await login("budi", PASSWORD, "ip")).toEqual({ ok: true, userId: fresh.id });
  });

  it("and passwords are validated", async () => {
    await expect(makeUser("a b")).rejects.toThrow();
    await makeUser("budi");
    await expect(resetPassword("budi", "short")).rejects.toThrow();
  });
});

describe("login", () => {
  it("rejects a wrong password and an unknown user in the same way", async () => {
    await makeUser();
    expect(await login("budi", "wrong", "ip")).toEqual({ ok: false, reason: "invalid" });
    expect(await login("nobody", "wrong", "ip")).toEqual({ ok: false, reason: "invalid" });
  });

  it("blocks the sixth attempt, even with the right password, then unblocks", async () => {
    await makeUser();
    for (let i = 0; i < 5; i++) await login("budi", "wrong", "ip");
    expect(await login("budi", PASSWORD, "other")).toEqual({ ok: false, reason: "blocked" });
    await getDb().update(loginAttempts).set({ createdAt: new Date(Date.now() - 16 * 60_000) });
    expect((await login("budi", PASSWORD, "ip")).ok).toBe(true);
  });

  it("counts parallel guesses", async () => {
    await makeUser();
    const results = await Promise.all(Array.from({ length: 12 }, () => login("budi", "x", "ip")));
    expect(results.filter((r) => !r.ok && r.reason === "invalid")).toHaveLength(5);
  });

  it("clears failed attempts after a success", async () => {
    await makeUser();
    for (let i = 0; i < 4; i++) await login("budi", "wrong", "ip");
    await login("budi", PASSWORD, "ip");
    expect(await login("budi", "wrong", "ip")).toEqual({ ok: false, reason: "invalid" });
  });
});

describe("sessions", () => {
  it("work until logout", async () => {
    const user = await makeUser();
    const { token } = await createSession(user.id);
    expect((await getSessionUser(token))?.username).toBe("budi");
    await deleteSession(token);
    expect(await getSessionUser(token)).toBeUndefined();
  });

  it("expire", async () => {
    const user = await makeUser();
    const { token } = await createSession(user.id);
    await getDb().update(sessions).set({ expiresAt: new Date(Date.now() - 1000) });
    expect(await getSessionUser(token)).toBeUndefined();
  });

  it("never store the token itself, and end on password reset", async () => {
    const user = await makeUser();
    const { token } = await createSession(user.id);
    const [row] = await getDb().select().from(sessions);
    expect(row?.tokenHash).not.toContain(token);
    await resetPassword("budi", "a brand new password");
    expect(await getSessionUser(token)).toBeUndefined();
  });
});
