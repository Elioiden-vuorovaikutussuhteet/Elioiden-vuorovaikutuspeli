import Phaser from "phaser";
import {
  squirrelConfig,
  type SquirrelConfig,
} from "../config/squirrelConfig";

export interface SquirrelSceneData {
  squirrelEffects?: () => void;
  targetX?: number;
  targetY?: number;
  targetRadius?: number;
}

export class SquirrelScene extends Phaser.Scene {
  private config: SquirrelConfig;
  private squirrelEffects?: () => void;
  private targetX?: number;
  private targetY?: number;
  private targetRadius?: number;
  private hopTween?: Phaser.Tweens.Tween;

  constructor(config?: Partial<SquirrelConfig>) {
    const resolvedConfig = { ...squirrelConfig, ...config };
    super({ key: resolvedConfig.key });
    this.config = resolvedConfig;
  }

  init(data?: SquirrelSceneData): void {
    this.squirrelEffects = data?.squirrelEffects;
    this.targetX = data?.targetX;
    this.targetY = data?.targetY;
    this.targetRadius = data?.targetRadius;
    this.hopTween = undefined;
  }

  preload(): void {
    this.load.image(
      this.config.textureKey,
      `assets/${this.config.textureFile}`,
    );
    if (!this.textures?.exists("broken_amf_sprite")) {
      this.load.image("broken_amf_sprite", "assets/brokenamf.png");
    }
  }

  create(): void {
    this.playSquirrelSequence();
  }

  private playSquirrelSequence(): void {
    const width = this.scale.width;
    const height = this.scale.height;

    const amfX = this.targetX ?? width * 0.5;
    const amfY = this.targetY ?? height * 0.5;
    const eatStopX = Math.max(
      this.config.squirrelWidth * 0.5,
      amfX - (this.targetRadius ?? this.config.approachOffsetX),
    );
    const eatStopY = amfY;

    const startX = -this.config.squirrelWidth / 2;
    const startY = Phaser.Math.Clamp(height * 0.72, 80, height - 80);

    const sprite = this.add
      .sprite(0, 0, this.config.textureKey)
      .setOrigin(0.5)
      .setDisplaySize(this.config.squirrelWidth, this.config.squirrelHeight);

    const container = this.add
      .container(startX, startY, [sprite])
      .setDepth(this.config.squirrelDepth)
      .setScrollFactor(0);

    this.startHopTween(sprite);

    const waypoints: Array<{ x: number; y: number; duration: number }> = [
      {
        x: width * 0.28,
        y: height * 0.28,
        duration: this.config.scurrySegmentDuration,
      },
      {
        x: width * 0.76,
        y: height * 0.24,
        duration: this.config.scurrySegmentDuration,
      },
      {
        x: width * 0.72,
        y: height * 0.74,
        duration: this.config.scurrySegmentDuration,
      },
      {
        x: eatStopX,
        y: eatStopY,
        duration: this.config.approachDuration,
      },
    ];

    const scurryTweens = waypoints.map((point) => ({
      x: point.x,
      y: point.y,
      duration: point.duration,
      ease: this.config.scurryEase,
      onStart: () => {
        sprite.setFlipX(point.x < container.x);
      },
    }));

    this.tweens.chain({
      targets: container,
      tweens: scurryTweens,
      onComplete: () => {
        this.stopHopTween(sprite);
        sprite.setFlipX(amfX < container.x);

        this.squirrelEffects?.();
        this.squirrelEffects = undefined;

        this.time.delayedCall(this.config.postEatPauseDuration, () => {
          this.playFleeSequence(container, sprite);
        });
      },
    });
  }

  private startHopTween(sprite: Phaser.GameObjects.Sprite): void {
    this.stopHopTween(sprite);
    this.hopTween = this.tweens.add({
      targets: sprite,
      y: -this.config.scurryHopAmplitude,
      angle: {
        from: -this.config.scurryTiltAngle,
        to: this.config.scurryTiltAngle,
      },
      duration: this.config.scurryHopDuration,
      ease: "Sine.easeInOut",
      yoyo: true,
      repeat: -1,
    });
  }

  private stopHopTween(sprite: Phaser.GameObjects.Sprite): void {
    if (this.hopTween) {
      this.hopTween.stop();
      this.hopTween = undefined;
    }
    sprite.setPosition(0, 0);
    sprite.setAngle(0);
  }

  private playFleeSequence(
    container: Phaser.GameObjects.Container,
    sprite: Phaser.GameObjects.Sprite,
  ): void {
    const width = this.scale.width;
    const exitRight = container.x >= width * 0.5;
    const exitX = exitRight
      ? width + this.config.squirrelWidth
      : -this.config.squirrelWidth;
    const exitY = Phaser.Math.Clamp(
      container.y + Phaser.Math.Between(-80, 80),
      80,
      this.scale.height - 80,
    );

    sprite.setFlipX(!exitRight);
    this.startHopTween(sprite);

    this.tweens.add({
      targets: container,
      x: exitX,
      y: exitY,
      duration: this.config.fleeDuration,
      ease: this.config.fleeEase,
      onComplete: () => {
        this.stopHopTween(sprite);
        container.destroy();
        this.scene.stop();
        this.scene.resume(this.config.returnSceneKey);
      },
    });
  }
}
