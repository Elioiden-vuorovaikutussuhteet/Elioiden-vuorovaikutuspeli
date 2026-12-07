import { describe, expect, it, vi } from "vitest";
import type Organism from "../../../src/game/entities/organism";
import InteractionManager from "../../../src/game/managers/InteractionManager";

vi.mock("../../../src/game/entities/organism", () => ({
  default: class Organism {},
}));

function createOrganism(id: string) {
  const organism = {
    organismData: { id },
    hp: 100,
    previousHP: 100,
    changes: [] as { amount: number; pulseId?: number }[],
    changeHealth(amount: number, pulseId?: number) {
      this.previousHP = this.hp;
      this.hp += amount;
      this.changes.push({ amount, pulseId });
    },
  };

  return organism as unknown as Organism & typeof organism;
}

describe("InteractionManager random event pulses", () => {
  it("runs each event target through the arrow interaction pulse", async () => {
    const acacia = createOrganism("acacia");
    const ants = createOrganism("ants");
    const sapota = createOrganism("sapota");
    const pulseAnimationCallback = vi.fn();
    const onPulseStart = vi.fn();
    const interactionManager = new InteractionManager(
      new Map([
        ["acacia", acacia],
        ["ants", ants],
        ["sapota", sapota],
      ]),
      [
        { from: "acacia", to: "sapota" },
        { from: "ants", to: "sapota" },
      ],
      pulseAnimationCallback,
      { pulseWaitTime: 0 },
      onPulseStart,
    );

    await interactionManager.randomEventPulse(["acacia", "ants"], 10);

    expect(onPulseStart).toHaveBeenCalledTimes(2);
    expect(acacia.changes).toHaveLength(1);
    expect(ants.changes).toHaveLength(1);
    expect(sapota.changes).toHaveLength(2);
    expect(sapota.changes.every(({ amount }) => amount < 0)).toBe(true);
    expect(sapota.changes[0]?.pulseId).toBe(acacia.changes[0]?.pulseId);
    expect(sapota.changes[1]?.pulseId).toBe(ants.changes[0]?.pulseId);
    expect(pulseAnimationCallback).toHaveBeenCalledTimes(2);
  });
});
