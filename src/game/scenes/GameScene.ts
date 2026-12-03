import ArrowManager from "../managers/ArrowManager";
import CameraManager from "../managers/CameraManager";
import ConnectionManager from "../managers/ConnectionManager";
import CursorManager from "../managers/CursorManager";
import { gameSceneConfig, type GameSceneConfig } from "../config/sceneConfig";
import { glowConfig } from "../config/glowConfig";
import GlowManager from "../managers/GlowManager";
import HintButton from "../entities/hintbutton";
import { imageConfig } from "../config/imageConfig";
import InteractionManager from "../managers/InteractionManager";
import MenuButton from "../entities/menubutton";
import Organism from "../entities/organism";
import OrganismManager from "../managers/OrganismManager";
import { organisms } from "../data/organisms";
import Phaser from "phaser";
import RandomEventManager from "../managers/RandomEventManager";
import { ScoreManager } from "../managers/ScoreManager";
import type { Connection } from "../types/Connection";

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

    const onLoadError = (file: Phaser.Loader.File) => {
      if (
        !file.key.startsWith("/api/images/") ||
        this.textures.exists(file.key)
      ) {
        return;
      }
      console.warn(`Failed to load organism image: ${file.key}`);
      this.textures.addFlatColor(
        file.key,
        imageConfig.fallbackSize,
        imageConfig.fallbackSize,
        imageConfig.fallbackColor,
        1,
      );
    };

    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, onLoadError);
    this.load.once(Phaser.Loader.Events.COMPLETE, () => {
      this.load.off(Phaser.Loader.Events.FILE_LOAD_ERROR, onLoadError);
    });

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
    //undefined is needed for forceConfig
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
    }

    this.scoreManager.outOfMoney = () => {
      this.randomEventManager.stopRandomEvents();
      this.scene.pause();
      this.scene.launch(this.config.scenes.gameOver);
    };

    this.arrowManager.onGameComplete = () => {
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

    this.events.once("menuClosed", () => {
      this.scene.resume();
      this.time.delayedCall(this.config.secondOrganismSpawnDelayMs, () => {
        // spawns the second organism
        this.arrowManager.spawnNextOrganism();
      });
      this.time.delayedCall(this.config.randomEventSpawnDelayMs, () => {
        this.randomEventManager.startRandomEvents(
          this,
          this.organismManager.getOrganisms(),
          this.arrowManager,
          this.config.randomEventCheckIntervalMs,
          this.config.randomEventChance,
          this.config.randomEventMaxPerGame,
          (organism) => this.removeOrganismWithBrokenTexture(organism),
          (lightningEffects) => this.playLightningAnimation(lightningEffects),
          (organism) => this.setBrokenTexture(organism),
        );
      });
    });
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
    return organism.organismData.id === "acacia"
      ? "broken_acacia_sprite"
      : "broken_sapota_sprite";
  }

  private playLightningAnimation(lightningEffects?: () => void): void {
    if (this.scene.isActive?.("LightningScene")) return;

    this.scene.pause();
    this.scene.launch("LightningScene", { lightningEffects });
    this.scene.bringToTop("LightningScene");
  }

  update() {
    this.cameraManager.update();
    this.arrowManager.update();
  }
}
