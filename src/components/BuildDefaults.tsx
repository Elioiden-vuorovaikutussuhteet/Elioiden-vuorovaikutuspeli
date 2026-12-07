import { z } from "zod";

export type Schema = z.ZodObject<z.ZodRawShape>;

export function buildDefaults(schema: Schema): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, field] of Object.entries(schema.shape)) {
    if (field instanceof z.ZodNumber) out[key] = 0;
    else if (field instanceof z.ZodString) out[key] = "";
    else if (field instanceof z.ZodBoolean) out[key] = false;
    else if (field instanceof z.ZodArray) out[key] = [];
    else if (field instanceof z.ZodObject) out[key] = buildDefaults(field as Schema);
  }
  return out;
}