import { hash, verify } from "@node-rs/argon2";
import { z } from "zod";

export const usernameSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_]{3,20}$/, "Username must be 3-20 letters, numbers or _");

export const passwordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .max(200, "Password is too long");

// OWASP recommendation for argon2id (the library's default algorithm).
const OPTIONS = { memoryCost: 19456, timeCost: 2, parallelism: 1 };

export const hashPassword = (password: string) => hash(password, OPTIONS);

let dummyHash: Promise<string> | undefined;

/** Does the same work when the user does not exist, so timing reveals nothing. */
export async function verifyPassword(passwordHash: string | undefined, password: string) {
  dummyHash ??= hashPassword("no-such-user-password");
  const ok = await verify(passwordHash ?? (await dummyHash), password);
  return ok && passwordHash !== undefined;
}
