import Phaser from "phaser";
import { gazelleConfig, type GazelleConfig } from "../config/gazelleConfig";

export default class GazelleAnimation {
  static create(
    scene: Phaser.Scene,
    config: GazelleConfig = gazelleConfig,
  ): void {
    if (!scene.anims.exists(config.runKey)) {
      scene.anims.create({
        key: config.runKey,
        frames: scene.anims.generateFrameNumbers(config.runKey, {
          start: config.runStartFrame,
          end: config.runEndFrame,
        }),
        frameRate: config.runFrameRate,
        repeat: config.runRepeat,
      });
    }

    if (!scene.anims.exists(config.fallKey)) {
      scene.anims.create({
        key: config.fallKey,
        frames: scene.anims.generateFrameNumbers(config.fallKey, {
          start: config.fallStartFrame,
          end: config.fallEndFrame,
        }),
        frameRate: config.fallFrameRate,
        repeat: config.fallRepeat,
      });
    }
  }
}
