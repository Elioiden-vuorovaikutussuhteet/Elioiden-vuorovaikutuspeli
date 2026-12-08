import { z } from "zod";

export const ButtonUIConfigSchema = z.object({
  arrowButtonX: z.number(),
  arrowButtonYOffset: z.number(),
});

export { ButtonUIConfigSchema as ButtonLayoutUIConfigSchema };

export type ButtonUIConfig = z.infer<typeof ButtonUIConfigSchema>;

export const buttonUIConfig: ButtonUIConfig = {
  arrowButtonX: 60,
  arrowButtonYOffset: 50,
};

export const SpriteButtonBaseSchema = z.object({
  scale: z.number(),
  hoverAlpha: z.number(),
  defaultAlpha: z.number(),
  clickEvent: z.string(),
});

export const CursorButtonUIConfigSchema = SpriteButtonBaseSchema.extend({
  hoverTint: z.number().int().min(0).max(0xffffff).meta({ input: "color" }),
  selectedTint: z.number().int().min(0).max(0xffffff).meta({ input: "color" }),
});

export type CursorButtonUIConfig = z.infer<typeof CursorButtonUIConfigSchema>;

export const cursorButtonUIConfig: CursorButtonUIConfig = {
  scale: 0.05,
  hoverAlpha: 0.8,
  defaultAlpha: 1,
  hoverTint: 0x999999,
  selectedTint: 0x777777,
  clickEvent: "cursorButtonClicked",
};

export const InfoButtonUIConfigSchema = SpriteButtonBaseSchema.extend({
  texture: z.string(),
  hoverTint: z.number().int().min(0).max(0xffffff).meta({ input: "color" }),
});

export type InfoButtonUIConfig = z.infer<typeof InfoButtonUIConfigSchema>;

export const infoButtonUIConfig: InfoButtonUIConfig = {
  texture: "infobutton_sprite",
  scale: 0.05,
  hoverAlpha: 0.8,
  defaultAlpha: 1,
  hoverTint: 0x777777,
  clickEvent: "infoButtonClicked",
};

export const SettingsButtonUIConfigSchema = SpriteButtonBaseSchema.extend({
  texture: z.string(),
  hoverTint: z.number().int().min(0).max(0xffffff).meta({ input: "color" }),
});

export type SettingsButtonUIConfig = z.infer<
  typeof SettingsButtonUIConfigSchema
>;

export const settingsButtonUIConfig: SettingsButtonUIConfig = {
  texture: "settingsbutton_sprite",
  scale: 0.16,
  hoverAlpha: 0.8,
  defaultAlpha: 1,
  hoverTint: 0x777777,
  clickEvent: "settingsButtonClicked",
};

export const MenuButtonUIConfigSchema = SpriteButtonBaseSchema.extend({
  texture: z.string(),
  hoverTint: z.number().int().min(0).max(0xffffff).meta({ input: "color" }),
});

export type MenuButtonUIConfig = z.infer<typeof MenuButtonUIConfigSchema>;

export const menuButtonUIConfig: MenuButtonUIConfig = {
  texture: "menubutton_sprite",
  scale: 0.15,
  hoverAlpha: 0.6,
  defaultAlpha: 1,
  hoverTint: 0x777777,
  clickEvent: "menuButtonClicked",
};

export const PulseButtonUIConfigSchema = SpriteButtonBaseSchema.extend({
  texture: z.string(),
  hoverTint: z.number().int().min(0).max(0xffffff).meta({ input: "color" }),
  activeTint: z.number().int().min(0).max(0xffffff).meta({ input: "color" }),
});

export type PulseButtonUIConfig = z.infer<typeof PulseButtonUIConfigSchema>;

export const pulseButtonUIConfig: PulseButtonUIConfig = {
  texture: "pulsebutton_sprite",
  scale: 0.05,
  hoverAlpha: 0.6,
  defaultAlpha: 1,
  hoverTint: 0x777777,
  activeTint: 0xffff00,
  clickEvent: "pulseButtonClicked",
};

export const BaseButtonBoxStyleSchema = z.object({
  cornerRadius: z.number(),
  backgroundColor: z
    .number()
    .int()
    .min(0)
    .max(0xffffff)
    .meta({ input: "color" }),
  defaultAlpha: z.number(),
  hoverAlpha: z.number(),
  borderColor: z.number().int().min(0).max(0xffffff).meta({ input: "color" }),
  borderAlpha: z.number(),
  fontFamily: z.string(),
  fontSize: z.string(),
  textColor: z.string().meta({ input: "color" }),
});

export type BaseButtonBoxStyle = z.infer<typeof BaseButtonBoxStyleSchema>;

export const defaultButtonBoxStyle: BaseButtonBoxStyle = {
  cornerRadius: 10,
  backgroundColor: 0x000000,
  defaultAlpha: 0.7,
  hoverAlpha: 0.9,
  borderColor: 0xffffff,
  borderAlpha: 1,
  fontFamily: "monospace",
  fontSize: "15px",
  textColor: "#ffffff",
};

export const CloseButtonUIConfigSchema = BaseButtonBoxStyleSchema.extend({
  defaultLabel: z.string(),
  width: z.number(),
  height: z.number(),
  fontStyle: z.string(),
  hoverTextColor: z.string().meta({ input: "color" }),
  textOrigin: z.number(),
  pressedAlpha: z.number(),
  clickEvent: z.string(),
});

export type CloseButtonUIConfig = z.infer<typeof CloseButtonUIConfigSchema>;

export const closeButtonUIConfig: CloseButtonUIConfig = {
  ...defaultButtonBoxStyle,
  defaultLabel: "Close",
  width: 90,
  height: 32,
  fontStyle: "bold",
  hoverTextColor: "#cccccc",
  textOrigin: 0.5,
  defaultAlpha: 0.2,
  hoverAlpha: 0.4,
  pressedAlpha: 0.8,
  clickEvent: "closeButtonClicked",
};

export const HintButtonUIConfigSchema = BaseButtonBoxStyleSchema.extend({
  width: z.number(),
  height: z.number(),
  borderWidth: z.number(),
  label: z.string(),
  coinTexture: z.string(),
  coinScale: z.number(),
  gap: z.number(),
  fallbackTextWidth: z.number(),
  fallbackCoinWidth: z.number(),
  clickEvent: z.string(),
});

export type HintButtonUIConfig = z.infer<typeof HintButtonUIConfigSchema>;

export const hintButtonUIConfig: HintButtonUIConfig = {
  ...defaultButtonBoxStyle,
  width: 130,
  height: 36,
  borderWidth: 3,
  label: "Hint 100",
  coinTexture: "coin",
  coinScale: 0.4,
  gap: 6,
  fallbackTextWidth: 72,
  fallbackCoinWidth: 19,
  clickEvent: "hintButtonClicked",
};

export const ArrowButtonUIConfigSchema = BaseButtonBoxStyleSchema.extend({
  width: z.number(),
  height: z.number(),
  borderWidth: z.number(),
  selectedAlpha: z.number(),
  arrowColor: z.number().int().min(0).max(0xffffff).meta({ input: "color" }),
  clickEvent: z.string(),
});

export type ArrowButtonUIConfig = z.infer<typeof ArrowButtonUIConfigSchema>;

export const arrowButtonUIConfig: ArrowButtonUIConfig = {
  ...defaultButtonBoxStyle,
  width: 56,
  height: 56,
  borderWidth: 3,
  selectedAlpha: 1,
  arrowColor: 0xffffff,
  clickEvent: "arrowButtonClicked",
};
