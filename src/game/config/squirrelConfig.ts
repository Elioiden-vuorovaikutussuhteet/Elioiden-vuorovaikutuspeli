import { z } from "zod";

export const SquirrelConfigSchema = z.object({
  key: z.string(),
  textureKey: z.string(),
  textureFile: z.string(),
  returnSceneKey: z.string(),
  squirrelDepth: z.number(),
  squirrelWidth: z.number().min(0),
  squirrelHeight: z.number().min(0),
  scurrySegmentDuration: z.number().min(0),
  scurryEase: z.string(),
  scurryHopAmplitude: z.number().min(0),
  scurryHopDuration: z.number().min(0),
  scurryTiltAngle: z.number(),
  approachDuration: z.number().min(0),
  approachOffsetX: z.number(),
  postEatPauseDuration: z.number().min(0),
  fleeDuration: z.number().min(0),
  fleeEase: z.string(),
});

export type SquirrelConfig = z.infer<typeof SquirrelConfigSchema>;

export const squirrelConfig: SquirrelConfig = {
  key: "SquirrelScene",
  textureKey: "squirrel",
  textureFile: "squirrel.png",
  returnSceneKey: "GameScene",
  squirrelDepth: 1002,
  squirrelWidth: 150,
  squirrelHeight: 100,
  scurrySegmentDuration: 520,
  scurryEase: "Sine.easeInOut",
  scurryHopAmplitude: 14,
  scurryHopDuration: 120,
  scurryTiltAngle: 8,
  approachDuration: 620,
  approachOffsetX: 64,
  postEatPauseDuration: 220,
  fleeDuration: 680,
  fleeEase: "Quad.easeIn",
};
