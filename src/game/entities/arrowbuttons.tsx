import Phaser from "phaser";
import BaseButtonContainer from "./basebuttoncontainer";
import { arrowButtonUIConfig, type ArrowButtonUIConfig } from "../config";

export default class ArrowButton extends BaseButtonContainer {
  private selected = false;
  private config: ArrowButtonUIConfig;
  private backgroundColor: number;
  private background: Phaser.GameObjects.Graphics;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    backgroundColor: number,
    config: ArrowButtonUIConfig = arrowButtonUIConfig,
  ) {
    super(
      scene,
      x,
      y,
      config.clickEvent,
      config.width,
      config.height,
      config.cornerRadius,
    );
    this.config = config;
    this.backgroundColor = backgroundColor;

    const radius = Math.min(this.buttonWidth, this.buttonHeight) / 2;

    this.background = scene.add.graphics();
    this.drawBackground(config.defaultAlpha);

    const border = scene.add.graphics();
    border.lineStyle(
      config.borderWidth,
      config.borderColor,
      config.borderAlpha,
    );
    border.strokeCircle(0, 0, radius);

    const arrow = scene.add.graphics();
    arrow.lineStyle(3, config.arrowColor, 1);
    arrow.lineBetween(-13, 0, 12, 0);
    arrow.beginPath();
    arrow.moveTo(3, -9);
    arrow.lineTo(12, 0);
    arrow.lineTo(3, 9);
    arrow.strokePath();
    arrow.setRotation(Phaser.Math.DegToRad(-60));

    this.add([this.background, border, arrow]);

    this.on("pointerover", () => {
      this.drawBackground(this.config.hoverAlpha);
    });

    this.on("pointerout", () => {
      this.drawBackground(
        this.selected ? this.config.selectedAlpha : this.config.defaultAlpha,
      );
    });
  }

  private drawBackground(alpha: number): void {
    const radius = Math.min(this.buttonWidth, this.buttonHeight) / 2;
    this.background.clear();
    this.background.fillStyle(this.backgroundColor, alpha);
    this.background.fillCircle(0, 0, radius);
  }

  public setSelected(selected: boolean): void {
    this.selected = selected;
    this.drawBackground(
      selected ? this.config.selectedAlpha : this.config.defaultAlpha,
    );
  }
}
