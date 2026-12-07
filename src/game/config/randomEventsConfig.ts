import { z } from "zod";

export const RandomEventsConfigSchema = z.object({
  spawnDelayMs: z.number().min(0),
  checkIntervalMs: z.number().positive(),
  spawnChance: z.number().min(0).max(1),
  maxEventsPerGame: z.number().int().min(0),
});

export type RandomEventsConfig = z.infer<typeof RandomEventsConfigSchema>;

export const randomEventsConfig: RandomEventsConfig = {
  spawnDelayMs: 3000,
  checkIntervalMs: 30000,
  spawnChance: 0.25,
  maxEventsPerGame: 4,
};
