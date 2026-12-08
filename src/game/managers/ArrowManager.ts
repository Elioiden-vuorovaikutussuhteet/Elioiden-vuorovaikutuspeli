import Phaser from "phaser";
import ArrowButtons from "../entities/arrowbuttons";
import type CursorButton from "../entities/cursorbutton";
import type Organism from "../entities/organism";
import type PermanentArrow from "../entities/permanentarrow";
import { getRelation } from "../services/RelationsService";
import type { Connection } from "../types/Connection";
import InteractionManager from "./InteractionManager";
import ConnectionManager from "./ConnectionManager";
import OrganismManager from "./OrganismManager";
import { ScoreManager } from "./ScoreManager";
import ArrowRenderer from "./ArrowRenderer";
import ForceLayoutManager from "./ForceLayoutManager";
import { getInteractionId } from "../data/popupTexts";
import { forceConfig, type ForceLayoutConfig } from "../config/forceConfig";
import { gameSceneConfig } from "../config";
import { spawnOrder } from "../config/spawnOrderConfig";
import { arrowUIConfig } from "../config/arrowConfig";

export { forceConfig, type ForceLayoutConfig };

export default class ArrowManager {
  private scene: Phaser.Scene;
  private renderer: ArrowRenderer;
  private forceLayout: ForceLayoutManager;

  private interactionManager: InteractionManager;
  private connectionManager: ConnectionManager;
  private organismManager: OrganismManager;
  private scoreManager: ScoreManager;

  private arrowColorValue = true;
  private cursorMode = false;
  private selectedOrganism: Organism | null = null;
  private interactions: Connection[];
  private readonly onRightArrowDrawn?: () => void;
  private greenButton?: ArrowButtons;
  private redButton?: ArrowButtons;
  private cursorButton?: CursorButton;

  public organismSpawnOrder: string[] = [...spawnOrder.spawnOrder];
  private nextOrganismToSpawn = 0;
  private gameCompleted = false;
  private activePulsePromise?: Promise<void>;
  public onGameComplete?: () => void;

  private knownOrganisms = new Map<string, Organism>();
  private draggableOrganisms = new WeakSet<Organism>();

  constructor(
    scene: Phaser.Scene,
    uiCamera: Phaser.Cameras.Scene2D.Camera,
    interactionManager: InteractionManager,
    connectionManager: ConnectionManager,
    organismManager: OrganismManager,
    scoreManager: ScoreManager,
    interactions: Connection[],
    forceConfig: Partial<ForceLayoutConfig> = {},
    onRightArrowDrawn?: () => void,
  ) {
    this.scene = scene;
    this.renderer = new ArrowRenderer(scene, uiCamera);
    this.interactionManager = interactionManager;
    this.connectionManager = connectionManager;
    this.organismManager = organismManager;
    this.scoreManager = scoreManager;
    this.interactions = interactions;
    this.onRightArrowDrawn = onRightArrowDrawn;

    this.forceLayout = new ForceLayoutManager(
      scene.scale.width,
      scene.scale.height,
      forceConfig,
    );

    this.recalculateLayout();
    this.redrawPermanentArrows();

    if (import.meta.env?.DEV && typeof window !== "undefined") {
      (window as unknown as Record<string, unknown>).arrowManager = this;
    }
  }

  public getSpawnPosition(id: string): { x: number; y: number } {
    return this.forceLayout.getSpawnPosition(id);
  }

  public playArrowPulseAnimation(
    fromId: string,
    toId: string,
    hpChange: number,
  ): void {
    this.renderer.playPulse(fromId, toId, hpChange);
  }

  public playRandomEventPulses(organismIds: string[], hpChange: number): void {
    void this.interactionManager.randomEventPulse(organismIds, hpChange);
  }

  public setForceConfig(newConfig: Partial<ForceLayoutConfig>): void {
    this.forceLayout.setConfig(
      newConfig,
      this.getActiveOrganisms(),
      this.interactions,
    );
    this.markArrowsDirty();
  }

  public getForceConfig(): ForceLayoutConfig {
    return this.forceLayout.getConfig();
  }

  public recalculateLayout(): void {
    this.forceLayout.recalculate(this.getActiveOrganisms(), this.interactions);
  }

  private getActiveOrganisms(): Organism[] {
    const manager = this.organismManager as unknown as {
      getOrganisms?: () => Organism[];
      organisms?: Organism[];
    };
    let list: Organism[] = [];
    if (typeof manager.getOrganisms === "function") {
      list = manager.getOrganisms();
    } else if (Array.isArray(manager.organisms)) {
      list = manager.organisms;
    }

    for (const org of list) {
      this.knownOrganisms.set(org.organismData.id, org);
    }

    return list.length > 0 ? list : Array.from(this.knownOrganisms.values());
  }

  public arrowChecker(organism: Organism): void {
    if (this.cursorMode) {
      this.scene.scene.launch("OrganismInfoScene", {
        organismId: organism.organismData.id,
      });
      return;
    }
    if (this.scene.input?.activePointer?.event?.shiftKey) return;

    this.knownOrganisms.set(organism.organismData.id, organism);
    this.enableDrag(organism);

    if (this.selectedOrganism === null) {
      this.selectedOrganism = organism;
      this.updatePreview();
      return;
    }

    const first = this.selectedOrganism;
    const second = organism;
    const firstId = first.organismData.id;
    const secondId = second.organismData.id;
    const relationData = getRelation(firstId, secondId);

    if (firstId === secondId || !relationData) {
      this.clearPreview();
      this.selectedOrganism = null;
      return;
    }

    const relation = relationData.value;
    const arrowColorValue = this.getArrowColorValue();
    const alreadyExists = this.interactions.some(
      (i) => i.from === firstId && i.to === secondId,
    );

    if (!alreadyExists) {
      const isCorrect =
        (relation === 1 && arrowColorValue) ||
        (relation === -1 && !arrowColorValue);

      if (isCorrect) {
        this.interactions.push({ from: firstId, to: secondId });
        this.recalculateLayout();
        this.redrawPermanentArrows();

        const textId = getInteractionId(firstId, secondId);
        this.scene.scene.launch("PopupScene", { textId });
        this.scoreManager.getMoney();

        this.activePulsePromise = this.interactionManager.interactionPulse(
          second,
          first,
        );
        this.recalculateLayout();
      } else {
        this.scoreManager.loseMoney();
      }
    }

    this.clearPreview();

    console.log(firstId, first.x, first.y, relation);
    console.log(secondId, second.x, second.y, relation);

    this.checkProgress();

    this.selectedOrganism = null;
    this.onRightArrowDrawn?.();
  }

  public spawnNextOrganism(): Organism | void {
    const nextOrganism = this.organismSpawnOrder[this.nextOrganismToSpawn];
    if (!nextOrganism) return;

    const position = this.getSpawnPosition(nextOrganism);

    const created = this.organismManager.createOrganism(
      position.x,
      position.y,
      nextOrganism,
    ) as Organism | void;

    if (created?.organismData) {
      this.knownOrganisms.set(created.organismData.id, created);
      this.enableDrag(created);
    }

    this.nextOrganismToSpawn++;
    this.recalculateLayout();

    return created;
  }

  public checkProgress(): void {
    if (!this.connectionManager.checkConnections()) return;

    if (this.nextOrganismToSpawn >= this.organismSpawnOrder.length) {
      if (!this.gameCompleted) {
        this.gameCompleted = true;
        void Promise.resolve(this.activePulsePromise).then(() => {
          this.onGameComplete?.();
        });
      }
      return;
    }

    this.spawnNextOrganism();
  }

  public redrawPermanentArrows(): void {
    const organismsById = new Map(this.knownOrganisms);
    for (const org of this.getActiveOrganisms()) {
      organismsById.set(org.organismData.id, org);
    }

    this.renderer.redrawPermanentArrows(
      this.interactions,
      organismsById,
      this.forceLayout.getConfig().arrowTargetOffset,
      this.cursorMode,
      (fromId, toId) => {
        const textId = getInteractionId(fromId, toId);
        this.scene.scene.launch("PopupScene", { textId });
      },
    );
  }

  private baseScales = new WeakMap<object, number>();

  public createArrowButtons(centerX: number, topY = 40): void {
    const greenButton = new ArrowButtons(
      this.scene,
      centerX,
      topY,
      arrowUIConfig.positiveColor,
    );
    const redButton = new ArrowButtons(
      this.scene,
      centerX,
      topY,
      arrowUIConfig.negativeColor,
    );

    this.greenButton = greenButton;
    this.redButton = redButton;

    this.scene.cameras.main.ignore(greenButton);
    this.scene.cameras.main.ignore(redButton);

    greenButton.on("arrowButtonClicked", () => {
      this.arrowColorValue = true;
      this.setCursorMode(false);
      this.greenButton?.setSelected?.(true);
      this.redButton?.setSelected?.(false);
    });

    redButton.on("arrowButtonClicked", () => {
      this.arrowColorValue = false;
      this.setCursorMode(false);
      this.redButton?.setSelected?.(true);
      this.greenButton?.setSelected?.(false);
    });

    this.layoutButtons(centerX, topY);
  }

  public layoutButtons(
    centerX: number,
    y: number,
    uiScale = 1,
    gap = gameSceneConfig.hud.toolButtonGap,
  ): void {
    const buttons = [
      this.greenButton,
      this.redButton,
      this.cursorButton,
    ].filter((b): b is NonNullable<typeof b> => Boolean(b));

    if (buttons.length === 0) return;

    for (const btn of buttons) {
      if (!this.baseScales.has(btn)) this.baseScales.set(btn, btn.scaleX ?? 1);
      btn.setScale?.((this.baseScales.get(btn) ?? 1) * uiScale);
    }

    const widths = buttons.map((btn) => {
      const boundsWidth = btn.getBounds?.().width ?? 0;
      return boundsWidth > 0 ? boundsWidth : (btn.displayWidth ?? 0);
    });
    const scaledGap = gap * uiScale;
    const totalW =
      widths.reduce((sum, w) => sum + w, 0) + scaledGap * (buttons.length - 1);

    let x = centerX - totalW / 2;
    buttons.forEach((btn, i) => {
      btn.setPosition?.(x + widths[i] / 2, y);
      x += widths[i] + scaledGap;
    });
  }

  public setCursorButton(button: CursorButton): void {
    this.cursorButton = button;
  }

  public setCursorMode(enabled: boolean): void {
    this.cursorMode = enabled;
    this.renderer.setCursorMode(enabled);
    this.cursorButton?.setSelected?.(enabled);
    if (enabled) {
      this.greenButton?.setSelected?.(false);
      this.redButton?.setSelected?.(false);
    }
  }

  public getArrowColorValue(): boolean {
    return this.arrowColorValue;
  }

  public setArrowColorValue(value: boolean): void {
    this.arrowColorValue = value;
  }

  public areAllOrganismsSpawned(): boolean {
    return this.nextOrganismToSpawn >= this.organismSpawnOrder.length;
  }

  public removeOrganismFromSpawnOrder(organismId: string): void {
    const spawnIndex = this.organismSpawnOrder.indexOf(organismId);

    if (spawnIndex === -1 || spawnIndex < this.nextOrganismToSpawn) {
      return;
    }

    this.organismSpawnOrder.splice(spawnIndex, 1);
  }

  public clearPreview(): void {
    this.renderer.clearPreview();
    this.selectedOrganism = null;
    this.greenButton?.setSelected?.(false);
    this.redButton?.setSelected?.(false);
  }

  public getArrows(): ReadonlyMap<string, PermanentArrow> {
    return this.renderer.getArrows();
  }

  public getArrow(fromId: string, toId: string): PermanentArrow | undefined {
    return this.renderer.getArrow(fromId, toId);
  }

  private enableDrag(organism: Organism): void {
    if (
      this.draggableOrganisms.has(organism) ||
      typeof organism.on !== "function"
    ) {
      return;
    }
    this.draggableOrganisms.add(organism);

    organism.setInteractive?.({ draggable: true });
    this.scene.input?.setDraggable?.(organism);

    organism.on(
      "drag",
      (pointer: Phaser.Input.Pointer, dragX: number, dragY: number) => {
        if (!pointer.event.shiftKey) return;

        organism.setPosition(dragX, dragY);
        this.recalculateLayout();
        this.markArrowsDirty();
      },
    );
  }

  private areArrowsDirty(): boolean {
    for (const arrow of this.getArrows().values()) {
      if (arrow.getDirty?.() ?? true) return true;
    }
    return false;
  }

  private markArrowsDirty(): void {
    for (const arrow of this.getArrows().values()) {
      arrow.setDirty?.(true);
    }
  }

  public deleteArrows(organism: Organism): void {
    const organismId = organism.organismData.id;

    if (this.selectedOrganism === organism) {
      this.clearPreview();
    }

    for (let i = this.interactions.length - 1; i >= 0; i--) {
      const interaction = this.interactions[i];

      if (interaction.from === organismId || interaction.to === organismId) {
        this.interactions.splice(i, 1);
      }
    }

    this.knownOrganisms.delete(organismId);
    this.recalculateLayout();
    this.redrawPermanentArrows();
  }

  public updatePreview(): void {
    this.renderer.drawPreview(this.selectedOrganism, this.arrowColorValue);
  }

  public update(delta?: number): void {
    const layoutChanged = this.forceLayout.step(delta);

    if (layoutChanged || this.areArrowsDirty()) {
      this.redrawPermanentArrows();
    }
    this.updatePreview();
  }
}
