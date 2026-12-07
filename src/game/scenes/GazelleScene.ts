import Phaser from "phaser";
import GazelleAnimation from "../animations/gazelleAnimations";
import {
  gazelleConfig,
  type GazelleConfig,
} from "../config/gazelleConfig";

export interface GazelleSceneData {
  gazelleEffects?: () => void;
  targetX?: number;
  targetY?: number;
  returnSceneKey?: string;
}


export default class GazelleScene extends Phaser.Scene {
  private config: GazelleConfig;
  private gazelleEffects?: () => void;
  private targetX?: number;
  private targetY?: number;
  private returnSceneKey: string;

  constructor(config?: Partial<GazelleConfig>) {
    const resolvedConfig = { ...gazelleConfig, ...config };
    super({ key: resolvedConfig.key });
    this.config = resolvedConfig;
    this.returnSceneKey = resolvedConfig.returnSceneKey;
  }

  init(data?: GazelleSceneData): void {
    this.gazelleEffects = data?.gazelleEffects;
    this.targetX = data?.targetX;
    this.targetY = data?.targetY;
    this.returnSceneKey = data?.returnSceneKey ?? this.config.returnSceneKey;
  }

  preload(): void {
    this.load.spritesheet(
      this.config.runKey,
      `assets/${this.config.runFile}`,
      {
        frameWidth: this.config.frameWidth,
        frameHeight: this.config.frameHeight,
      },
    );
    this.load.spritesheet(
      this.config.fallKey,
      `assets/${this.config.fallFile}`,
      {
        frameWidth: this.config.frameWidth,
        frameHeight: this.config.frameHeight,
      },
    );
  }

  create(): void {
    GazelleAnimation.create(this, this.config);
    this.playGazelleSequence();
  }

  private playGazelleSequence(): void {
    const gazelleWidth = this.config.gazelleWidth;
    const gazelleHeight =
      (gazelleWidth * this.config.frameHeight) / this.config.frameWidth;
    const targetX = this.targetX ?? this.scale.width * 0.5;
    const targetY = this.targetY ?? this.scale.height * 0.5;
    const stopX = Math.max(gazelleWidth * 0.5, targetX);
    const gazelle = this.add
      .sprite(-gazelleWidth * 0.5, targetY, this.config.runKey)
      .setOrigin(0.5)
      .setDisplaySize(gazelleWidth, gazelleHeight)
      .setDepth(this.config.gazelleDepth)
      .setScrollFactor(0);

    gazelle.play(this.config.runKey);
    this.tweens.add({
      targets: gazelle,
      x: stopX,
      duration:
        Math.max(0, stopX + gazelleWidth * 0.5) / this.config.runSpeed,
      ease: this.config.runEase,
      onComplete: () => {
        this.gazelleEffects?.();
        this.gazelleEffects = undefined;

        gazelle.play(this.config.fallKey);
        gazelle.once(
          Phaser.Animations.Events.ANIMATION_COMPLETE,
          () => {
            this.tweens.add({
              targets: gazelle,
              alpha: 0,
              duration: this.config.fadeDuration,
              ease: this.config.fadeEase,
              onComplete: () => {
                gazelle.destroy();
                this.scene.stop();
                this.scene.resume(this.returnSceneKey);
              },
            });
          },
        );
      },
    });
  }
}
