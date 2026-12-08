import Phaser from "phaser";
import InfoButton from "../entities/infobutton";
import SettingsButton from "../entities/settingsbutton";
import {
  optionsSceneConfig,
  type OptionsSceneConfig,
} from "../config/sceneConfig";

export default class OptionsScene extends Phaser.Scene {
  private config: OptionsSceneConfig;

  constructor(config?: OptionsSceneConfig) {
    const resolvedConfig =
      config && "widthRatio" in config ? config : optionsSceneConfig;
    super(resolvedConfig.key);
    this.config = resolvedConfig;
  }

  preload() {
    this.load.setPath(this.config.assetsPath);
    for (const image of this.config.images) {
      this.load.image(image.key, image.file);
    }
  }

  create() {
    const getBox = (width: number, height: number) => {
      const menuWidth = Math.min(
        width * this.config.widthRatio,
        this.config.maxWidth,
      );
      const menuHeight = Math.min(
        height * this.config.heightRatio,
        this.config.maxHeight,
      );
      return {
        menuWidth,
        menuHeight,
        menuX: (width * this.config.leftMarginRatio) / 2,
        menuY: (height - menuHeight) / this.config.topOffsetDivisor,
      };
    };

    const initW = this.scale?.width ?? this.cameras.main.width;
    const initH = this.scale?.height ?? this.cameras.main.height;
    const initial = getBox(initW, initH);

    const background = this.add.graphics();
    const border = this.add.graphics();

    const infoButton = new InfoButton(
      this,
      initial.menuX + this.config.infoButton.leftOffset,
      initial.menuY + this.config.infoButton.bottomOffset,
    );

    infoButton.on("infoButtonClicked", () => {
      this.scene.stop(this.config.scenes.settings);
      this.scene.launch(this.config.scenes.tutorial);
    });

    const settingsButton = new SettingsButton(
      this,
      initial.menuX + this.config.settingsButton.leftOffset,
      initial.menuY + this.config.settingsButton.bottomOffset,
    );

    settingsButton.on("pointerdown", () => {
      this.scene.stop(this.config.scenes.tutorial);
      this.scene.launch(this.config.scenes.settings);
    });

    const layout = (width: number, height: number) => {
      if (!(width > 0 && height > 0)) return;
      const { menuX, menuY, menuWidth, menuHeight } = getBox(width, height);

      background.clear?.();
      background.fillStyle(
        this.config.backgroundColor,
        this.config.backgroundAlpha,
      );
      background.fillRoundedRect(
        menuX,
        menuY,
        menuWidth,
        menuHeight,
        this.config.cornerRadius,
      );

      border.clear?.();
      border.lineStyle(
        this.config.borderWidth,
        this.config.borderColor,
        this.config.borderAlpha,
      );
      border.strokeRoundedRect(
        menuX,
        menuY,
        menuWidth,
        menuHeight,
        this.config.cornerRadius,
      );

      infoButton.setPosition?.(
        menuX + this.config.infoButton.leftOffset,
        menuY + this.config.infoButton.bottomOffset,
      );
      settingsButton.setPosition?.(
        menuX + this.config.settingsButton.leftOffset,
        menuY + this.config.settingsButton.bottomOffset,
      );
    };

    layout(initW, initH);

    const onResize = ({ width, height }: Phaser.Structs.Size) =>
      layout(width, height);

    if (typeof this.scale?.on === "function") {
      this.scale.on("resize", onResize);
    }

    this.events.once("shutdown", () => {
      this.scale?.off?.("resize", onResize);
      this.scene.stop(this.config.scenes.tutorial);
      this.scene.stop(this.config.scenes.settings);
    });
  }
}
