import "vitest-canvas-mock";
import { describe, it, expect, vi, beforeEach } from "vitest";
import type Phaser from "phaser";
import GlowManager from "../../../src/game/managers/GlowManager";
import type Organism from "../../../src/game/entities/organism";
import { glowConfig } from "../../../src/game/config";

describe("GlowManager", () => {
  let mockScene: Phaser.Scene;
  let mockTweens: Array<{
    config: Record<string, unknown>;
    stop: ReturnType<typeof vi.fn>;
  }>;
  let glowManager: GlowManager;

  const createMockGlow = (color: number) => ({
    color,
    outerStrength: 0,
    active: true,
    setPaddingOverride: vi.fn(),
    destroy: vi.fn(),
  });

  const createMockFilterList = () => ({
    addGlow: vi.fn((color: number) => createMockGlow(color)),
    remove: vi.fn(),
  });

  const createMockOrganism = (duplicateVisible = true): Organism => {
    const orgFilters = {
      internal: createMockFilterList(),
      external: createMockFilterList(),
    };
    const dupFilters = {
      internal: createMockFilterList(),
      external: createMockFilterList(),
    };

    const duplicateContainer = {
      visible: duplicateVisible,
      filters: null as typeof dupFilters | null,
      enableFilters: vi.fn(function (this: {
        filters: typeof dupFilters | null;
      }) {
        this.filters = dupFilters;
        return this;
      }),
    };

    const organism = {
      filters: null as typeof orgFilters | null,
      enableFilters: vi.fn(function (this: {
        filters: typeof orgFilters | null;
      }) {
        this.filters = orgFilters;
        return this;
      }),
      duplicateContainer,
    };

    return organism as unknown as Organism;
  };

  const createMockScene = (desktop = true) =>
    ({
      sys: { game: { device: { os: { desktop } } } },
      tweens: {
        add: vi.fn((config: Record<string, unknown>) => {
          const tween = { config, stop: vi.fn() };
          mockTweens.push(tween);
          return tween;
        }),
      },
    }) as unknown as Phaser.Scene;

  beforeEach(() => {
    vi.clearAllMocks();
    mockTweens = [];
    mockScene = createMockScene(true);
    glowManager = new GlowManager(mockScene, glowConfig);
  });

  it("does nothing when health change amount is 0", () => {
    const organism = createMockOrganism();

    glowManager.healthChanged(organism, 0, 100);

    expect(organism.enableFilters).not.toHaveBeenCalled();
    expect(mockScene.tweens.add).not.toHaveBeenCalled();
  });

  it("adds overall and colored pulse glows to internal filters", () => {
    const organism = createMockOrganism();

    glowManager.healthChanged(organism, 10, 100);

    expect(organism.enableFilters).toHaveBeenCalledOnce();
    expect(organism.duplicateContainer.enableFilters).toHaveBeenCalledOnce();

    expect(organism.filters!.internal.addGlow).toHaveBeenCalledTimes(3);
    expect(
      organism.duplicateContainer.filters!.internal.addGlow,
    ).toHaveBeenCalledTimes(3);

    expect(organism.filters!.internal.addGlow).toHaveBeenNthCalledWith(
      1,
      glowConfig.whiteGlow,
      0,
      0,
      1.6,
      false,
      glowConfig.glowQuality,
      6,
    );
    expect(organism.filters!.internal.addGlow).toHaveBeenNthCalledWith(
      2,
      glowConfig.whiteGlow,
      0,
      0,
      1.6,
      false,
      glowConfig.glowQuality,
      6,
    );
    expect(organism.filters!.internal.addGlow).toHaveBeenNthCalledWith(
      3,
      glowConfig.positiveGlow,
      0,
      0,
      1.6,
      false,
      glowConfig.glowQuality,
      6,
    );

    expect(organism.filters!.external.addGlow).not.toHaveBeenCalled();
  });

  it("caps glow quality at 1 on mobile devices", () => {
    const mobileManager = new GlowManager(createMockScene(false), {
      ...glowConfig,
      glowQuality: 2,
    });
    const organism = createMockOrganism();

    mobileManager.healthChanged(organism, 10, 100);

    expect(organism.filters!.internal.addGlow).toHaveBeenNthCalledWith(
      1,
      glowConfig.whiteGlow,
      0,
      0,
      1.6,
      false,
      1,
      6,
    );
  });

  it("keeps duplicateGlow inactive while duplicateContainer is hidden", () => {
    const organism = createMockOrganism(false);

    glowManager.healthChanged(organism, 10, 100);

    const mainGlows = vi
      .mocked(organism.filters!.internal.addGlow)
      .mock.results.map((r) => r.value);
    const dupGlows = vi
      .mocked(organism.duplicateContainer.filters!.internal.addGlow)
      .mock.results.map((r) => r.value);

    expect(mainGlows.every((g) => g.active)).toBe(true);
    expect(dupGlows.every((g) => !g.active)).toBe(true);

    organism.duplicateContainer.visible = true;
    glowManager.healthChanged(organism, 5, 100);

    expect(dupGlows.every((g) => g.active)).toBe(true);
  });

  it("reuses overall and pulse glows and restarts tweens when already glowing", () => {
    const organism = createMockOrganism();

    glowManager.healthChanged(organism, 10, 100);
    glowManager.healthChanged(organism, -5, 100);

    expect(organism.filters!.internal.addGlow).toHaveBeenCalledTimes(3);
    expect(mockTweens).toHaveLength(6);

    expect(mockTweens[0].stop).toHaveBeenCalledOnce();
    expect(mockTweens[1].stop).toHaveBeenCalledOnce();
    expect(mockTweens[2].stop).toHaveBeenCalledOnce();

    expect(mockTweens[3].stop).not.toHaveBeenCalled();
    expect(mockTweens[4].stop).not.toHaveBeenCalled();
    expect(mockTweens[5].stop).not.toHaveBeenCalled();

    const pulseGlow = vi.mocked(organism.filters!.internal.addGlow).mock
      .results[2].value;
    expect(pulseGlow.color).toBe(glowConfig.negativeGlow);
    expect(pulseGlow.active).toBe(true);
  });

  it("deactivates and reuses pulse glows on tween completion", () => {
    const organism = createMockOrganism();

    glowManager.healthChanged(organism, -10, 100);

    const pulseGlow = vi.mocked(organism.filters!.internal.addGlow).mock
      .results[2].value;
    const duplicatePulseGlow = vi.mocked(
      organism.duplicateContainer.filters!.internal.addGlow,
    ).mock.results[2].value;

    const onComplete = mockTweens[2].config.onComplete as () => void;
    onComplete();

    expect(pulseGlow.outerStrength).toBe(0);
    expect(duplicatePulseGlow.outerStrength).toBe(0);
    expect(pulseGlow.active).toBe(false);
    expect(duplicatePulseGlow.active).toBe(false);
    expect(organism.filters!.internal.remove).not.toHaveBeenCalled();
    expect(pulseGlow.destroy).not.toHaveBeenCalled();

    glowManager.healthChanged(organism, 5, 100);

    expect(organism.filters!.internal.addGlow).toHaveBeenCalledTimes(3);
    expect(pulseGlow.active).toBe(true);
    expect(duplicatePulseGlow.active).toBe(true);
  });

  it("deactivates overall glows once HP returns to initialHP", () => {
    const organism = createMockOrganism();

    glowManager.healthChanged(organism, 10, 100);
    glowManager.healthChanged(organism, -10, 100);

    const [innerGlow, outerGlow] = vi
      .mocked(organism.filters!.internal.addGlow)
      .mock.results.map((r) => r.value);
    const [dupInner, dupOuter] = vi
      .mocked(organism.duplicateContainer.filters!.internal.addGlow)
      .mock.results.map((r) => r.value);

    (mockTweens[3].config.onComplete as () => void)();
    (mockTweens[4].config.onComplete as () => void)();

    expect(outerGlow.active).toBe(false);
    expect(dupOuter.active).toBe(false);
    expect(innerGlow.active).toBe(false);
    expect(dupInner.active).toBe(false);
  });

  it("cleans up all active glows and tweens on destroy()", () => {
    const first = createMockOrganism();
    const second = createMockOrganism();

    glowManager.healthChanged(first, 10, 100);
    glowManager.healthChanged(second, -10, 100);

    glowManager.destroy();

    expect(first.filters!.internal.remove).toHaveBeenCalledTimes(3);
    expect(second.filters!.internal.remove).toHaveBeenCalledTimes(3);
    expect(
      first.duplicateContainer.filters!.internal.remove,
    ).toHaveBeenCalledTimes(3);
    expect(
      second.duplicateContainer.filters!.internal.remove,
    ).toHaveBeenCalledTimes(3);
    expect(glowManager["states"].size).toBe(0);
  });
});