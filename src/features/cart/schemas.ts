import { z } from "zod";
import { MAX_LINES } from "@/lib/cart/lines";

export const cartLinesSchema = z
  .array(
    z.object({
      kind: z.enum(["variant", "set"]),
      id: z.guid(),
    }),
  )
  .max(MAX_LINES);
