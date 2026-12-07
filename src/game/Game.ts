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
import CarcassScene from "./scenes/CarcassScene";

export function createGame(parent: HTMLElement) {
  return new Phaser.Game({
    type: Phaser.AUTO,
    width: window.innerWidth,
    height: window.innerHeight,
    parent,
    backgroundColor: "#f9f980",
    scene: [GameScene, MenuScene, TutorialScene, PopupScene, GameOverScene, EndScene, OptionsScene, SettingsScene, LightningScene, SquirrelScene, OrganismInfoScene, CarcassScene],
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    physics: {
      default: "arcade",
      arcade: {
        debug: false,
      },
    },
  });
}
