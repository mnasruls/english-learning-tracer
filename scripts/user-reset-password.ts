import { resetPassword } from "../src/lib/auth/users";
import { ask, askNewPassword, run } from "./prompt";

run(async () => {
  const username = process.argv[2] ?? (await ask("Username: "));
  await resetPassword(username, await askNewPassword());
  console.log(`Password changed. "${username}" is logged out on all devices.`);
});
