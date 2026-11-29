import "vitest-canvas-mock";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import InteractionManager from "../../../src/game/managers/InteractionManager";
import type Organism from "../../../src/game/entities/organism";
import type { Connection } from "../../../src/game/types/Connection";

const { mockGetRelation, mockGetMultiplier } = vi.hoisted(() => ({
  mockGetRelation: vi.fn(),
  mockGetMultiplier: vi.fn(),
}));

vi.mock("../../../src/game/services/RelationsService", () => ({
  getRelation: mockGetRelation,
}));

vi.mock("../../../src/game/services/PulseSpeedService", () => ({
  getPulseSpeedMultiplier: mockGetMultiplier,
}));

function makeOrganism(id: string, hp = 100) {
  const org = {
    organismData: { id },
    hp,
    previousHP: hp,
    changeHealth: vi.fn((delta: number) => {
      org.previousHP = org.hp;
      org.hp += delta;
    }),
  };
  return org as unknown as Organism;
}

function createManager(
  organisms: Organism[],
  connections: [string, string][] = [],
  initialBaseHealthChange = 20,
) {
  const onAnimate = vi.fn();
  const onPulseStart = vi.fn();
  const manager = new InteractionManager(
    new Map(organisms.map((o) => [o.organismData.id, o])),
    connections.map(([from, to]) => ({ from, to }) as Connection),
    onAnimate,
    { pulseWaitTime: 100, initialBaseHealthChange, hpNormalizationDivisor: 100 },
    onPulseStart,
  );
  return { manager, onAnimate, onPulseStart };
}

describe("InteractionManager", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockGetRelation.mockReturnValue({ mult: 1, value: 0.5 });
    mockGetMultiplier.mockReturnValue(1);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("skips pulses when initial health change is negligible", async () => {
    const origin = makeOrganism("origin", 0);
    const target = makeOrganism("target", 100);
    const { manager, onAnimate, onPulseStart } = createManager(
      [origin, target],
      [["origin", "target"]],
    );

    await manager.interactionPulse(target, origin);

    expect(onPulseStart).not.toHaveBeenCalled();
    expect(onAnimate).not.toHaveBeenCalled();
    expect(target.changeHealth).not.toHaveBeenCalled();
  });

  it("applies initial health change after scaled pulseWaitTime", async () => {
    mockGetRelation.mockReturnValue({ mult: 1.5, value: 0.5 });
    mockGetMultiplier.mockReturnValue(2);

    const a = makeOrganism("a", 100);
    const b = makeOrganism("b", 100);
    const { manager, onAnimate, onPulseStart } = createManager(
      [a, b],
      [["a", "b"]],
    );

    const pulse = manager.interactionPulse(b, a);
    expect(onPulseStart).toHaveBeenCalledOnce();
    expect(onAnimate).toHaveBeenCalledWith("a", "b", 15);
    expect(b.changeHealth).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(200);
    await pulse;
    expect(b.changeHealth).toHaveBeenCalledWith(15, 0);
  });

  it("propagates across depths, sums fan-in changes, and handles cycles", async () => {
    mockGetRelation.mockReturnValue({ mult: 1, value: 1 });

    const origin = makeOrganism("origin", 100);
    const a = makeOrganism("a", 64);
    const b = makeOrganism("b", 64);
    const c = makeOrganism("c", 64);
    const d = makeOrganism("d", 50);

    const { manager } = createManager(
      [origin, a, b, c, d],
      [
        ["origin", "a"],
        ["a", "b"],
        ["a", "c"],
        ["b", "d"],
        ["c", "d"],
        ["d", "a"],
      ],
      36,
    );

    const pulse = manager.interactionPulse(a, origin);
    await vi.runAllTimersAsync();
    await pulse;

    expect(a.changeHealth).toHaveBeenCalledWith(36, 0);
    expect(b.changeHealth).toHaveBeenCalledWith(36, 0);
    expect(c.changeHealth).toHaveBeenCalledWith(36, 0);
    expect(d.changeHealth).toHaveBeenCalledTimes(1);
    expect(d.changeHealth).toHaveBeenCalledWith(72, 0);
  });

  it("stops propagation when an intermediate organism's HP drops to 0", async () => {
    const origin = makeOrganism("origin", 100);
    const mid = makeOrganism("mid", 20);
    const downstream = makeOrganism("downstream", 100);
    const { manager, onAnimate } = createManager(
      [origin, mid, downstream],
      [
        ["origin", "mid"],
        ["mid", "downstream"],
      ],
      -40,
    );

    const pulse = manager.interactionPulse(mid, origin);
    await vi.runAllTimersAsync();
    await pulse;

    expect(mid.changeHealth).toHaveBeenCalledWith(-20, 0);
    expect(downstream.changeHealth).not.toHaveBeenCalled();
    expect(onAnimate).toHaveBeenCalledTimes(1);
    expect(onAnimate).toHaveBeenCalledWith("origin", "mid", -20);
  });

  it("fast-forwards an active pulse when a new pulse starts", async () => {
    const origin = makeOrganism("origin", 100);
    const first = makeOrganism("first", 100);
    const second = makeOrganism("second", 100);
    const { manager } = createManager(
      [origin, first, second],
      [
        ["origin", "first"],
        ["origin", "second"],
      ],
    );

    const p1 = manager.interactionPulse(first, origin);
    const p2 = manager.interactionPulse(second, origin);

    await vi.advanceTimersByTimeAsync(0);
    expect(first.changeHealth).toHaveBeenCalledWith(10, 0);
    expect(second.changeHealth).not.toHaveBeenCalled();

    await vi.runAllTimersAsync();
    await Promise.all([p1, p2]);
    expect(second.changeHealth).toHaveBeenCalledWith(10, 1);
  });

  it("applies randomEventPulse damage and cascades downstream", async () => {
    const a = makeOrganism("a", 100);
    const b = makeOrganism("b", 50);
    const { manager, onAnimate } = createManager([a, b], [["a", "b"]]);

    await manager.randomEventPulse([], -20);
    await manager.randomEventPulse(["missing"], -20);
    await manager.randomEventPulse(["a"], 1e-5);
    expect(a.changeHealth).not.toHaveBeenCalled();

    const pulse = manager.randomEventPulse(["a", "missing"], -36);
    expect(a.changeHealth).toHaveBeenCalledWith(-36);
    expect(b.changeHealth).not.toHaveBeenCalled();

    await vi.runAllTimersAsync();
    await pulse;
    expect(onAnimate).toHaveBeenCalledWith("a", "b", -14.4);
    expect(b.changeHealth).toHaveBeenCalledWith(-14.4);
  });
});