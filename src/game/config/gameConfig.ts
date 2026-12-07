import { z } from "zod";

export const GameConfigSchema = z.object({
  backgroundColor: z.number().int().min(0).max(0xffffff).meta({ input: "color" }),
});

export type GameConfig = z.infer<typeof GameConfigSchema>;

export const gameconfig: GameConfig = {
  backgroundColor: 0xf9f980,
};