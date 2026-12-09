import Phaser from "phaser";
import GlowManager from "../managers/GlowManager";
import Organism from "../entities/organism";
import MenuButton from "../entities/menubutton";
import HintButton from "../entities/hintbutton";
import CameraManager from "../managers/CameraManager";
import ArrowManager from "../managers/ArrowManager";
import OrganismManager from "../managers/OrganismManager";
import InteractionManager from "../managers/InteractionManager";
import ConnectionManager from "../managers/ConnectionManager";
import { ScoreManager } from "../managers/ScoreManager";
import type { Connection } from "../types/Connection";
import CursorManager from "../managers/CursorManager";
import { glowConfig } from "../config/glowConfig";
import { gameSceneConfig, type GameSceneConfig } from "../config/sceneConfig";
import { randomEventsConfig } from "../config/randomEventsConfig";
import RandomEventManager from "../managers/RandomEventManager";
import { organisms } from "../data/organisms";

export default class GameScene extends Phaser.Scene {
  private cameraManager!: CameraManager;
  private uiCamera!: Phaser.Cameras.Scene2D.Camera;

  private arrowManager!: ArrowManager;
  private glowManager!: GlowManager;
  private interactionManager!: InteractionManager;
  private organismManager!: OrganismManager;
  private connectionManager!: ConnectionManager;
  private scoreManager!: ScoreManager;
  private cursorManager!: CursorManager;
  private randomEventManager = new RandomEventManager();
  private randomEventsOn = false;
  private config: GameSceneConfig;

  constructor(config?: GameSceneConfig) {
    const resolvedConfig =
      config && "images" in config ? config : gameSceneConfig;
    super(resolvedConfig.key);
    this.config = resolvedConfig;
  }

  preload() {
    this.load.setPath(this.config.assetsPath);
    for (const image of this.config.images) {
      this.load.image(image.key, image.file);
    }
    if (
      !this.config.images.some((image) => image.key === "broken_amf_sprite")
    ) {
      this.load.image("broken_amf_sprite", "brokenamf.png");
    }

    this.load.setPath();
    const seen = new Set<string>();
    for (const organism of organisms) {
      const url = organism.texture;
      if (
        url?.startsWith("/api/images/") &&
        !seen.has(url) &&
        !this.textures.exists(url)
      ) {
        seen.add(url);
        this.load.image(url, url);
      }
    }
  }

  create() {
    this.cameraManager = new CameraManager(this);
    this.uiCamera = this.cameraManager.getUICamera();
    this.scoreManager = new ScoreManager(this, this.config.startingMoney);
    const centerX = this.cameras.main.centerX;

    const interactions: Connection[] = [];
    const rightConnections: Connection[] = [];
    const organismMap = new Map<string, Organism>();

    this.glowManager = new GlowManager(this, glowConfig);

    this.organismManager = new OrganismManager(
      this,
      this.uiCamera,
      organismMap,
      rightConnections,
      (organism) => this.arrowManager.arrowChecker(organism),
      (organism, amount, initialHP) =>
        this.glowManager.healthChanged(organism, amount, initialHP),
    );
    this.interactionManager = new InteractionManager(
      organismMap,
      interactions,
      (fromId, toId, hpChange) => {
        this.arrowManager.playArrowPulseAnimation(fromId, toId, hpChange);
      },
      {},
      () => this.glowManager.clearAll(),
    );
    this.connectionManager = new ConnectionManager(
      rightConnections,
      interactions,
    );

    this.arrowManager = new ArrowManager(
      this,
      this.uiCamera,
      this.interactionManager,
      this.connectionManager,
      this.organismManager,
      this.scoreManager,
      interactions,
      { centerY: this.scale.height * 0.4 },
    );
    this.cursorManager = new CursorManager(this, this.arrowManager);
    // creates random event spawn command
    if (typeof window !== "undefined") {
      window.spawnRandomEvent = () => {
        this.randomEventManager.triggerRandomEvent(
          this.organismManager.getOrganisms(),
          this.arrowManager,
          (organism) => this.removeOrganismWithBrokenTexture(organism),
          (lightningEffects) => this.playLightningAnimation(lightningEffects),
          (organism) => this.setBrokenTexture(organism),
          (gazelleEffects) => this.playGazelleAnimation(gazelleEffects),
          (squirrelEffects) => this.playSquirrelAnimation(squirrelEffects),
        );
      };
    }

    if (typeof window !== "undefined") {
      window.deleteOne = (id: string) => {
        const organism = this.organismManager.getOrganismMap().get(id);
        if (!organism) {
          console.error("Organism not found", id);
          return;
        }

        this.deleteOrganism(organism);
      };
    }
    if (typeof window !== "undefined") {
      window.lightning = () => {
        this.playLightningAnimation();
      };
      window.squirrel = () => {
        this.playSquirrelAnimation();
      };
      window.gazelle = () => {
        this.playGazelleAnimation();
      };
    }

    this.scoreManager.outOfMoney = () => {
      this.randomEventsOn = false;
      this.randomEventManager.stopRandomEvents();
      this.scene.pause();
      this.scene.launch(this.config.scenes.gameOver);
    };

    this.arrowManager.onGameComplete = () => {
      this.randomEventsOn = false;
      this.randomEventManager.stopRandomEvents();
      this.time.delayedCall(1000, () => {
        this.scene.pause();
        this.scene.launch(this.config.scenes.end, {
          score: this.scoreManager.money,
        });
        this.scene.bringToTop(this.config.scenes.end);
      });
    };

    this.arrowManager.createArrowButtons(centerX, this.config.menuButton.y);
    this.cursorManager.createCursorButton(centerX, this.config.menuButton.y);

    // spawns the first organism on the spawnorder
    this.arrowManager.spawnNextOrganism();

    this.input.on(
      "pointerdown",
      (
        _pointer: Phaser.Input.Pointer,
        currentlyOver: Phaser.GameObjects.GameObject[],
      ) => {
        if (currentlyOver.length === 0) {
          this.arrowManager.clearPreview();
        }
      },
    );

    this.scene.pause();
    this.scene.launch(this.config.scenes.menu);
    this.scene.bringToTop(this.config.scenes.menu);

    const menubutton = new MenuButton(
      this,
      this.config.menuButton.x,
      this.config.menuButton.y,
    );
    this.cameras.main.ignore(menubutton);

    menubutton.on("menuButtonClicked", () => {
      const optionsScene = this.config.scenes.options;

      if (this.scene.isActive(optionsScene)) {
        this.scene.stop(optionsScene);
      } else {
        this.scene.launch(optionsScene);
      }
    });

    const hintbutton = new HintButton(
      this,
      this.scale.width - this.config.hintButton.x,
      this.config.hintButton.y,
    );
    this.cameras.main.ignore(hintbutton);

    hintbutton.on("hintButtonClicked", () => {
      const missing = this.connectionManager.getMissingConnections();
      if (missing.length === 0) return;

      this.scoreManager.loseMoney(this.config.hintCost);

      const hint = missing[0];
      organismMap.get(hint.from)?.highlight();
      organismMap.get(hint.to)?.highlight();
    });

    const menuBaseScale = menubutton.scaleX ?? 1;
    const hintBaseScale = hintbutton.scaleX ?? 1;

    const layoutHUD = (width: number, height: number) => {
      const { hud, menuButton, hintButton } = this.config;
      const compact = width < hud.compactBreakpoint;
      const uiScale = compact ? hud.compactScale : 1;
      const topY = compact ? hud.compactTopY : menuButton.y;
      const menuX = compact ? hud.compactEdgeX : menuButton.x;
      const hintOffsetX = compact ? hud.compactEdgeX : hintButton.x;
      const toolsY = compact ? height - hud.compactToolsBottomOffset : topY;

      menubutton.setScale?.(menuBaseScale * uiScale);
      menubutton.setPosition?.(menuX, topY);
      hintbutton.setScale?.(hintBaseScale * uiScale);
      hintbutton.setPosition?.(width - hintOffsetX, topY);
      this.arrowManager.layoutButtons(
        width / 2,
        toolsY,
        uiScale,
        hud.toolButtonGap,
      );

      if (compact) {
        const menuRight =
          menubutton.getBounds?.().right ??
          menuX + (menubutton.displayWidth ?? 0) / 2;
        const hintLeft =
          hintbutton.getBounds?.().left ??
          width - hintOffsetX - (hintbutton.displayWidth ?? 0) / 2;
        const freeWidth = Math.max(
          0,
          hintLeft - menuRight - hud.scoreSideMargin,
        );
        const scoreScale = Math.max(
          hud.scoreMinScale,
          Math.min(uiScale, freeWidth / hud.scoreReferenceWidth),
        );
        this.scoreManager.setLayout(width / 2, topY, scoreScale, true);
      } else {
        this.scoreManager.resetLayout();
      }
    };

    layoutHUD(this.scale.width, this.scale.height);

    const onResize = (size: Phaser.Structs.Size) => {
      if (size.width > 0 && size.height > 0) {
        layoutHUD(size.width, size.height);
      }
    };

    if (typeof this.scale?.on === "function") {
      this.scale.on("resize", onResize);
      const cleanup = () => {
        this.scale.off?.("resize", onResize);
        this.events.off("shutdown", cleanup);
        this.events.off("destroy", cleanup);
      };
      this.events.once("shutdown", cleanup);
      this.events.once("destroy", cleanup);
    }

    this.events.once("menuClosed", () => {
      this.scene.resume();
      this.time.delayedCall(this.config.secondOrganismSpawnDelayMs, () => {
        // spawns the second organism
        this.arrowManager.spawnNextOrganism();
      });
      this.time.delayedCall(randomEventsConfig.spawnDelayMs, () => {
        this.randomEventsOn = true;

        if (typeof document == "undefined" || !document.hidden) {
          this.startRandomEventTimer();
        }
      });
    });

    const onHidden = () => {
      this.randomEventManager.stopRandomEvents();
    };

    const onVisible = () => {
      if (this.randomEventsOn) {
        this.startRandomEventTimer();
      }
    };

    this.game.events.on(Phaser.Core.Events.HIDDEN, onHidden);
    this.game.events.on(Phaser.Core.Events.VISIBLE, onVisible);

    const cleanup = () => {
      this.game.events.off(Phaser.Core.Events.HIDDEN, onHidden);
      this.game.events.off(Phaser.Core.Events.VISIBLE, onVisible);
      this.randomEventsOn = false;
      this.randomEventManager.stopRandomEvents();
    };

    this.events.once("shutdown", cleanup);
    this.events.once("destroy", cleanup);
  }

  private startRandomEventTimer(): void {
    this.randomEventManager.startRandomEvents(
          this,
          this.organismManager.getOrganisms(),
          this.arrowManager,
          randomEventsConfig.checkIntervalMs,
          randomEventsConfig.spawnChance,
          randomEventsConfig.maxEventsPerGame,
          (organism) => this.removeOrganismWithBrokenTexture(organism),
          (lightningEffects) => this.playLightningAnimation(lightningEffects),
          (organism) => this.setBrokenTexture(organism),
          (gazelleEffects) => this.playGazelleAnimation(gazelleEffects),
          (squirrelEffects) => this.playSquirrelAnimation(squirrelEffects),
        );
  }

  public deleteOrganism(organism: Organism): void {
    if (organism.organismData.id === "acacia") {
      this.arrowManager.removeOrganismFromSpawnOrder("diazotroph");
      const diazotroph = this.organismManager
        .getOrganismMap()
        .get("diazotroph");
      if (diazotroph) {
        this.removeOrganism(diazotroph);
      }
    }

    this.removeOrganism(organism);
    this.arrowManager.checkProgress();
  }

  private removeOrganism(organism: Organism): void {
    this.arrowManager.clearPreview();
    this.arrowManager.deleteArrows(organism);
    this.organismManager.deleteOrganism(organism);
  }

  private removeOrganismWithBrokenTexture(organism: Organism): void {
    const brokenTexture = this.getBrokenTexture(organism);
    const brokenOrganism = this.add.sprite(
      organism.x,
      organism.y,
      brokenTexture,
    );
    brokenOrganism.setScale(organism.scale);
    brokenOrganism.setDepth(organism.depth);
    this.uiCamera.ignore(brokenOrganism);

    this.deleteOrganism(organism);
  }

  private setBrokenTexture(organism: Organism): void {
    organism.setTexture(this.getBrokenTexture(organism));
  }

  private getBrokenTexture(organism: Organism): string {
    if (organism.organismData.id === "acacia") {
      return "broken_acacia_sprite";
    }
    if (organism.organismData.id === "amf") {
      return "broken_amf_sprite";
    }
    return "broken_sapota_sprite";
  }

  private playLightningAnimation(lightningEffects?: () => void): void {
    if (this.scene.isActive?.("LightningScene")) return;

    this.scene.pause();
    this.scene.launch("LightningScene", { lightningEffects });
    this.scene.bringToTop("LightningScene");
  }

  private playSquirrelAnimation(squirrelEffects?: () => void): void {
    if (this.scene.isActive?.("SquirrelScene")) return;

    const amf = this.organismManager.getOrganismMap().get("amf");
    let targetX: number | undefined;
    let targetY: number | undefined;
    let targetRadius: number | undefined;

    if (amf) {
      const cam = this.cameras.main;
      const zoom = cam.zoom ?? 1;
      const viewX = cam.worldView?.x ?? cam.scrollX ?? 0;
      const viewY = cam.worldView?.y ?? cam.scrollY ?? 0;
      targetX = (amf.x - viewX) * zoom;
      targetY = (amf.y - viewY) * zoom;
      if (typeof amf.displayWidth === "number" && amf.displayWidth > 0) {
        targetRadius = amf.displayWidth * zoom * 0.5;
      }
    }

    const onSquirrelEat = () => {
      if (amf) {
        this.setBrokenTexture(amf);
      }
      squirrelEffects?.();
    };

    this.scene.pause();
    this.scene.launch("SquirrelScene", {
      squirrelEffects: onSquirrelEat,
      targetX,
      targetY,
      targetRadius,
    });
    this.scene.bringToTop("SquirrelScene");
  }

  private playGazelleAnimation(gazelleEffects?: () => void): void {
    if (this.scene.isActive?.("GazelleScene")) return;

    const amf = this.organismManager.getOrganismMap().get("amf");
    if (!amf) {
      console.error("no amf");
      return;
    }

    const camera = this.cameras.main;
    const zoom = camera.zoom ?? 1;
    const viewX = camera.worldView?.x ?? camera.scrollX ?? 0;
    const viewY = camera.worldView?.y ?? camera.scrollY ?? 0;
    const targetX = (amf.x - viewX) * zoom;
    const targetY = (amf.y - viewY) * zoom;
    const targetRadius =
      typeof amf.displayWidth === "number" && amf.displayWidth > 0
        ? amf.displayWidth * zoom * 0.5
        : undefined;

    this.scene.pause();
    this.scene.launch("GazelleScene", {
      gazelleEffects,
      targetX,
      targetY,
      targetRadius,
      returnSceneKey: this.config.key,
    });
    this.scene.bringToTop("GazelleScene");
  }

  update(_time: number, delta: number) { 
    this.cameraManager.update();
    this.arrowManager.update(delta);
  }
}
