// tests/game/utils/overlayResize.test.ts
import type Phaser from "phaser";
import { describe, expect, it, vi } from "vitest";
import { bindOverlayResize } from "../../../src/game/utils/overlayResize";

type Listener = (...args: any[]) => void;

const createMockScene = (width = 1000, height = 800) => {
  const scaleListeners = new Map<string, Set<Listener>>();
  const onceListeners = new Map<string, Set<Listener>>();

  const cam = {
    width,
    height,
    centerX: width / 2,
    centerY: height / 2,
    setZoom: vi.fn(),
    centerOn: vi.fn(),
  };

  const scale = {
    width,
    height,
    on: vi.fn((event: string, fn: Listener) => {
      scaleListeners.set(
        event,
        (scaleListeners.get(event) ?? new Set()).add(fn),
      );
    }),
    off: vi.fn((event: string, fn: Listener) => {
      scaleListeners.get(event)?.delete(fn);
    }),
  };

  const events = {
    once: vi.fn((event: string, fn: Listener) => {
      onceListeners.set(event, (onceListeners.get(event) ?? new Set()).add(fn));
    }),
  };

  const scene = {
    cameras: { main: cam },
    scale,
    events,
  } as unknown as Phaser.Scene;

  const resize = (nextW: number, nextH: number) => {
    scale.width = nextW;
    scale.height = nextH;
    scaleListeners
      .get("resize")
      ?.forEach((fn) => fn({ width: nextW, height: nextH }));
  };

  const shutdown = () => {
    onceListeners.get("shutdown")?.forEach((fn) => fn());
    onceListeners.delete("shutdown");
  };

  return { scene, cam, scale, resize, shutdown };
};

describe("bindOverlayResize", () => {
  it("centers on initial origin and caps zoom at 1 on large viewports", () => {
    const { scene, cam } = createMockScene(1280, 720);

    bindOverlayResize(scene, 600, 400);

    expect(cam.setZoom).toHaveBeenCalledWith(1);
    expect(cam.centerOn).toHaveBeenCalledWith(640, 360);
  });

  it("zooms to fit on resize, preserves original center, and enforces min zoom", () => {
    const { scene, cam, resize } = createMockScene(1000, 800);

    bindOverlayResize(scene, 600, 400);

    resize(390, 844);
    expect(cam.setZoom.mock.lastCall?.[0]).toBeCloseTo((390 - 32) / 600);
    expect(cam.centerOn).toHaveBeenLastCalledWith(500, 400);

    resize(100, 100);
    expect(cam.setZoom).toHaveBeenLastCalledWith(0.25);

    cam.setZoom.mockClear();
    cam.centerOn.mockClear();
    resize(0, 500);
    expect(cam.setZoom).not.toHaveBeenCalled();
    expect(cam.centerOn).not.toHaveBeenCalled();
  });

  it("removes the resize listener on scene shutdown", () => {
    const { scene, cam, scale, resize, shutdown } = createMockScene(1000, 800);

    bindOverlayResize(scene, 600, 400);
    const registeredHandler = scale.on.mock.calls[0][1];

    shutdown();
    expect(scale.off).toHaveBeenCalledWith("resize", registeredHandler);

    cam.setZoom.mockClear();
    cam.centerOn.mockClear();
    resize(390, 844);

    expect(cam.setZoom).not.toHaveBeenCalled();
    expect(cam.centerOn).not.toHaveBeenCalled();
  });
});
