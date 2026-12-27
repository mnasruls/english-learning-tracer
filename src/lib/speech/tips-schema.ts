import { z } from "zod";

export const tipsSchema = z.object({
  tips: z.array(z.object({ sound: z.string(), advice: z.string() })).describe("One or two tips"),
});
export type Tips = z.infer<typeof tipsSchema>;
