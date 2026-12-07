import Phaser from "phaser";
import CarcassRandomEvent from "../animations/carcass";
import CarcassAnimation from "../animations/carcassAnimations";
import type GameScene from "./GameScene";
import type Organism from "../entities/organism";


export default class CarcassScene extends Phaser.Scene {
  private gameScene!: GameScene;
  private camera!: Phaser.Cameras.Scene2D.Camera;
  private uiCamera!: Phaser.Cameras.Scene2D.Camera;
  private getOrganism!: (id: string) => Organism | undefined;
  private assetsPath = "assets";

  constructor() {
    super("CarcassScene");
  }

    init(data: {
      gameScene: GameScene;
    camera: Phaser.Cameras.Scene2D.Camera;
    uiCamera: Phaser.Cameras.Scene2D.Camera;
    getOrganism: (id: string) => Organism | undefined;
    assetsPath: string;
  }): void {
    this.gameScene = data.gameScene;
    this.assetsPath = data.assetsPath;
    this.camera = data.camera;
    this.uiCamera = data.uiCamera;
    this.getOrganism = data.getOrganism;
  }


  preload(): void {
    this.load.setPath(this.assetsPath);
    this.load.spritesheet("carcass-run", "carcass.png", {
      frameWidth: 2048,
      frameHeight: 1536,
    });
    this.load.spritesheet("carcass-fall", "carcass_fall.png", {
      frameWidth: 375,
      frameHeight: 500,
    });
  }

  create(): void {
    this.scene.setVisible(false);
    CarcassAnimation.create(this);

    if (typeof window !== "undefined") {
      window.carcassRandomEvent = () => {
        const amf = this.getOrganism("amf");
        if (!amf) {
          console.error("no amf");
          return;
        }

        const scale = 0.20;
        const halfWidth = (2048 * scale) / 2;
        const carcass = new CarcassRandomEvent(
          this.gameScene,
          this.camera.worldView.x - halfWidth,
          amf.y,
        );
        carcass.setScale(scale).setDepth(5);
        this.uiCamera.ignore(carcass);

        void carcass
          .runTo(amf.x, amf.y)
          .then(() => carcass.reachTarget());
      };
    }
  }
}