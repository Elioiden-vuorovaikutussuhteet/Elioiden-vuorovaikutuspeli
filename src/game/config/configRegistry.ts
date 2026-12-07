import {
  ArrowUIConfigSchema,
  PermanentArrowUIConfigSchema,
  arrowUIConfig,
  permanentArrowUIConfig,
} from "./arrowConfig";
import {
  ButtonLayoutUIConfigSchema,
  ArrowButtonUIConfigSchema,
  CursorButtonUIConfigSchema,
  InfoButtonUIConfigSchema,
  MenuButtonUIConfigSchema,
  CloseButtonUIConfigSchema,
  HintButtonUIConfigSchema,
  buttonUIConfig,
  arrowButtonUIConfig,
  cursorButtonUIConfig,
  infoButtonUIConfig,
  menuButtonUIConfig,
  closeButtonUIConfig,
  hintButtonUIConfig,
} from "./buttonConfig";
import { CameraConfigSchema, cameraConfig } from "./cameraConfig";
import { ForceLayoutConfigSchema, DEFAULT_FORCE_CONFIG } from "./forceConfig";
import { GlowConfigSchema, glowConfig } from "./glowConfig";
import {
  InteractionConfigSchema,
  interactionConfig,
} from "./interactionConfig";
import { OrganismUIConfigSchema, organismUIConfig } from "./organismConfig";
import {
  GameSceneConfigSchema,
  MenuSceneConfigSchema,
  TutorialSceneConfigSchema,
  GameOverSceneConfigSchema,
  EndSceneConfigSchema,
  PopupSceneConfigSchema,
  OrganismInfoSceneConfigSchema,
  gameSceneConfig,
  menuSceneConfig,
  tutorialSceneConfig,
  gameOverSceneConfig,
  endSceneConfig,
  popupSceneConfig,
  organismInfoSceneConfig,
} from "./sceneConfig";
import { ScoreConfigSchema, scoreConfig } from "./scoreConfig";
import {
  PulseSpeedMultipliersSchema,
  pulseSpeedMultipliers,
} from "./pulseSpeedConfig";
import { SpawnOrderSchema, spawnOrder } from "./spawnOrderConfig";
import { LightningConfigSchema, lightningConfig } from "./lightningConfig";
import {
  RandomEventsConfigSchema,
  randomEventsConfig,
} from "./randomEventsConfig";
import { SquirrelConfigSchema, squirrelConfig } from "./squirrelConfig";
import { gameconfig, GameConfigSchema } from "./gameConfig";
import { GazelleConfigSchema, gazelleConfig } from "./gazelleConfig";

export const configRegistry = [
  {
    id: "game",
    label: "Game",
    sections: [
      {
        id: "gameConfig",
        label: "Game Settings",
        schema: GameConfigSchema,
        defaults: gameconfig,
      },
    ],
  },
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
    id: "randomEvents",
    label: "Random Events",
    sections: [
      {
        id: "randomEvents",
        label: "Random Events",
        schema: RandomEventsConfigSchema,
        defaults: randomEventsConfig,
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
    id: "scene",
    label: "Scene",
    sections: [
      {
        id: "game",
        label: "Game Scene",
        schema: GameSceneConfigSchema,
        defaults: gameSceneConfig,
      },
      {
        id: "menu",
        label: "Menu Scene",
        schema: MenuSceneConfigSchema,
        defaults: menuSceneConfig,
      },
      {
        id: "tutorial",
        label: "Tutorial Scene",
        schema: TutorialSceneConfigSchema,
        defaults: tutorialSceneConfig,
      },
      {
        id: "gameOver",
        label: "Game Over Scene",
        schema: GameOverSceneConfigSchema,
        defaults: gameOverSceneConfig,
      },
      {
        id: "end",
        label: "End Scene",
        schema: EndSceneConfigSchema,
        defaults: endSceneConfig,
      },
      {
        id: "popup",
        label: "Popup Scene",
        schema: PopupSceneConfigSchema,
        defaults: popupSceneConfig,
      },
      {
        id: "organismInfo",
        label: "Organism Info Scene",
        schema: OrganismInfoSceneConfigSchema,
        defaults: organismInfoSceneConfig,
      },
      {
        id: "lightning",
        label: "Lightning Scene",
        schema: LightningConfigSchema,
        defaults: lightningConfig,
      },
      {
        id: "squirrel",
        label: "Squirrel Scene",
        schema: SquirrelConfigSchema,
        defaults: squirrelConfig,
      },
      {
        id: "gazelle",
        label: "Gazelle Scene",
        schema: GazelleConfigSchema,
        defaults: gazelleConfig,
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
    id: "ui",
    label: "UI",
    sections: [
      {
        id: "arrows",
        label: "Arrows",
        schema: ArrowUIConfigSchema,
        defaults: arrowUIConfig,
      },
      {
        id: "permanentArrow",
        label: "Permanent Arrow",
        schema: PermanentArrowUIConfigSchema,
        defaults: permanentArrowUIConfig,
      },
      {
        id: "buttonLayout",
        label: "Button Layout",
        schema: ButtonLayoutUIConfigSchema,
        defaults: buttonUIConfig,
      },
      {
        id: "arrowButton",
        label: "Arrow Button",
        schema: ArrowButtonUIConfigSchema,
        defaults: arrowButtonUIConfig,
      },
      {
        id: "cursorButton",
        label: "Cursor Button",
        schema: CursorButtonUIConfigSchema,
        defaults: cursorButtonUIConfig,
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
        id: "closeButton",
        label: "Close Button",
        schema: CloseButtonUIConfigSchema,
        defaults: closeButtonUIConfig,
      },
      {
        id: "hintButton",
        label: "Hint Button",
        schema: HintButtonUIConfigSchema,
        defaults: hintButtonUIConfig,
      },
    ],
  },
] as const;
