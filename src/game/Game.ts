import Phaser from "phaser";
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
      SquirrelScene,
      OrganismInfoScene,
      GazelleScene,
    ],
    scale: {
      mode: Phaser.Scale.RESIZE,
      width: "100%",
      height: "100%",
    },
    physics: {
      default: "arcade",
      arcade: {
        debug: false,
      },
    },
  });
}
