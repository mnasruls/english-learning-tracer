import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { notInArray, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../../db";
import { exercises } from "../../db/schema";
import { LEVELS } from "../levels";
import { exerciseFileSchema, SKILL_OF } from "./types";

/** Reads and checks every file in `content/<level>/`. Throws before anything is saved. */
export async function readContent(root = "content") {
  const rows: (typeof exercises.$inferInsert)[] = [];
  for (const level of LEVELS) {
    const dir = path.join(root, level);
    for (const name of (await readdir(dir)).filter((n) => n.endsWith(".json")).sort()) {
      const file = path.join(dir, name);
      const parsed = z.array(exerciseFileSchema).safeParse(JSON.parse(await readFile(file, "utf8")));
      if (!parsed.success) throw new Error(`${file}\n${z.prettifyError(parsed.error)}`);
      rows.push(...parsed.data.map((e) => ({ ...e, level, skill: SKILL_OF[e.type], isActive: true })));
    }
  }
  const slugs = rows.map((r) => r.slug);
  const duplicate = slugs.find((slug, i) => slugs.indexOf(slug) !== i);
  if (duplicate) throw new Error(`Slug "${duplicate}" is used twice`);
  return rows;
}

/** Inserts or updates by slug. Exercises whose file entry is gone are hidden, not deleted. */
export async function syncContent(root?: string) {
  const rows = await readContent(root);
  await getDb().transaction(async (tx) => {
    await tx
      .insert(exercises)
      .values(rows)
      .onConflictDoUpdate({
        target: exercises.slug,
        set: {
          level: sql`excluded.level`,
          skill: sql`excluded.skill`,
          type: sql`excluded.type`,
          title: sql`excluded.title`,
          content: sql`excluded.content`,
          isCheckpoint: sql`excluded.is_checkpoint`,
          isActive: sql`true`,
        },
      });
    await tx
      .update(exercises)
      .set({ isActive: false })
      .where(notInArray(exercises.slug, rows.map((r) => r.slug)));
  });
  return rows.length;
}
