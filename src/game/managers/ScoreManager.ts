import Phaser from "phaser";

import { scoreConfig, type ScoreConfig } from "../config/scoreConfig";

export class ScoreManager {
  private scene: Phaser.Scene;
  public money: number;
  private moneyText: Phaser.GameObjects.Text;
  private coinIcon?: Phaser.GameObjects.Image;
  public outOfMoney?: () => void;
  private config: ScoreConfig;
  private uiScale = 1;
  private layoutAnchor?: { x: number; y: number; centered: boolean };

  constructor(
    scene: Phaser.Scene,
    startingMoney: number,
    config: ScoreConfig = scoreConfig,
  ) {
    this.scene = scene;
    this.money = startingMoney;
    this.config = config;

    const scoreX = (scene.scale?.width ?? 800) - this.config.textX;

    this.moneyText = scene.add.text(
      scoreX,
      this.config.textY,
      this.money.toString(),
      {
        fontSize: this.config.fontSize,
        color: this.config.fontColor,
        fontStyle: this.config.fontStyle,
      },
    );

    this.scene.cameras.main.ignore(this.moneyText);

    const coinIcon = scene.add.image?.(
      scoreX,
      this.config.textY + this.config.coin.yOffset,
      this.config.coin.texture,
    );

    if (coinIcon) {
      this.coinIcon = coinIcon;
      this.coinIcon.setOrigin?.(
        this.config.coin.originX,
        this.config.coin.originY,
      );
      this.coinIcon.setScale?.(this.config.coin.scale);

      this.updateCoinPosition();
      this.scene.cameras.main.ignore(this.coinIcon);
    }
  }

  setLayout(x: number, y: number, uiScale = 1, centered = true): void {
    this.uiScale = uiScale;
    this.layoutAnchor = { x, y, centered };
    this.moneyText.setScale?.(uiScale);
    this.coinIcon?.setScale?.(this.config.coin.scale * uiScale);
    this.updateCoinPosition();
  }

  resetLayout(): void {
    this.uiScale = 1;
    this.layoutAnchor = undefined;
    this.moneyText.setScale?.(1);
    this.coinIcon?.setScale?.(this.config.coin.scale);

    const scoreX = (this.scene.scale?.width ?? 800) - this.config.textX;
    this.moneyText.setPosition?.(scoreX, this.config.textY);
    this.updateCoinPosition(scoreX, this.config.textY);
  }

  getMoney(): void {
    this.money += this.config.gainAmount;
    this.updateText();
    this.showMoneyChange(this.config.gainAmount);
  }

  loseMoney(amount = this.config.defaultLoseAmount): void {
    this.money -= amount;

    if (this.money <= this.config.minMoney) {
      this.money = this.config.minMoney;
      this.outOfMoney?.();
    }

    this.updateText();
    this.showMoneyChange(-amount);
  }

  private showMoneyChange(amount: number): void {
    if (typeof this.scene.tweens?.add !== "function") return;

    const isGain = amount > this.config.change.gainThreshold;

    const scoreX =
      this.moneyText.x ?? (this.scene.scale?.width ?? 800) - this.config.textX;
    const scoreY = this.moneyText.y ?? this.config.textY;

    const changeText = this.scene.add.text(
      scoreX + this.config.change.xOffset * this.uiScale,
      scoreY + this.config.change.startYOffset * this.uiScale,
      isGain
        ? `${this.config.change.positivePrefix}${amount}`
        : String(amount),
      {
        fontSize: this.config.change.fontSize,
        color: isGain
          ? this.config.change.gainColor
          : this.config.change.lossColor,
        fontStyle: this.config.change.fontStyle,
      },
    );

    changeText.setScale?.(this.uiScale);
    this.scene.cameras.main.ignore(changeText);

    this.scene.tweens.add({
      targets: changeText,
      y:
        scoreY +
        (isGain
          ? this.config.change.gainEndYOffset
          : this.config.change.lossEndYOffset) *
          this.uiScale,
      alpha: this.config.change.endAlpha,
      duration: this.config.change.duration,
      ease: this.config.change.ease,
      onComplete: () => changeText.destroy(),
    });
  }

  private updateCoinPosition(
    x = this.moneyText.x,
    y = this.moneyText.y ?? this.config.textY,
  ): void {
    const textW =
      this.moneyText.displayWidth ??
      (this.moneyText.width ?? this.config.coin.fallbackTextWidth) *
        this.uiScale;
    const gap = this.config.coin.gap * this.uiScale;

    let baseX = x;
    let baseY = y;

    if (this.layoutAnchor) {
      if (this.layoutAnchor.centered) {
        const coinW = this.coinIcon
          ? (this.coinIcon.displayWidth ??
            (this.coinIcon.width ?? 0) * this.config.coin.scale * this.uiScale)
          : 0;
        const totalW =
          textW +
          (this.coinIcon ? gap + coinW * (1 - this.config.coin.originX) : 0);
        const textH =
          this.moneyText.displayHeight ??
          (this.moneyText.height ?? 0) * this.uiScale;

        baseX = this.layoutAnchor.x - totalW / 2;
        baseY = this.layoutAnchor.y - textH / 2;
      } else {
        baseX = this.layoutAnchor.x;
        baseY = this.layoutAnchor.y;
      }
      this.moneyText.setPosition?.(baseX, baseY);
    }

    this.coinIcon?.setX(baseX + textW + gap);
    this.coinIcon?.setY?.(baseY + this.config.coin.yOffset * this.uiScale);
  }

  private updateText(): void {
    this.moneyText.setText(this.money.toString());
    this.updateCoinPosition();
  }
}