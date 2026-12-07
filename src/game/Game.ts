import Phaser from "phaser";
import { forceConfig } from "./config/forceConfig";
import GameScene from "./scenes/GameScene";
import MenuScene from "./scenes/MenuScene";
import TutorialScene from "./scenes/TutorialScene";
import OptionsScene from "./scenes/OptionsScene";
import SettingsScene from "./scenes/SettingsScene";
import PopupScene from "./scenes/PopupScene";
import GameOverScene from "./scenes/GameOverScene";
import EndScene from "./scenes/EndScene";
import { LightningScene } from "./scenes/LightningScene";
import { SquirrelScene } from "./scenes/SquirrelScene";
import OrganismInfoScene from "./scenes/OrganismInfoScene";
import { gameconfig } from "./config/gameConfig";
import GazelleScene from "./scenes/GazelleScene";

export function createGame(parent: HTMLElement) {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: gameconfig.backgroundColor,
    scene: [GameScene, MenuScene, TutorialScene, PopupScene, GameOverScene, EndScene, OptionsScene, SettingsScene, LightningScene, SquirrelScene, OrganismInfoScene, GazelleScene],
    scale: {
      mode: Phaser.Scale.EXPAND,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: forceConfig.worldWidth,
      height: forceConfig.worldHeight,
    },
    physics: {
      default: "arcade",
      arcade: {
        debug: false,
      },
    },
  });
}