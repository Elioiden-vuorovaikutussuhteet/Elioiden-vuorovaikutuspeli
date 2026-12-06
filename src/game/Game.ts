import Phaser from "phaser";
import { DEFAULT_FORCE_CONFIG } from "./config/forceConfig";
import GameScene from "./scenes/GameScene";
import MenuScene from "./scenes/MenuScene";
import TutorialScene from "./scenes/TutorialScene";
import OptionsScene from "./scenes/OptionsScene";
import SettingsScene from "./scenes/SettingsScene";
import PopupScene from "./scenes/PopupScene";
import GameOverScene from "./scenes/GameOverScene";
import EndScene from "./scenes/EndScene";
import { LightningScene } from "./scenes/LightningScene";
import OrganismInfoScene from "./scenes/OrganismInfoScene";

export function createGame(parent: HTMLElement) {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: "#f9f980",
    scene: [
      GameScene,
      MenuScene,
      TutorialScene,
      PopupScene,
      GameOverScene,
      EndScene,
      OptionsScene,
      SettingsScene,
      LightningScene,
      OrganismInfoScene,
    ],
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: DEFAULT_FORCE_CONFIG.worldWidth,
      height: DEFAULT_FORCE_CONFIG.worldHeight,
    },
    physics: {
      default: "arcade",
      arcade: {
        debug: false,
      },
    },
  });
}