import { z } from "zod";

export const RandomEventEffectSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("damage"),
    amount: z.number().min(0),
  }),
  z.object({
    type: z.literal("heal"),
    amount: z.number().min(0),
  }),
  z.object({
    type: z.literal("remove"),
  }),
]);

export const RandomEventDataSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  affectedOrganisms: z.array(z.string().min(1)).min(1),
  chance: z.number().min(0),
  maxOccurrencesPerGame: z.number().int().min(0).optional(),
  effect: RandomEventEffectSchema,
});

export type RandomEventEffect = z.infer<typeof RandomEventEffectSchema>;
export type RandomEventData = z.infer<typeof RandomEventDataSchema>;

export const randomEvents: RandomEventData[] = [
  {
    id: "lightningStrike",
    name: "Lightning Strike",
    affectedOrganisms: ["sapota", "acacia"],
    chance: 50,
    maxOccurrencesPerGame: 1,
    effect: {
      type: "damage",
      amount: 80,
    },
  },

  {
    id: "squirrel",
    name: "Squirrel",
    affectedOrganisms: ["amf"],
    chance: 50,
    maxOccurrencesPerGame: 1,
    effect: {
      type: "damage",
      amount: 40,
    },
  },
  {
    id: "carcass",
    name: "Carcass",
    affectedOrganisms: ["amf"],
    chance: 50,
    effect: {
      type: "heal",
      amount: 40,
    },
  },
];
