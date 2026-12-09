import "vitest-canvas-mock";
import Phaser from "phaser";
import { mockDeep } from "vitest-mock-extended";
import { beforeEach, describe, expect, it, vi } from "vitest";
import GameScene from "../../../src/game/scenes/GameScene";
import Organism from "../../../src/game/entities/organism";
import MenuButton from "../../../src/game/entities/menubutton";
import HintButton from "../../../src/game/entities/hintbutton";
import {
  gameSceneConfig,
  randomEventsConfig,
  type GameSceneConfig,
} from "../../../src/game/config";
import { spawnOrder } from "../../../src/game/config/spawnOrderConfig";
import RandomEventManager from "../../../src/game/managers/RandomEventManager";

const {
  MockOrganism,
  MockMenuButton,
  mockMenuButtonOn,
  MockHintButton,
  mockHintButtonOn,
  mockArrowButtonsOn,
  MockArrowButtons,
  MockCursorButton,
} = vi.hoisted(() => {
  const mockOrganismOn = vi.fn();
  const mockMenuButtonOn = vi.fn();
  const mockHintButtonOn = vi.fn();
  const mockArrowButtonsOn = vi.fn();
  const mockCursorButtonOn = vi.fn();

  const createMockButton = (
    on: ReturnType<typeof vi.fn>,
    x = 0,
    y = 0,
  ) => {
    const btn = {
      x,
      y,
      scaleX: 1,
      scaleY: 1,
      displayWidth: 48,
      on,
      setSelected: vi.fn(),
      setScale: vi.fn(),
      setPosition: vi.fn(),
      getBounds: vi.fn(),
    };

    btn.setScale.mockImplementation((sx: number, sy = sx) => {
      btn.scaleX = sx;
      btn.scaleY = sy;
      btn.displayWidth = 48 * sx;
      return btn;
    });

    btn.setPosition.mockImplementation((nextX: number, nextY: number) => {
      btn.x = nextX;
      btn.y = nextY;
      return btn;
    });

    btn.getBounds.mockImplementation(() => {
      const halfW = btn.displayWidth / 2;
      const halfH = (48 * btn.scaleY) / 2;
      return {
        left: btn.x - halfW,
        right: btn.x + halfW,
        top: btn.y - halfH,
        bottom: btn.y + halfH,
        width: btn.displayWidth,
        height: halfH * 2,
      };
    });

    return btn;
  };

  const MockOrganism = vi.fn(function (
    _scene: GameScene,
    id = "acacia",
    x: number,
    y: number,
  ) {
    return {
      organismData: {
        id,
        name: id,
        texture: `${id}_sprite`,
        default_scale: 1,
      },
      x,
      y,
      HP: 100,
      nameText: {},
      on: mockOrganismOn,
      changeHealth: vi.fn(),
      changeScale: vi.fn(),
      highlight: vi.fn(),
      setTexture: vi.fn(),
      destroy: vi.fn(),
    };
  });

  const MockMenuButton = vi.fn(function (_scene: unknown, x = 0, y = 0) {
    return createMockButton(mockMenuButtonOn, x, y);
  });

  const MockHintButton = vi.fn(function (_scene: unknown, x = 0, y = 0) {
    return createMockButton(mockHintButtonOn, x, y);
  });

  const MockArrowButtons = vi.fn(function (_scene: unknown, x = 0, y = 0) {
    return createMockButton(mockArrowButtonsOn, x, y);
  });

  const MockCursorButton = vi.fn(function (_scene: unknown, x = 0, y = 0) {
    return createMockButton(mockCursorButtonOn, x, y);
  });

  return {
    MockOrganism,
    mockOrganismOn,
    MockMenuButton,
    mockMenuButtonOn,
    MockHintButton,
    mockHintButtonOn,
    MockArrowButtons,
    mockArrowButtonsOn,
    MockCursorButton,
  };
});

vi.mock("../../../src/game/entities/organism", () => ({
  default: MockOrganism,
}));

vi.mock("../../../src/game/entities/menubutton", () => ({
  default: MockMenuButton,
}));

vi.mock("../../../src/game/entities/hintbutton", () => ({
  default: MockHintButton,
}));

vi.mock("../../../src/game/entities/arrowbuttons", () => ({
  default: MockArrowButtons,
}));

vi.mock("../../../src/game/entities/cursorbutton", () => ({
  default: MockCursorButton,
}));

vi.mock("../../../src/game/RelationsService", () => ({
  getRelation: vi.fn(),
}));

const mockPartial = <T,>(value: Partial<T>): T => value as T;

describe("GameScene", () => {
  let scene: GameScene;
  let scaleListeners: Map<string, Array<(...args: unknown[]) => void>>;

  const triggerResize = (width: number, height: number) => {
    (scene.scale as unknown as { width: number; height: number }).width = width;
    (scene.scale as unknown as { width: number; height: number }).height = height;
    scene.cameras.main.width = width;
    scene.cameras.main.height = height;
    for (const cb of scaleListeners.get("resize") ?? []) {
      cb({ width, height });
    }
  };

  const getMenuClosedCallback = () => {
    const call = vi
      .mocked(scene.events.once)
      .mock.calls.find(([event]) => event !== "shutdown" && event !== "destroy");
    expect(call).toBeDefined();
    return call![1] as () => void;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    scaleListeners = new Map();

    scene = new GameScene();

    scene.scale = {
      width: 800,
      height: 600,
      on: vi.fn((event: string, cb: (...args: unknown[]) => void) => {
        scaleListeners.set(event, [...(scaleListeners.get(event) ?? []), cb]);
      }),
      off: vi.fn((event: string, cb?: (...args: unknown[]) => void) => {
        if (!cb) {
          scaleListeners.delete(event);
          return;
        }
        scaleListeners.set(
          event,
          (scaleListeners.get(event) ?? []).filter((fn) => fn !== cb),
        );
      }),
    } as unknown as Phaser.Scale.ScaleManager;

    scene.cameras = mockDeep<typeof scene.cameras>({
      main: {
        width: 800,
        height: 600,
        centerX: 500,
        centerY: 500,
        scrollX: 0,
        scrollY: 0,
        zoom: 1,
        setBounds: vi.fn(),
        setZoom: vi.fn(),
        centerOn: vi.fn(),
        ignore: vi.fn(),
      },
      add: vi.fn().mockReturnValue({
        setScroll: vi.fn(),
        setZoom: vi.fn(),
        setSize: vi.fn(),
        ignore: vi.fn(),
      }),
    });

    scene.input = mockDeep<typeof scene.input>({
      keyboard: {
        createCursorKeys: vi.fn().mockReturnValue({}),
      },
    });

    scene.scene = mockPartial<typeof scene.scene>({
      launch: vi.fn(),
      pause: vi.fn(),
      bringToTop: vi.fn(),
      resume: vi.fn(),
      isActive: vi.fn().mockReturnValue(false),
      stop: vi.fn(),
    });

    scene.events = mockPartial<typeof scene.events>({
      once: vi.fn(),
      off: vi.fn(),
    });

    scene.time = mockPartial<typeof scene.time>({
      delayedCall: vi.fn(),
      addEvent: vi.fn(),
    });

    scene.game = mockPartial<typeof scene.game>({
      events: mockPartial<typeof scene.game.events>({
        on: vi.fn(),
        off: vi.fn(),
      }),
    });

    scene.add = mockDeep<typeof scene.add>({
      graphics: vi.fn().mockReturnValue({
        setDepth: vi.fn(),
        clear: vi.fn(),
        lineStyle: vi.fn(),
        fillStyle: vi.fn(),
        lineBetween: vi.fn(),
        fillTriangle: vi.fn(),
      }),

      particles: vi.fn().mockReturnValue({
        setDepth: vi.fn(),
        setPosition: vi.fn(),
        explode: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        destroy: vi.fn(),
      }),

      image: vi.fn().mockReturnValue({
        x: 0,
        y: 0,
        width: 24,
        height: 24,
        displayWidth: 24,
        displayHeight: 24,
        setOrigin: vi.fn(),
        setScale: vi.fn(),
        setPosition: vi.fn(),
        setX: vi.fn(),
        setY: vi.fn(),
      }),

      text: vi.fn().mockReturnValue({
        x: 0,
        y: 0,
        width: 40,
        height: 20,
        displayWidth: 40,
        displayHeight: 20,
        setText: vi.fn(),
        setOrigin: vi.fn(),
        setDepth: vi.fn(),
        setScale: vi.fn(),
        setPosition: vi.fn(),
        destroy: vi.fn(),
      }),
    });
  });

  it("falls back to gameSceneConfig when Phaser passes an empty settings object", () => {
    const phaserInitScene = new GameScene({} as GameSceneConfig);
    expect(
      (phaserInitScene as unknown as { config: GameSceneConfig }).config,
    ).toEqual(gameSceneConfig);
  });

  it("loads all configured game assets", () => {
    scene.load = mockPartial<typeof scene.load>({
      setPath: vi.fn(),
      image: vi.fn(),
    });

    scene.preload();

    expect(scene.load.setPath).toHaveBeenCalledWith(gameSceneConfig.assetsPath);

    for (const image of gameSceneConfig.images) {
      expect(scene.load.image).toHaveBeenCalledWith(image.key, image.file);
    }
  });

  it("launches the configured menu scene and spawns the initial organism", () => {
    scene.create();

    expect(scene.scene.launch).toHaveBeenCalledWith(
      gameSceneConfig.scenes.menu,
    );
    expect(scene.scene.bringToTop).toHaveBeenCalledWith(
      gameSceneConfig.scenes.menu,
    );

    expect(Organism).toHaveBeenCalledWith(
      scene,
      spawnOrder.spawnOrder[0],
      expect.any(Number),
      expect.any(Number),
      expect.anything(),
      expect.any(Function),
    );
  });

  it("spawns the second organism after configured delay when menu closes", () => {
    scene.create();

    getMenuClosedCallback()();

    expect(scene.scene.resume).toHaveBeenCalledOnce();
    expect(scene.time.delayedCall).toHaveBeenCalledWith(
      gameSceneConfig.secondOrganismSpawnDelayMs,
      expect.any(Function),
    );

    const delayedCallback = vi.mocked(scene.time.delayedCall).mock.calls[0][1];
    delayedCallback();

    expect(Organism).toHaveBeenLastCalledWith(
      scene,
      spawnOrder.spawnOrder[1],
      expect.any(Number),
      expect.any(Number),
      expect.anything(),
      expect.any(Function),
    );
  });

  it("launches the options scene when the menu button is clicked", () => {
    scene.create();

    expect(MenuButton).toHaveBeenCalledWith(
      scene,
      gameSceneConfig.menuButton.x,
      gameSceneConfig.menuButton.y,
    );

    const menuButtonCallback = vi.mocked(mockMenuButtonOn).mock.calls[0][1];
    menuButtonCallback();

    expect(scene.scene.launch).toHaveBeenCalledWith(
      gameSceneConfig.scenes.options,
    );
  });

  it("stops the options scene when the menu button is clicked while it is open", () => {
    vi.mocked(scene.scene.isActive).mockReturnValue(true);
    scene.create();

    const menuButtonCallback = vi.mocked(mockMenuButtonOn).mock.calls[0][1];
    menuButtonCallback();

    expect(scene.scene.stop).toHaveBeenCalledWith(
      gameSceneConfig.scenes.options,
    );
  });

  it("highlights a missing connection pair and deducts configured hintCost when hint button is clicked", () => {
    scene.create();

    getMenuClosedCallback()();

    const delayedCallback = vi.mocked(scene.time.delayedCall).mock.calls[0][1];
    delayedCallback();

    expect(HintButton).toHaveBeenCalledWith(
      scene,
      scene.scale.width - gameSceneConfig.hintButton.x,
      gameSceneConfig.hintButton.y,
    );

    const acacia = vi.mocked(Organism).mock.results[0].value;
    const amf = vi.mocked(Organism).mock.results[1].value;

    const hintButtonCallback = vi.mocked(mockHintButtonOn).mock.calls[0][1];
    hintButtonCallback();

    expect(acacia.highlight).toHaveBeenCalled();
    expect(amf.highlight).toHaveBeenCalled();
    expect(
      (scene as unknown as { scoreManager: { money: number } }).scoreManager
        .money,
    ).toBe(gameSceneConfig.startingMoney - gameSceneConfig.hintCost);
  });

  it("pauses and launches gameOver scene when out of money", () => {
    scene.create();

    const scoreManager = (
      scene as unknown as { scoreManager: { outOfMoney: () => void } }
    ).scoreManager;

    vi.mocked(scene.scene.pause).mockClear();
    scoreManager.outOfMoney();

    expect(scene.scene.pause).toHaveBeenCalledOnce();
    expect(scene.scene.launch).toHaveBeenCalledWith(
      gameSceneConfig.scenes.gameOver,
    );
  });

  it("does not deduct points when hint button is clicked and no connections are missing", () => {
    scene.create();

    const acacia = vi.mocked(Organism).mock.results[0].value;
    const hintButtonCallback = vi.mocked(mockHintButtonOn).mock.calls[0][1];
    hintButtonCallback();

    expect(acacia.highlight).not.toHaveBeenCalled();
    expect((scene as any).scoreManager.money).toBe(1000);
  });

  it("removes diazotroph from the spawn queue when acacia is deleted", () => {
    scene.create();

    const organismManager = (
      scene as unknown as {
        organismManager: {
          getOrganismMap: () => Map<string, Organism>;
        };
      }
    ).organismManager;
    const arrowManager = (
      scene as unknown as { arrowManager: { organismSpawnOrder: string[] } }
    ).arrowManager;

    scene.deleteOrganism(organismManager.getOrganismMap().get("acacia")!);

    expect(organismManager.getOrganismMap().has("acacia")).toBe(false);
    expect(organismManager.getOrganismMap().has("diazotroph")).toBe(false);
    expect(arrowManager.organismSpawnOrder).not.toContain("diazotroph");
    expect(organismManager.getOrganismMap().has(spawnOrder.spawnOrder[1])).toBe(
      true,
    );
  });

  it("deletes an already spawned diazotroph when acacia is deleted", () => {
    scene.create();

    const organismManager = (
      scene as unknown as {
        organismManager: {
          createOrganism: (x: number, y: number, id: string) => Organism;
          getOrganismMap: () => Map<string, Organism>;
        };
      }
    ).organismManager;
    const diazotroph = organismManager.createOrganism(0, 0, "diazotroph");

    scene.deleteOrganism(organismManager.getOrganismMap().get("acacia")!);

    expect(organismManager.getOrganismMap().has("acacia")).toBe(false);
    expect(organismManager.getOrganismMap().has("diazotroph")).toBe(false);
    expect(diazotroph.destroy).toHaveBeenCalledOnce();
  });

  it("pauses properly on game start", () => {
    scene.create();
    expect(scene.scene.pause).toHaveBeenCalledTimes(1);
    expect(scene.scene.launch).toHaveBeenCalledWith(
      gameSceneConfig.scenes.menu,
    );
  });

  it("changes AMF texture to broken_amf_sprite when the squirrel finishes eating", () => {
    scene.create();

    getMenuClosedCallback()();

    const delayedCallback = vi.mocked(scene.time.delayedCall).mock.calls[0][1];
    delayedCallback();

    const amf = vi.mocked(Organism).mock.results[1].value;

    (window as Window & { squirrel?: () => void }).squirrel?.();

    const launchCalls = vi.mocked(scene.scene.launch).mock.calls;
    const squirrelCall = launchCalls.find(
      (call) => call[0] === "SquirrelScene",
    );
    expect(squirrelCall).toBeDefined();

    const data = squirrelCall?.[1] as { squirrelEffects?: () => void };
    expect(amf.setTexture).not.toHaveBeenCalled();

    data.squirrelEffects?.();
    expect(amf.setTexture).toHaveBeenCalledWith("broken_amf_sprite");
  });

  it("applies compact HUD layout below breakpoint and restores desktop layout on resize", () => {
    (scene.scale as unknown as { width: number; height: number }).width = 390;
    (scene.scale as unknown as { width: number; height: number }).height = 844;
    scene.cameras.main.width = 390;
    scene.cameras.main.height = 844;

    scene.create();

    const menuBtn = vi.mocked(MockMenuButton).mock.results[0].value;
    const hintBtn = vi.mocked(MockHintButton).mock.results[0].value;
    const { hud } = gameSceneConfig;

    expect(menuBtn.setPosition).toHaveBeenLastCalledWith(
      hud.compactEdgeX,
      hud.compactTopY,
    );
    expect(hintBtn.setPosition).toHaveBeenLastCalledWith(
      390 - hud.compactEdgeX,
      hud.compactTopY,
    );

    triggerResize(1280, 720);

    expect(menuBtn.setPosition).toHaveBeenLastCalledWith(
      gameSceneConfig.menuButton.x,
      gameSceneConfig.menuButton.y,
    );
    expect(hintBtn.setPosition).toHaveBeenLastCalledWith(
      1280 - gameSceneConfig.hintButton.x,
      gameSceneConfig.hintButton.y,
    );
  });

  it("stops and restarts random event timer when leaving and coming back to browser", () => {
    const startSpy = vi.spyOn(RandomEventManager.prototype, "startRandomEvents");
    const stopSpy = vi.spyOn(RandomEventManager.prototype, "stopRandomEvents");
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: false,
    });
    scene.create();

    const hiddenBrowser = vi.mocked(scene.game.events.on).mock.calls.find(([event]) => event === Phaser.Core.Events.HIDDEN);
    const visibleBrowser = vi.mocked(scene.game.events.on).mock.calls.find(([event]) => event === Phaser.Core.Events.VISIBLE);

    const onHidden = hiddenBrowser?.[1] as () => void;
    const onVisible = visibleBrowser?.[1] as () => void;

    onVisible();
    expect(startSpy).not.toHaveBeenCalled();

    getMenuClosedCallback()();
    const startDelay = vi.mocked(scene.time.delayedCall).mock.calls.filter(([delay]) => delay === randomEventsConfig.spawnDelayMs,).pop();
    startDelay?.[1]();

    expect(startSpy).toHaveBeenCalledOnce();

    onHidden();
    expect(stopSpy).toHaveBeenCalledOnce();

    onVisible();
    expect(startSpy).toHaveBeenCalledTimes(2);
  });
});