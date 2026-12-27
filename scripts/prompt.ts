import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";

export async function ask(question: string, options: { hidden?: boolean } = {}) {
  let muted = false;
  const output = new Writable({
    write(chunk, _encoding, done) {
      if (!muted) process.stdout.write(chunk);
      done();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY });
  const answer = rl.question(question);
  muted = options.hidden ?? false;
  const value = await answer;
  rl.close();
  if (muted) process.stdout.write("\n");
  return value.trim();
}

/** Uses USER_PASSWORD when set, otherwise asks twice without showing the text. */
export async function askNewPassword() {
  if (process.env.USER_PASSWORD) return process.env.USER_PASSWORD;
  const password = await ask("Password (at least 10 characters): ", { hidden: true });
  if (password !== (await ask("Repeat password: ", { hidden: true }))) {
    throw new Error("The passwords do not match");
  }
  return password;
}

export async function run(main: () => Promise<void>) {
  const { closeDb } = await import("../src/db");
  try {
    await main();
  } catch (error) {
    const zod = error as { issues?: { message: string }[] };
    console.error(zod.issues?.map((i) => i.message).join("\n") ?? (error as Error).message);
    process.exitCode = 1;
  } finally {
    await closeDb();
  }
}
