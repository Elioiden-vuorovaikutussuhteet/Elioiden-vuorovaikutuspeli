import Phaser from "phaser";
import CloseButton from "../entities/closebutton";
import { closeButtonUIConfig } from "../config/buttonConfig";
import { endSceneConfig, type EndSceneConfig } from "../config/sceneConfig";

interface EndSceneData {
  score?: number;
}

export default class EndScene extends Phaser.Scene {
  private config: EndSceneConfig;
  private finalScore = 0;

  constructor(config?: EndSceneConfig) {
    const resolvedConfig =
      config && "restartSceneKey" in config ? config : endSceneConfig;
    super(resolvedConfig.key);
    this.config = resolvedConfig;
  }

  init(data?: EndSceneData) {
    this.finalScore = data?.score ?? 0;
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

    const { titleText, messageText, scoreText, closeButton, retryButton } =
      this.config;

    this.add
      .text(centerX, centerY + titleText.offsetY, titleText.label, {
        fontFamily: titleText.fontFamily,
        fontSize: titleText.fontSize,
        fontStyle: titleText.fontStyle,
        color: titleText.color,
      })
      .setOrigin(titleText.origin);

    this.add
      .text(centerX, centerY + messageText.offsetY, messageText.label, {
        fontFamily: messageText.fontFamily,
        fontSize: messageText.fontSize,
        fontStyle: messageText.fontStyle,
        color: messageText.color,
        wordWrap: { width: width * messageText.wordWrapWidthRatio },
        align: "center",
      })
      .setOrigin(messageText.origin);

    this.add
      .text(
        centerX,
        centerY + scoreText.offsetY,
        `${scoreText.labelPrefix}${this.finalScore}`,
        {
          fontFamily: scoreText.fontFamily,
          fontSize: scoreText.fontSize,
          fontStyle: scoreText.fontStyle,
          color: scoreText.color,
        },
      )
      .setOrigin(scoreText.origin);

    const backButton = new CloseButton(
      this,
      centerX + closeButton.offsetX,
      centerY + closeButton.offsetY,
      closeButton.label,
      { ...closeButtonUIConfig, width: closeButton.width },
    );

    backButton.on(closeButtonUIConfig.clickEvent, () => {
      this.scene.stop();
      this.scene.resume(this.config.restartSceneKey);
    });

    const restartButton = new CloseButton(
      this,
      centerX + retryButton.offsetX,
      centerY + retryButton.offsetY,
      retryButton.label,
      { ...closeButtonUIConfig, width: retryButton.width },
    );

    restartButton.on(closeButtonUIConfig.clickEvent, () => {
      this.scene.stop();
      for (const sceneKey of this.config.scenesToStop) {
        this.scene.stop(sceneKey);
      }
      this.scene.start(this.config.restartSceneKey);
    });
  }
}
