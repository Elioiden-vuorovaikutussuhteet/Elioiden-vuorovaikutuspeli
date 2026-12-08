import Phaser from "phaser";
import CloseButton from "../entities/closebutton";
import {
  optionsSceneConfig,
  tutorialSceneConfig,
  type TutorialSceneConfig,
} from "../config/sceneConfig";

export default class TutorialScene extends Phaser.Scene {
  private config: TutorialSceneConfig;

  constructor(config?: TutorialSceneConfig) {
    const resolvedConfig =
      config && "widthRatio" in config ? config : tutorialSceneConfig;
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
      const optionsHeight = Math.min(
        height * optionsSceneConfig.heightRatio,
        optionsSceneConfig.maxHeight,
      );
      const optionsY =
        (height - optionsHeight) / optionsSceneConfig.topOffsetDivisor;
      const minTopY = optionsY + optionsHeight + 20;
      const bottomMargin = 20;

      const menuWidth = Math.min(
        width * this.config.widthRatio,
        this.config.maxWidth,
      );
      const menuHeight = Math.max(
        0,
        Math.min(
          height * this.config.heightRatio,
          this.config.maxHeight,
          height - minTopY - bottomMargin,
        ),
      );

      return {
        menuWidth,
        menuHeight,
        menuX: (width * this.config.leftMarginRatio) / 2,
        menuY: Math.max(
          minTopY,
          (height - menuHeight) / this.config.topOffsetDivisor,
        ),
      };
    };

    const initW = this.scale?.width ?? this.cameras.main.width;
    const initH = this.scale?.height ?? this.cameras.main.height;
    const initial = getBox(initW, initH);

    const background = this.add.graphics();
    const border = this.add.graphics();

    const initialFontSize = Math.max(
      this.config.text.minFontSize,
      Math.min(
        initW * this.config.text.fontSizeRatio,
        this.config.text.maxFontSize,
      ),
    );

    const tutorialText = this.add
      .text(
        initial.menuX + initial.menuWidth / 2,
        initial.menuY + initial.menuHeight * this.config.text.topOffsetRatio,
        this.config.text.content,
        {
          fontFamily: this.config.text.fontFamily,
          fontSize: `${initialFontSize}px`,
          fontStyle: this.config.text.fontStyle,
          color: this.config.text.color,
          wordWrap: {
            width: initial.menuWidth * this.config.text.wordWrapWidthRatio,
          },
          align: this.config.text.align,
        },
      )
      .setOrigin(this.config.text.originX, this.config.text.originY);

    const closeButton = new CloseButton(
      this,
      initial.menuX + initial.menuWidth / 2,
      initial.menuY + initial.menuHeight - this.config.closeButton.bottomOffset,
    );

    closeButton.on(this.config.closeButton.event, () => {
      this.scene.stop();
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

      const fontSize = Math.max(
        this.config.text.minFontSize,
        Math.min(
          width * this.config.text.fontSizeRatio,
          this.config.text.maxFontSize,
        ),
      );
      tutorialText.setFontSize?.(`${fontSize}px`);
      tutorialText.setWordWrapWidth?.(
        menuWidth * this.config.text.wordWrapWidthRatio,
      );
      tutorialText.setPosition?.(
        menuX + menuWidth / 2,
        menuY + menuHeight * this.config.text.topOffsetRatio,
      );

      closeButton.setPosition?.(
        menuX + menuWidth / 2,
        menuY + menuHeight - this.config.closeButton.bottomOffset,
      );
    };

    layout(initW, initH);

    const onResize = ({ width, height }: Phaser.Structs.Size) =>
      layout(width, height);

    if (typeof this.scale?.on === "function") {
      this.scale.on("resize", onResize);
      this.events?.once?.("shutdown", () =>
        this.scale.off?.("resize", onResize),
      );
    }
  }
}