import { closeDb } from "../src/db";
import { findActiveUser } from "../src/lib/auth/users";
import { seedWriting } from "../tests/support/seed-progress";

// Three months of slowly improving work for "adik".
const user = (await findActiveUser("adik"))!;
for (let i = 0; i < 24; i++) {
  const daysAgo = 90 - i * 3.7;
  await seedWriting(user.id, daysAgo, 3 + Math.floor(i / 5) + (i % 3 === 0 ? 1 : 0), {
    slug: i % 8 === 0 ? "beginner-last-weekend" : "beginner-my-family",
    categories: ["tense", "article", ...(i < 14 ? (["spelling", "tense", "plural"] as const) : [])],
  });
}
await closeDb();
