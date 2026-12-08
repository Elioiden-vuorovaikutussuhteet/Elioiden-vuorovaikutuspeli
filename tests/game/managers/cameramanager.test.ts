import "vitest-canvas-mock";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import CameraManager from "../../../src/game/managers/CameraManager";
import { cameraConfig, forceConfig } from "../../../src/game/config";

describe("CameraManager", () => {
  let manager: CameraManager;
  let scene: Phaser.Scene;
  let camera: {
    width: number;
    height: number;
    scrollX: number;
    scrollY: number;
    zoom: number;
    setBounds: ReturnType<typeof vi.fn>;
    setZoom: ReturnType<typeof vi.fn>;
    centerOn: ReturnType<typeof vi.fn>;
  };
  let uiCamera: {
    setScroll: ReturnType<typeof vi.fn>;
    setZoom: ReturnType<typeof vi.fn>;
    setSize: ReturnType<typeof vi.fn>;
    ignore: ReturnType<typeof vi.fn>;
  };
  let cursors: {
    left: { isDown: boolean };
    right: { isDown: boolean };
    up: { isDown: boolean };
    down: { isDown: boolean };
  };
  let mockMouse: { disableContextMenu: ReturnType<typeof vi.fn> };
  let handlers: Record<string, (...args: any[]) => void>;
  let scaleHandlers: Record<string, (...args: any[]) => void>;
  let sceneHandlers: Record<string, (...args: any[]) => void>;

  const fitZoomFor = (w: number, h: number) =>
    Math.min(w / forceConfig.worldWidth, h / forceConfig.worldHeight);

  const createPointer = (options: {
    id?: number;
    x: number;
    y: number;
    wasTouch?: boolean;
    rightDown?: boolean;
    rightReleased?: boolean;
  }) => ({
    id: options.id ?? 0,
    x: options.x,
    y: options.y,
    wasTouch: options.wasTouch ?? false,
    rightButtonDown: () => options.rightDown ?? false,
    rightButtonReleased: () => options.rightReleased ?? false,
  });

  const initManager = (width = 1920, height = 1080) => {
    handlers = {};
    scaleHandlers = {};
    sceneHandlers = {};

    camera = {
      width,
      height,
      scrollX: 0,
      scrollY: 0,
      zoom: 1,
      setBounds: vi.fn(),
      setZoom: vi.fn((z: number) => {
        camera.zoom = z;
        return camera;
      }),
      centerOn: vi.fn((x: number, y: number) => {
        camera.scrollX = x - camera.width / 2;
        camera.scrollY = y - camera.height / 2;
        return camera;
      }),
    };

    uiCamera = {
      setScroll: vi.fn(),
      setZoom: vi.fn(),
      setSize: vi.fn(),
      ignore: vi.fn(),
    };

    cursors = {
      left: { isDown: false },
      right: { isDown: false },
      up: { isDown: false },
      down: { isDown: false },
    };

    mockMouse = {
      disableContextMenu: vi.fn(),
    };

    scene = {
      cameras: {
        main: camera,
        add: vi.fn().mockReturnValue(uiCamera),
      },
      scale: {
        on: vi.fn((event: string, cb: (...args: any[]) => void) => {
          scaleHandlers[event] = cb;
        }),
        off: vi.fn((event: string, cb?: (...args: any[]) => void) => {
          if (!cb || scaleHandlers[event] === cb) delete scaleHandlers[event];
        }),
      },
      events: {
        once: vi.fn((event: string, cb: (...args: any[]) => void) => {
          sceneHandlers[event] = cb;
        }),
        off: vi.fn((event: string, cb?: (...args: any[]) => void) => {
          if (!cb || sceneHandlers[event] === cb) delete sceneHandlers[event];
        }),
      },
      input: {
        keyboard: {
          createCursorKeys: vi.fn().mockReturnValue(cursors),
        },
        mouse: mockMouse,
        pointer2: undefined,
        addPointer: vi.fn(),
        on: vi.fn((event: string, cb: (...args: any[]) => void) => {
          handlers[event] = cb;
        }),
      },
    } as unknown as Phaser.Scene;

    manager = new CameraManager(scene);
  };

  const triggerResize = (width: number, height: number) => {
    if (width > 0 && height > 0) {
      camera.width = width;
      camera.height = height;
    }
    scaleHandlers["resize"]?.({ width, height });
  };

  beforeEach(() => {
    vi.clearAllMocks();
    initManager();
  });

  describe("Initialization", () => {
    it("sets fitZoom, origin-centered bounds, and uiCamera", () => {
      const fit = fitZoomFor(1920, 1080);
      const boundW = Math.max(
        1920 / fit,
        forceConfig.worldWidth,
        cameraConfig.MIN_WORLD_WIDTH,
      );
      const boundH = Math.max(
        1080 / fit,
        forceConfig.worldHeight,
        cameraConfig.MIN_WORLD_HEIGHT,
      );

      expect(camera.setZoom).toHaveBeenCalledWith(fit);
      expect(camera.setBounds).toHaveBeenCalledWith(
        960 - boundW * 1.5,
        540 - boundH * 1.5,
        boundW * 3,
        boundH * 3,
      );
      expect(camera.centerOn).toHaveBeenCalledWith(960, 540);
      expect(camera.scrollX).toBe(0);
      expect(camera.scrollY).toBe(0);
      expect(manager.getUICamera()).toBe(uiCamera);
    });

    it("registers wheel, resize, and multi-touch listeners and disables context menu", () => {
      expect(scene.input.on).toHaveBeenCalledWith(
        "wheel",
        expect.any(Function),
      );
      expect(scene.scale.on).toHaveBeenCalledWith(
        "resize",
        expect.any(Function),
      );
      expect(scene.input.addPointer).toHaveBeenCalledWith(1);
      expect(mockMouse.disableContextMenu).toHaveBeenCalledOnce();
    });
  });

  describe("Resize (Phaser.Scale.RESIZE)", () => {
    it("updates fitZoom, uiCamera size, and re-centers on origin at fitZoom", () => {
      initManager(390, 844);
      camera.centerOn.mockClear();

      triggerResize(0, 0);
      expect(uiCamera.setSize).not.toHaveBeenCalled();

      triggerResize(844, 390);
      expect(camera.zoom).toBeCloseTo(fitZoomFor(844, 390));
      expect(camera.scrollX).toBeCloseTo(195 - 844 / 2);
      expect(camera.scrollY).toBeCloseTo(422 - 390 / 2);
    });

    it("scales zoom and preserves focal point instead of re-centering when zoomed in", () => {
      handlers["wheel"]({ x: 960, y: 540 }, [], 0, -100);
      const zoomBefore = camera.zoom;
      const scrollXBefore = camera.scrollX;
      const scrollYBefore = camera.scrollY;
      camera.centerOn.mockClear();

      triggerResize(960, 540);

      expect(camera.zoom).toBeCloseTo(zoomBefore * 0.5);
      expect(camera.centerOn).not.toHaveBeenCalled();
      expect(camera.scrollX).toBeCloseTo(scrollXBefore + (1920 - 960) / 2);
      expect(camera.scrollY).toBeCloseTo(scrollYBefore + (1080 - 540) / 2);
    });

    it("cleans up the resize listener on scene shutdown", () => {
      sceneHandlers["shutdown"]();
      triggerResize(1280, 720);

      expect(scene.scale.off).toHaveBeenCalledWith(
        "resize",
        expect.any(Function),
      );
      expect(uiCamera.setSize).not.toHaveBeenCalled();
    });
  });

  describe("Wheel Zoom", () => {
    it("zooms camera on wheel event and scrolls toward the cursor", () => {
      camera.width = 800;
      camera.height = 600;
      camera.zoom = 1.0;
      camera.scrollX = 0;
      camera.scrollY = 0;

      // 1. Zoom in with cursor at (600, 450)
      handlers["wheel"]({ x: 600, y: 450 }, [], 0, -100);

      const expectedZoomIn = 1.0 * cameraConfig.zoomInFactor;
      const zoomInDelta = 1 / 1.0 - 1 / expectedZoomIn;

      expect(camera.zoom).toBeCloseTo(expectedZoomIn);
      expect(camera.scrollX).toBeCloseTo(200 * zoomInDelta);
      expect(camera.scrollY).toBeCloseTo(150 * zoomInDelta);

      // 2. Zoom out with cursor at center (400, 300)
      const prevScrollX = camera.scrollX;
      const prevScrollY = camera.scrollY;
      const expectedZoomOut = camera.zoom * cameraConfig.zoomOutFactor;

      handlers["wheel"]({ x: 400, y: 300 }, [], 0, 100);

      expect(camera.zoom).toBeCloseTo(expectedZoomOut);
      expect(camera.scrollX).toBeCloseTo(prevScrollX);
      expect(camera.scrollY).toBeCloseTo(prevScrollY);
    });

    it("allows zooming out down to portrait fitZoom and clamps at maxZoom", () => {
      initManager(390, 844);
      const expectedMin = Math.min(cameraConfig.minZoom, fitZoomFor(390, 844));

      for (let i = 0; i < 20; i++)
        handlers["wheel"]({ x: 195, y: 422 }, [], 0, 100);
      expect(camera.zoom).toBeCloseTo(expectedMin);

      for (let i = 0; i < 40; i++)
        handlers["wheel"]({ x: 195, y: 422 }, [], 0, -100);
      expect(camera.zoom).toBeCloseTo(cameraConfig.maxZoom);
    });
  });

  describe("Cursor Movement (update)", () => {
    beforeEach(() => {
      camera.scrollX = 100;
      camera.scrollY = 100;
    });

    it("does not scroll camera when no keys are pressed", () => {
      manager.update();
      expect(camera.scrollX).toBe(100);
      expect(camera.scrollY).toBe(100);
    });

    it.each([
      ["left", { left: true }, 100 - cameraConfig.speed, 100],
      ["right", { right: true }, 100 + cameraConfig.speed, 100],
      ["up", { up: true }, 100, 100 - cameraConfig.speed],
      ["down", { down: true }, 100, 100 + cameraConfig.speed],
    ])(
      "moves %s by cameraConfig.speed when key is down",
      (_dir, keys, expectedX, expectedY) => {
        Object.assign(cursors, {
          left: { isDown: false },
          right: { isDown: false },
          up: { isDown: false },
          down: { isDown: false },
          ...Object.fromEntries(
            Object.entries(keys).map(([k, v]) => [k, { isDown: v }]),
          ),
        });

        manager.update();
        expect(camera.scrollX).toBe(expectedX);
        expect(camera.scrollY).toBe(expectedY);
      },
    );
  });

  describe("Camera Drag", () => {
    beforeEach(() => {
      camera.scrollX = 100;
      camera.scrollY = 100;
      camera.zoom = 1.0;
    });

    it("scrolls opposite to drag direction when dragging with right click", () => {
      handlers["pointerdown"](
        createPointer({ x: 200, y: 200, rightDown: true }),
      );
      handlers["pointermove"](createPointer({ x: 250, y: 230 }));

      expect(camera.scrollX).toBe(50);
      expect(camera.scrollY).toBe(70);
    });

    it("updates drag origin incrementally during multiple moves", () => {
      handlers["pointerdown"](
        createPointer({ x: 100, y: 100, rightDown: true }),
      );

      handlers["pointermove"](createPointer({ x: 120, y: 110 }));
      expect(camera.scrollX).toBe(80);
      expect(camera.scrollY).toBe(90);

      handlers["pointermove"](createPointer({ x: 130, y: 120 }));
      expect(camera.scrollX).toBe(70);
      expect(camera.scrollY).toBe(80);
    });

    it("scales distance according to camera zoom", () => {
      camera.zoom = 2.0;

      handlers["pointerdown"](
        createPointer({ x: 100, y: 100, rightDown: true }),
      );
      handlers["pointermove"](createPointer({ x: 200, y: 200 }));

      expect(camera.scrollX).toBe(50);
      expect(camera.scrollY).toBe(50);
    });

    it("does not pan if moving without dragging active or with non-right click", () => {
      handlers["pointermove"](createPointer({ x: 300, y: 300 }));
      handlers["pointerdown"](
        createPointer({ x: 200, y: 200, rightDown: false }),
      );
      handlers["pointermove"](createPointer({ x: 250, y: 250 }));

      expect(camera.scrollX).toBe(100);
      expect(camera.scrollY).toBe(100);
    });

    it("stops dragging only when right button is released", () => {
      handlers["pointerdown"](
        createPointer({ x: 100, y: 100, rightDown: true }),
      );
      handlers["pointermove"](createPointer({ x: 150, y: 150 }));
      expect(camera.scrollX).toBe(50);

      // Non-right release should be ignored
      handlers["pointerup"](
        createPointer({ x: 150, y: 150, rightReleased: false }),
      );
      handlers["pointermove"](createPointer({ x: 170, y: 150 }));
      expect(camera.scrollX).toBe(30);

      // Right release stops drag
      handlers["pointerup"](
        createPointer({ x: 170, y: 150, rightReleased: true }),
      );
      handlers["pointermove"](createPointer({ x: 220, y: 200 }));
      expect(camera.scrollX).toBe(30);
      expect(camera.scrollY).toBe(50);
    });

    it("pans on single-finger touch over empty space and ignores interactive objects", () => {
      const touch = createPointer({ id: 1, x: 100, y: 100, wasTouch: true });
      handlers["pointerdown"](touch, [{}]);
      handlers["pointermove"](
        createPointer({ id: 1, x: 60, y: 80, wasTouch: true }),
      );
      expect(camera.scrollX).toBe(100);
      expect(camera.scrollY).toBe(100);
      handlers["pointerup"](touch);

      handlers["pointerdown"](touch, []);
      handlers["pointermove"](
        createPointer({ id: 1, x: 60, y: 80, wasTouch: true }),
      );
      expect(camera.scrollX).toBe(140);
      expect(camera.scrollY).toBe(120);
    });

    it("zooms on two-finger pinch", () => {
      handlers["pointerdown"](
        createPointer({ id: 1, x: 100, y: 100, wasTouch: true }),
        [],
      );
      handlers["pointerdown"](
        createPointer({ id: 2, x: 200, y: 100, wasTouch: true }),
        [],
      );
      handlers["pointermove"](
        createPointer({ id: 2, x: 300, y: 100, wasTouch: true }),
      );

      expect(camera.zoom).toBeGreaterThan(1.0);
    });
  });
});
