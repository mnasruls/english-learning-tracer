import { execFileSync } from "node:child_process";
import postgres from "postgres";

// Fresh database with two users for every run.
const url = new URL(process.env.DATABASE_URL!);
if (!url.pathname.endsWith("_e2e")) throw new Error("Refusing to reset a database that is not *_e2e");
const name = url.pathname.slice(1);
const adminUrl = new URL(url);
adminUrl.pathname = "/postgres";
const admin = postgres(adminUrl.href, { max: 1, onnotice: () => {} });
await admin.unsafe(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
await admin.unsafe(`CREATE DATABASE "${name}"`);
await admin.end();

const run = (...args: string[]) =>
  execFileSync("npx", ["tsx", ...args], {
    stdio: "inherit",
    env: { ...process.env, USER_PASSWORD: "e2e password 123", USER_TIMEZONE: "Asia/Jakarta" },
  });
run("scripts/migrate.ts");
run("scripts/content-sync.ts");
run("scripts/user-create.ts", "budi");
run("scripts/user-create.ts", "adik");
run("scripts/user-create.ts", "tamu");
run("scripts/user-create.ts", "baru");
run("scripts/user-create.ts", "bicara");
run("e2e/seed.ts");
