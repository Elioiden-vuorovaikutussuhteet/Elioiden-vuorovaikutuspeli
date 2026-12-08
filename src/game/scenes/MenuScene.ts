import Phaser from "phaser";
import { menuSceneConfig, type MenuSceneConfig } from "../config/sceneConfig";
import { bindOverlayResize } from "../utils/overlayResize";

export default class MenuScene extends Phaser.Scene {
  private config: MenuSceneConfig;

  constructor(config?: MenuSceneConfig) {
    const resolvedConfig =
      config && "targetSceneKey" in config ? config : menuSceneConfig;
    super(resolvedConfig.key);
    this.config = resolvedConfig;
  }

  preload() {
    this.load.setPath("assets");
    this.load.image("title", "title.png");
  }

  create() {
    const centerX = this.cameras.main.centerX;
    const centerY = this.cameras.main.centerY;

    const { width, height, cornerRadius } = this.config;
    const x = centerX - width / 2;
    const y = centerY - height / 2;

    const background = this.add.graphics();
    background.fillStyle(
      this.config.backgroundColor,
      this.config.backgroundAlpha,
    );
    background.fillRoundedRect(x, y, width, height, cornerRadius);

    const border = this.add.graphics();
    border.lineStyle(
      this.config.borderWidth,
      this.config.borderColor,
      this.config.borderAlpha,
    );
    border.strokeRoundedRect(x, y, width, height, cornerRadius);

    const customTitle = this.config.title.trim();
    if (customTitle) {
      this.add
        .text(centerX, centerY - 40, customTitle, {
          fontFamily: this.config.text.fontFamily,
          fontSize: "36px",
          fontStyle: "bold",
          color: this.config.text.color,
          wordWrap: { width: width * 0.9 },
          align: "center",
        })
        .setOrigin(0.5);
    } else {
      const title = this.add
        .image(centerX, centerY - 40, "title")
        .setOrigin(0.5);

      const maxTitleWidth = width * 0.9;
      if (title.width > maxTitleWidth) {
        title.setScale(maxTitleWidth / title.width);
      }
    }

    this.add
      .text(centerX, centerY + 70, this.config.text.label, {
        fontFamily: this.config.text.fontFamily,
        fontSize: this.config.text.fontSize,
        fontStyle: this.config.text.fontStyle,
        color: this.config.text.color,
      })
      .setOrigin(this.config.text.origin);

    const menuButton = this.add
      .zone(centerX, centerY, width, height)
      .setInteractive();

    menuButton.on("pointerdown", () => {
      this.scene.stop();
      this.scene
        .get(this.config.targetSceneKey)
        .events.emit(this.config.closeEvent);
    });

    bindOverlayResize(this, this.config.width, this.config.height);
  }
}
