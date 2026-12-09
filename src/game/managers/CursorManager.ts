import Phaser from "phaser";
import cursorbutton from "../entities/cursorbutton";
import ArrowManager from "./ArrowManager";


export default class CursorManager {
  private readonly scene: Phaser.Scene;
  private readonly arrowManager: ArrowManager;

  constructor(scene: Phaser.Scene, arrowManager: ArrowManager) {
    this.scene = scene;
    this.arrowManager = arrowManager;
  }

  public createCursorButton(centerX: number, topY = 40): void {
    const cursorButton = new cursorbutton(
      this.scene,
      centerX,
      topY,
      "cursor",
    );

    this.scene.cameras.main.ignore(cursorButton);
    this.arrowManager.setCursorButton(cursorButton);
    this.arrowManager.layoutButtons(centerX, topY)

    cursorButton.on("cursorButtonClicked", () => {
      this.arrowManager.setCursorMode(true);
    });
  }
}