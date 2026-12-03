import {
  ArrowUIConfigSchema,
  PermanentArrowUIConfigSchema,
  arrowUIConfig,
  permanentArrowUIConfig,
} from "./arrowConfig";
import {
  ArrowButtonUIConfigSchema,
  ButtonLayoutUIConfigSchema,
  CloseButtonUIConfigSchema,
  CursorButtonUIConfigSchema,
  HintButtonUIConfigSchema,
  InfoButtonUIConfigSchema,
  MenuButtonUIConfigSchema,
  arrowButtonUIConfig,
  buttonUIConfig,
  closeButtonUIConfig,
  cursorButtonUIConfig,
  hintButtonUIConfig,
  infoButtonUIConfig,
  menuButtonUIConfig,
} from "./buttonConfig";
import { CameraConfigSchema, cameraConfig } from "./cameraConfig";
import { DEFAULT_FORCE_CONFIG, ForceLayoutConfigSchema } from "./forceConfig";
import { GlowConfigSchema, glowConfig } from "./glowConfig";
import { ImageConfigSchema, imageConfig } from "./imageConfig";
import {
  InteractionConfigSchema,
  interactionConfig,
} from "./interactionConfig";
import { LightningConfigSchema, lightningConfig } from "./lightningConfig";
import { OrganismUIConfigSchema, organismUIConfig } from "./organismConfig";
import {
  PulseSpeedMultipliersSchema,
  pulseSpeedMultipliers,
} from "./pulseSpeedConfig";
import {
  EndSceneConfigSchema,
  GameOverSceneConfigSchema,
  GameSceneConfigSchema,
  MenuSceneConfigSchema,
  OrganismInfoSceneConfigSchema,
  PopupSceneConfigSchema,
  TutorialSceneConfigSchema,
  endSceneConfig,
  gameOverSceneConfig,
  gameSceneConfig,
  menuSceneConfig,
  organismInfoSceneConfig,
  popupSceneConfig,
  tutorialSceneConfig,
} from "./sceneConfig";
import { ScoreConfigSchema, scoreConfig } from "./scoreConfig";
import { SpawnOrderSchema, spawnOrder } from "./spawnOrderConfig";

export const configRegistry = [
  {
    id: "camera",
    label: "Camera",
    sections: [
      {
        id: "camera",
        label: "Camera Settings",
        schema: CameraConfigSchema,
        defaults: cameraConfig,
      },
    ],
  },
  {
    id: "force",
    label: "Force",
    sections: [
      {
        id: "force",
        label: "Force Layout",
        schema: ForceLayoutConfigSchema,
        defaults: DEFAULT_FORCE_CONFIG,
      },
    ],
  },
  {
    id: "glow",
    label: "Glow",
    sections: [
      {
        id: "glow",
        label: "Glow Settings",
        schema: GlowConfigSchema,
        defaults: glowConfig,
      },
    ],
  },
  {
    id: "image",
    label: "Image",
    sections: [
      {
        id: "image",
        label: "Image Settings",
        schema: ImageConfigSchema,
        defaults: imageConfig,
      },
    ],
  },
  {
    id: "interaction",
    label: "Interaction",
    sections: [
      {
        id: "interaction",
        label: "Interaction Settings",
        schema: InteractionConfigSchema,
        defaults: interactionConfig,
      },
    ],
  },
  {
    id: "organism",
    label: "Organism",
    sections: [
      {
        id: "organism",
        label: "Organism Settings",
        schema: OrganismUIConfigSchema,
        defaults: organismUIConfig,
      },
    ],
  },
  {
    id: "pulseSpeed",
    label: "Pulse Speed",
    sections: [
      {
        id: "pulseSpeed",
        label: "Pulse Speed Multipliers",
        schema: PulseSpeedMultipliersSchema,
        defaults: pulseSpeedMultipliers,
      },
    ],
  },
  {
    id: "scene",
    label: "Scene",
    sections: [
      {
        id: "end",
        label: "End Scene",
        schema: EndSceneConfigSchema,
        defaults: endSceneConfig,
      },
      {
        id: "gameOver",
        label: "Game Over Scene",
        schema: GameOverSceneConfigSchema,
        defaults: gameOverSceneConfig,
      },
      {
        id: "game",
        label: "Game Scene",
        schema: GameSceneConfigSchema,
        defaults: gameSceneConfig,
      },
      {
        id: "lightning",
        label: "Lightning Scene",
        schema: LightningConfigSchema,
        defaults: lightningConfig,
      },
      {
        id: "menu",
        label: "Menu Scene",
        schema: MenuSceneConfigSchema,
        defaults: menuSceneConfig,
      },
      {
        id: "organismInfo",
        label: "Organism Info Scene",
        schema: OrganismInfoSceneConfigSchema,
        defaults: organismInfoSceneConfig,
      },
      {
        id: "popup",
        label: "Popup Scene",
        schema: PopupSceneConfigSchema,
        defaults: popupSceneConfig,
      },
      {
        id: "tutorial",
        label: "Tutorial Scene",
        schema: TutorialSceneConfigSchema,
        defaults: tutorialSceneConfig,
      },
    ],
  },
  {
    id: "score",
    label: "Score",
    sections: [
      {
        id: "score",
        label: "Score Settings",
        schema: ScoreConfigSchema,
        defaults: scoreConfig,
      },
    ],
  },
  {
    id: "spawnOrder",
    label: "Spawn Order",
    sections: [
      {
        id: "spawnOrder",
        label: "Organism Spawn Order",
        schema: SpawnOrderSchema,
        defaults: spawnOrder,
      },
    ],
  },
  {
    id: "ui",
    label: "UI",
    sections: [
      {
        id: "arrowButton",
        label: "Arrow Button",
        schema: ArrowButtonUIConfigSchema,
        defaults: arrowButtonUIConfig,
      },
      {
        id: "arrows",
        label: "Arrows",
        schema: ArrowUIConfigSchema,
        defaults: arrowUIConfig,
      },
      {
        id: "buttonLayout",
        label: "Button Layout",
        schema: ButtonLayoutUIConfigSchema,
        defaults: buttonUIConfig,
      },
      {
        id: "closeButton",
        label: "Close Button",
        schema: CloseButtonUIConfigSchema,
        defaults: closeButtonUIConfig,
      },
      {
        id: "cursorButton",
        label: "Cursor Button",
        schema: CursorButtonUIConfigSchema,
        defaults: cursorButtonUIConfig,
      },
      {
        id: "hintButton",
        label: "Hint Button",
        schema: HintButtonUIConfigSchema,
        defaults: hintButtonUIConfig,
      },
      {
        id: "infoButton",
        label: "Info Button",
        schema: InfoButtonUIConfigSchema,
        defaults: infoButtonUIConfig,
      },
      {
        id: "menuButton",
        label: "Menu Button",
        schema: MenuButtonUIConfigSchema,
        defaults: menuButtonUIConfig,
      },
      {
        id: "permanentArrow",
        label: "Permanent Arrow",
        schema: PermanentArrowUIConfigSchema,
        defaults: permanentArrowUIConfig,
      },
    ],
  },
] as const;