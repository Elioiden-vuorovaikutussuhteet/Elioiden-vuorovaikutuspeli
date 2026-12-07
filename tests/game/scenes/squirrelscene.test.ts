import "vitest-canvas-mock";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SquirrelScene } from "../../../src/game/scenes/SquirrelScene";
import { squirrelConfig } from "../../../src/game/config/squirrelConfig";

type ChainConfig = {
  targets: unknown;
  tweens: Array<{
    onStart?: () => void;
  }>;
  onComplete?: () => void;
};

type TweenConfig = {
  targets: unknown;
  onComplete?: () => void;
};

describe("SquirrelScene", () => {
  let scene: SquirrelScene;
  let chainCalls: ChainConfig[];
  let tweenCalls: TweenConfig[];
  let delayedCalls: Array<{ delay: number; cb: () => void }>;
  let mockSprite: {
    x: number;
    y: number;
    scaleX: number;
    scaleY: number;
    setOrigin: ReturnType<typeof vi.fn>;
    setDisplaySize: ReturnType<typeof vi.fn>;
    setFlipX: ReturnType<typeof vi.fn>;
    setPosition: ReturnType<typeof vi.fn>;
    setScale: ReturnType<typeof vi.fn>;
    setAngle: ReturnType<typeof vi.fn>;
  };
  let mockContainer: {
    x: number;
    y: number;
    setDepth: ReturnType<typeof vi.fn>;
    setScrollFactor: ReturnType<typeof vi.fn>;
    destroy: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    chainCalls = [];
    tweenCalls = [];
    delayedCalls = [];

    scene = new SquirrelScene();

    scene.scale = {
      width: 1000,
      height: 700,
    } as Phaser.Scale.ScaleManager;

    scene.load = {
      image: vi.fn(),
    } as unknown as Phaser.Loader.LoaderPlugin;

    mockSprite = {
      x: 0,
      y: 0,
      scaleX: 0.5,
      scaleY: 0.5,
      setOrigin: vi.fn().mockReturnThis(),
      setDisplaySize: vi.fn().mockReturnThis(),
      setFlipX: vi.fn().mockReturnThis(),
      setPosition: vi.fn().mockReturnThis(),
      setScale: vi.fn().mockReturnThis(),
      setAngle: vi.fn().mockReturnThis(),
    };

    mockContainer = {
      x: -60,
      y: 500,
      setDepth: vi.fn().mockReturnThis(),
      setScrollFactor: vi.fn().mockReturnThis(),
      destroy: vi.fn(),
    };

    scene.add = {
      sprite: vi.fn().mockReturnValue(mockSprite),
      container: vi.fn().mockReturnValue(mockContainer),
    } as unknown as Phaser.GameObjects.GameObjectFactory;

    scene.tweens = {
      add: vi.fn((config: TweenConfig) => {
        tweenCalls.push(config);
        return { stop: vi.fn() };
      }),
      chain: vi.fn((config: ChainConfig) => {
        chainCalls.push(config);
        return {};
      }),
    } as unknown as Phaser.Tweens.TweenManager;

    scene.time = {
      delayedCall: vi.fn((delay: number, cb: () => void) => {
        delayedCalls.push({ delay, cb });
        return {};
      }),
    } as unknown as Phaser.Time.Clock;

    scene.scene = {
      stop: vi.fn(),
      resume: vi.fn(),
    } as unknown as Phaser.Scenes.ScenePlugin;
  });

  it("preloads the configured squirrel texture and broken_amf_sprite", () => {
    scene.preload();
    expect(scene.load.image).toHaveBeenCalledWith(
      squirrelConfig.textureKey,
      `assets/${squirrelConfig.textureFile}`,
    );
    expect(scene.load.image).toHaveBeenCalledWith(
      "broken_amf_sprite",
      "assets/brokenamf.png",
    );
  });

  it("scurries to AMF, triggers effect callback immediately, flees, and resumes GameScene", () => {
    const onEffect = vi.fn();
    scene.init({
      squirrelEffects: onEffect,
      targetX: 400,
      targetY: 320,
      targetRadius: 50,
    });

    scene.create();

    // Scurry chain should be queued
    expect(chainCalls).toHaveLength(1);
    const scurryChain = chainCalls[0];
    expect(scurryChain.tweens).toHaveLength(4);

    // Reaching AMF triggers the effect callback right away and schedules flee
    scurryChain.onComplete?.();
    expect(onEffect).toHaveBeenCalledOnce();
    expect(delayedCalls).toHaveLength(1);

    // Trigger post-eat pause -> flee tween runs
    const tweenCountBeforeFlee = tweenCalls.length;
    delayedCalls[0].cb();
    const fleeTween = tweenCalls.find(
      (t, idx) => idx >= tweenCountBeforeFlee && t.targets === mockContainer,
    );
    expect(fleeTween).toBeDefined();

    // Complete flee -> cleans up, stops SquirrelScene, resumes GameScene
    fleeTween?.onComplete?.();
    expect(mockContainer.destroy).toHaveBeenCalledOnce();
    expect(scene.scene.stop).toHaveBeenCalledOnce();
    expect(scene.scene.resume).toHaveBeenCalledWith(
      squirrelConfig.returnSceneKey,
    );
  });
});
