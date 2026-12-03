import { z } from "zod";

export const ImageConfigSchema = z.object({
  fallbackSize: z
    .number()
    .int()
    .min(16)
    .max(512)
    .describe("Fallback texture width and height in pixels"),
  fallbackColor: z
  .number()
  .int()
  .min(0)
  .max(0xffffff)
  .describe("Fallback texture hex color (0xRRGGBB)")
  .meta({ input: "color" }),
});

export type ImageConfig = z.infer<typeof ImageConfigSchema>;

export const imageConfig: ImageConfig = {
  fallbackSize: 128,
  fallbackColor: 0x94a3b8,
};
