import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import RandomEventManager from "../../../src/game/managers/RandomEventManager";
import { randomEvents } from "../../../src/game/data/RandomEvents";
import type Organism from "../../../src/game/entities/organism";
import type ArrowManager from "../../../src/game/managers/ArrowManager";

function getRandomRollForEvent(eventId: string): number {
  const totalChance = randomEvents.reduce((sum, event) => sum + event.chance, 0);
  let cumulative = 0;
  for (const event of randomEvents) {
    if (event.id === eventId) {
      return (cumulative + event.chance / 2) / totalChance;
    }
    cumulative += event.chance;
  }
  throw new Error(`Unknown random event: ${eventId}`);
}

describe("RandomEventManager", () => {
  let timerCallback: (() => void) | undefined;
  let scene: {
    time: {
      addEvent: (config: { callback: () => void }) => unknown;
      remove: () => void;
    };
  };

  beforeEach(() => {
    vi.useFakeTimers();
    timerCallback = undefined;
    scene = {
      time: {
        addEvent: vi.fn((config: { callback: () => void }) => {
          timerCallback = config.callback;
          return { remove: vi.fn() };
        }),
        remove: vi.fn(),
      },
    };
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("does not trigger events when configured chance is zero", () => {
    const manager = new RandomEventManager();
    const arrowManager = {
      playRandomEventPulses: vi.fn(),
    } as unknown as ArrowManager;

    manager.startRandomEvents(
      scene as never,
      [],
      arrowManager,
      1000,
      0,
    );
    vi.advanceTimersByTime(1000);

    expect(arrowManager.playRandomEventPulses).not.toHaveBeenCalled();
  });

  it("attempts an event when configured chance is one", () => {
    const manager = new RandomEventManager();
    const target = {
      organismData: { id: "amf" },
    } as Organism;
    const arrowManager = {
      playRandomEventPulses: vi.fn(),
    } as unknown as ArrowManager;
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0.9);

    manager.startRandomEvents(
      scene as never,
      [target],
      arrowManager,
      1000,
      1,
    );
    vi.advanceTimersByTime(1000);

    expect(arrowManager.playRandomEventPulses).toHaveBeenCalled();
    randomSpy.mockRestore();
  });

  it("damages a tree with Lightning Strike only once per game", () => {
    const manager = new RandomEventManager();
    const target = {
      organismData: { id: "sapota" },
    } as Organism;
    const arrowManager = {
      playRandomEventPulses: vi.fn(),
    } as unknown as ArrowManager;
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0);

    manager.triggerRandomEvent([target], arrowManager);
    manager.triggerRandomEvent([target], arrowManager);

    expect(arrowManager.playRandomEventPulses).toHaveBeenCalledOnce();
    expect(arrowManager.playRandomEventPulses).toHaveBeenCalledWith(
      ["sapota"],
      -80,
    );
    randomSpy.mockRestore();
  });

  it("defers Lightning Strike damage until the lightning-effect callback", () => {
    const manager = new RandomEventManager();
    const target = {
      organismData: { id: "sapota" },
    } as Organism;
    const arrowManager = {
      playRandomEventPulses: vi.fn(),
    } as unknown as ArrowManager;
    const removeOrganism = vi.fn();
    const setBrokenTexture = vi.fn();
    let applyLightningEffect: (() => void) | undefined;
    const playLightningAnimation = vi.fn(
      (lightningEffects: () => void) => {
        applyLightningEffect = lightningEffects;
      },
    );
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0);

    manager.triggerRandomEvent(
      [target],
      arrowManager,
      removeOrganism,
      playLightningAnimation,
      setBrokenTexture,
    );

    expect(playLightningAnimation).toHaveBeenCalledOnce();
    expect(arrowManager.playRandomEventPulses).not.toHaveBeenCalled();
    expect(removeOrganism).not.toHaveBeenCalled();
    expect(setBrokenTexture).not.toHaveBeenCalled();

    applyLightningEffect?.();

    expect(arrowManager.playRandomEventPulses).toHaveBeenCalledWith(
      ["sapota"],
      -80,
    );
    expect(setBrokenTexture).toHaveBeenCalledOnce();
    expect(setBrokenTexture).toHaveBeenCalledWith(target);
    expect(removeOrganism).not.toHaveBeenCalled();
    randomSpy.mockRestore();
  });

  it("defers Carcass healing until the gazelle-effect callback", () => {
    const manager = new RandomEventManager();
    const target = {
      organismData: { id: "amf" },
    } as Organism;
    const arrowManager = {
      playRandomEventPulses: vi.fn(),
    } as unknown as ArrowManager;
    let applyGazelleEffect: (() => void) | undefined;
    const playGazelleAnimation = vi.fn((effect: () => void) => {
      applyGazelleEffect = effect;
    });
    const randomSpy = vi
      .spyOn(Math, "random")
      .mockReturnValue(getRandomRollForEvent("carcass"));

    manager.triggerRandomEvent(
      [target],
      arrowManager,
      undefined,
      undefined,
      undefined,
      playGazelleAnimation,
    );

    expect(playGazelleAnimation).toHaveBeenCalledOnce();
    expect(arrowManager.playRandomEventPulses).not.toHaveBeenCalled();

    applyGazelleEffect?.();

    expect(arrowManager.playRandomEventPulses).toHaveBeenCalledWith(
      ["amf"],
      40,
    );
    randomSpy.mockRestore();
  });

  it("damages exactly one tree during Lightning Strike", () => {
    const manager = new RandomEventManager();
    const acacia = {
      organismData: { id: "acacia" },
    } as Organism;
    const sapota = {
      organismData: { id: "sapota" },
    } as Organism;
    const arrowManager = {
      playRandomEventPulses: vi.fn(),
    } as unknown as ArrowManager;
    const removeOrganism = vi.fn();
    const setBrokenTexture = vi.fn();
    let lightningEffect: (() => void) | undefined;
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0);

    manager.triggerRandomEvent(
      [acacia, sapota],
      arrowManager,
      removeOrganism,
      (effect) => {
        lightningEffect = effect;
      },
      setBrokenTexture,
    );

    lightningEffect?.();

    expect(arrowManager.playRandomEventPulses).toHaveBeenCalledOnce();
    expect(arrowManager.playRandomEventPulses).toHaveBeenCalledWith(
      ["acacia"],
      -80,
    );
    expect(setBrokenTexture).toHaveBeenCalledOnce();
    expect(setBrokenTexture).toHaveBeenCalledWith(acacia);
    expect(removeOrganism).not.toHaveBeenCalled();
    randomSpy.mockRestore();
  });

  it("stops after four random events in a playthrough", () => {
    const manager = new RandomEventManager();
    const target = {
      organismData: { id: "amf" },
    } as Organism;
    const arrowManager = {
      playRandomEventPulses: vi.fn(),
    } as unknown as ArrowManager;
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0.9);

    manager.startRandomEvents(
      scene as never,
      [target],
      arrowManager,
      1000,
      1,
      4,
    );

    for (let i = 0; i < 6; i++) {
      vi.advanceTimersByTime(1000);
    }

    expect(arrowManager.playRandomEventPulses).toHaveBeenCalledTimes(4);
    randomSpy.mockRestore();
  });

  it("defers Squirrel damage and broken texture until the squirrel-effect callback", () => {
    const manager = new RandomEventManager();
    const target = {
      organismData: { id: "amf" },
    } as Organism;
    const arrowManager = {
      playRandomEventPulses: vi.fn(),
    } as unknown as ArrowManager;
    const removeOrganism = vi.fn();
    const playLightningAnimation = vi.fn();
    const setBrokenTexture = vi.fn();
    let applySquirrelEffect: (() => void) | undefined;
    const playSquirrelAnimation = vi.fn((squirrelEffects: () => void) => {
      applySquirrelEffect = squirrelEffects;
    });
    const randomSpy = vi
      .spyOn(Math, "random")
      .mockReturnValue(getRandomRollForEvent("squirrel"));

    manager.triggerRandomEvent(
      [target],
      arrowManager,
      removeOrganism,
      playLightningAnimation,
      setBrokenTexture,
      undefined,
      playSquirrelAnimation,
    );

    expect(playSquirrelAnimation).toHaveBeenCalledOnce();
    expect(playLightningAnimation).not.toHaveBeenCalled();
    expect(arrowManager.playRandomEventPulses).not.toHaveBeenCalled();
    expect(setBrokenTexture).not.toHaveBeenCalled();

    applySquirrelEffect?.();

    expect(arrowManager.playRandomEventPulses).toHaveBeenCalledWith(
      ["amf"],
      -40,
    );
    expect(setBrokenTexture).toHaveBeenCalledOnce();
    expect(setBrokenTexture).toHaveBeenCalledWith(target);
    randomSpy.mockRestore();
  });
});
