import "vitest-canvas-mock";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { UPLOADED_URL, CACHED_URL } = vi.hoisted(() => ({
  UPLOADED_URL: "/api/images/11111111-1111-4111-8111-111111111111",
  CACHED_URL: "/api/images/22222222-2222-4222-8222-222222222222",
}));

vi.mock("../../../src/game/data/organisms", () => ({
  organisms: [
    { id: "acacia", texture: "acacia_sprite" },
    { id: "fox", texture: UPLOADED_URL },
    { id: "fox-dup", texture: UPLOADED_URL },
    { id: "cached", texture: CACHED_URL },
  ],
}));

import { imageConfig } from "../../../src/game/config/";
import GameScene from "../../../src/game/scenes/GameScene";

const ORIGINAL_IMAGE_CONFIG = { ...imageConfig };

function createScene(existingKeys: string[] = [CACHED_URL]) {
  const existing = new Set(existingKeys);
  const listeners = new Map<string, (...args: unknown[]) => void>();

  const load = {
    setPath: vi.fn(),
    image: vi.fn(),
    on: vi.fn((event, fn) => listeners.set(event, fn)),
    once: vi.fn((event, fn) => listeners.set(event, fn)),
    off: vi.fn(),
  };

  const textures = {
    exists: vi.fn((key: string) => existing.has(key)),
    addFlatColor: vi.fn(),
  };

  const scene = new GameScene();
  Object.assign(scene, {
    config: {
      assetsPath: "assets",
      images: [{ key: "acacia_sprite", file: "acacia.png" }],
    },
    load,
    textures,
  });

  return { scene, load, textures, listeners };
}

describe("GameScene.preload", () => {
  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    Object.assign(imageConfig, ORIGINAL_IMAGE_CONFIG);
    vi.restoreAllMocks();
  });

  it("loads uploaded images once after clearing the asset path", () => {
    const { scene, load } = createScene();

    scene.preload();

    expect(load.setPath.mock.calls).toEqual([["assets"], []]);
    expect(load.image.mock.calls).toEqual([
      ["acacia_sprite", "acacia.png"],
      [UPLOADED_URL, UPLOADED_URL],
    ]);

    const [setPath, image] = [
      load.setPath.mock.invocationCallOrder,
      load.image.mock.invocationCallOrder,
    ];

    expect(setPath[0]).toBeLessThan(image[0]);
    expect(image[0]).toBeLessThan(setPath[1]);
    expect(setPath[1]).toBeLessThan(image[1]);
  });

  it("creates fallbacks on load errors and removes the handler on completion", () => {
    imageConfig.fallbackSize = 96;
    imageConfig.fallbackColor = 0xff5500;

    const { scene, load, textures, listeners } = createScene();
    scene.preload();

    const loadError = listeners.get("loaderror")!;
    const complete = listeners.get("complete")!;

    loadError({ key: UPLOADED_URL });
    expect(textures.addFlatColor).toHaveBeenCalledWith(
      UPLOADED_URL,
      96,
      96,
      0xff5500,
      1,
    );

    loadError({ key: "acacia_sprite" });
    loadError({ key: CACHED_URL });
    expect(textures.addFlatColor).toHaveBeenCalledTimes(1);

    complete();
    expect(load.off).toHaveBeenCalledWith("loaderror", loadError);
  });
});
