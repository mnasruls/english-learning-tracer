import { createUser } from "../src/lib/auth/users";
import { ask, askNewPassword, run } from "./prompt";

run(async () => {
  const username = process.argv[2] ?? (await ask("Username: "));
  const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const timezone = process.env.USER_TIMEZONE ?? local;
  new Intl.DateTimeFormat("en", { timeZone: timezone }); // throws if the name is not valid
  const user = await createUser({ username, password: await askNewPassword(), timezone });
  console.log(`Created "${user.username}" (timezone ${user.timezone})`);
});
