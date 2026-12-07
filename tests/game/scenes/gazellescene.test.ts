import "vitest-canvas-mock";
import Phaser from "phaser";
import { beforeEach, describe, expect, it, vi } from "vitest";
import GazelleScene from "../../../src/game/scenes/GazelleScene";
import { gazelleConfig } from "../../../src/game/config/gazelleConfig";

type TweenConfig = {
  targets: unknown;
  x?: number;
  alpha?: number;
  duration?: number;
  ease?: string;
  onComplete?: () => void;
};

describe("GazelleScene", () => {
  let scene: GazelleScene;
  let tweenCalls: TweenConfig[];
  let animationCompleteCallback: (() => void) | undefined;
  let mockSprite: {
    setOrigin: ReturnType<typeof vi.fn>;
    setDisplaySize: ReturnType<typeof vi.fn>;
    setDepth: ReturnType<typeof vi.fn>;
    setScrollFactor: ReturnType<typeof vi.fn>;
    play: ReturnType<typeof vi.fn>;
    once: ReturnType<typeof vi.fn>;
    destroy: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    tweenCalls = [];
    animationCompleteCallback = undefined;
    scene = new GazelleScene();

    scene.scale = {
      width: 1000,
      height: 700,
    } as Phaser.Scale.ScaleManager;

    scene.load = {
      spritesheet: vi.fn(),
    } as unknown as Phaser.Loader.LoaderPlugin;

    scene.anims = {
      exists: vi.fn().mockReturnValue(false),
      create: vi.fn(),
      generateFrameNumbers: vi.fn().mockReturnValue([]),
    } as unknown as Phaser.Animations.AnimationManager;

    mockSprite = {
      setOrigin: vi.fn().mockReturnThis(),
      setDisplaySize: vi.fn().mockReturnThis(),
      setDepth: vi.fn().mockReturnThis(),
      setScrollFactor: vi.fn().mockReturnThis(),
      play: vi.fn().mockReturnThis(),
      once: vi.fn((_event: string, callback: () => void) => {
        animationCompleteCallback = callback;
        return mockSprite;
      }),
      destroy: vi.fn(),
    };

    scene.add = {
      sprite: vi.fn().mockReturnValue(mockSprite),
    } as unknown as Phaser.GameObjects.GameObjectFactory;

    scene.tweens = {
      add: vi.fn((config: TweenConfig) => {
        tweenCalls.push(config);
        return {};
      }),
    } as unknown as Phaser.Tweens.TweenManager;

    scene.scene = {
      stop: vi.fn(),
      resume: vi.fn(),
    } as unknown as Phaser.Scenes.ScenePlugin;
  });

  it("preloads the configured run and fall spritesheets", () => {
    scene.preload();

    expect(scene.load.spritesheet).toHaveBeenNthCalledWith(
      1,
      gazelleConfig.runKey,
      `assets/${gazelleConfig.runFile}`,
      {
        frameWidth: gazelleConfig.frameWidth,
        frameHeight: gazelleConfig.frameHeight,
      },
    );
    expect(scene.load.spritesheet).toHaveBeenNthCalledWith(
      2,
      gazelleConfig.fallKey,
      `assets/${gazelleConfig.fallFile}`,
      {
        frameWidth: gazelleConfig.frameWidth,
        frameHeight: gazelleConfig.frameHeight,
      },
    );
  });

  it("runs, applies the effect, falls, fades out, and resumes the return scene", () => {
    const onEffect = vi.fn();
    scene.init({
      gazelleEffects: onEffect,
      targetX: 400,
      targetY: 320,
      returnSceneKey: "TestScene",
    });

    scene.create();

    expect(scene.anims.generateFrameNumbers).toHaveBeenCalledWith(
      gazelleConfig.runKey,
      {
        start: gazelleConfig.runStartFrame,
        end: gazelleConfig.runEndFrame,
      },
    );
    expect(scene.anims.generateFrameNumbers).toHaveBeenCalledWith(
      gazelleConfig.fallKey,
      {
        start: gazelleConfig.fallStartFrame,
        end: gazelleConfig.fallEndFrame,
      },
    );
    expect(mockSprite.play).toHaveBeenCalledWith(gazelleConfig.runKey);
    expect(tweenCalls).toHaveLength(1);
    expect(tweenCalls[0]).toMatchObject({
      targets: mockSprite,
      x: 400,
      ease: gazelleConfig.runEase,
    });
    expect(onEffect).not.toHaveBeenCalled();

    tweenCalls[0].onComplete?.();

    expect(onEffect).toHaveBeenCalledOnce();
    expect(mockSprite.play).toHaveBeenLastCalledWith(gazelleConfig.fallKey);
    expect(mockSprite.once).toHaveBeenCalledWith(
      Phaser.Animations.Events.ANIMATION_COMPLETE,
      expect.any(Function),
    );

    animationCompleteCallback?.();

    expect(tweenCalls).toHaveLength(2);
    expect(tweenCalls[1]).toMatchObject({
      targets: mockSprite,
      alpha: 0,
      duration: gazelleConfig.fadeDuration,
      ease: gazelleConfig.fadeEase,
    });

    tweenCalls[1].onComplete?.();

    expect(mockSprite.destroy).toHaveBeenCalledOnce();
    expect(scene.scene.stop).toHaveBeenCalledOnce();
    expect(scene.scene.resume).toHaveBeenCalledWith("TestScene");
  });
});