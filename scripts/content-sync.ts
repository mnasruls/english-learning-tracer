import { syncContent } from "../src/lib/exercises/content";
import { run } from "./prompt";

run(async () => {
  console.log(`${await syncContent()} exercises are up to date`);
});
