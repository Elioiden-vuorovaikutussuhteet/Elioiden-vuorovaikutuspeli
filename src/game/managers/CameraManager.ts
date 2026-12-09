import Phaser from "phaser";
import { cameraConfig, forceConfig } from "../config";

export { cameraConfig };

export default class CameraManager {
  private scene: Phaser.Scene;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private uiCamera!: Phaser.Cameras.Scene2D.Camera;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.cursors = this.scene.input.keyboard!.createCursorKeys();

    this.setupCameras(this.scene.cameras);
    this.setupResize();
    this.setupCameraZoom(this.scene.cameras.main);
    this.setupCameraDrag(this.scene.cameras.main);
  }

  private getFitZoom(width: number, height: number): number {
    return Math.min(
      width / forceConfig.worldWidth,
      height / forceConfig.worldHeight,
    );
  }

  private setupCameras(cameras: Phaser.Cameras.Scene2D.CameraManager) {
    const cam = cameras.main;
    const screenW = cam.width;
    const screenH = cam.height;

    this.updateBounds(screenW, screenH);
    cam.setZoom(this.getFitZoom(screenW, screenH));
    cam.centerOn(screenW / 2, screenH / 2);

    this.uiCamera = cameras.add(0, 0, screenW, screenH);
    this.uiCamera.setScroll(0, 0);
    this.uiCamera.setZoom(1);
  }

  private updateBounds(width: number, height: number) {
    const fitZoom = this.getFitZoom(width, height);
    const boundW = Math.max(
      width / fitZoom,
      forceConfig.worldWidth,
      cameraConfig.MIN_WORLD_WIDTH,
    );
    const boundH = Math.max(
      height / fitZoom,
      forceConfig.worldHeight,
      cameraConfig.MIN_WORLD_HEIGHT,
    );

    this.scene.cameras.main.setBounds(
      forceConfig.worldWidth / 2 - boundW * 1.5,
      forceConfig.worldHeight / 2 - boundH * 1.5,
      boundW * 3,
      boundH * 3,
    );
  }

  private setupResize() {
    const scale = this.scene.scale;
    if (typeof scale?.on !== "function") return;
    
    const cam = this.scene.cameras.main;
    let prevW = cam.width;
    let prevH = cam.height;
    let prevFit = this.getFitZoom(prevW, prevH);

    const onResize = (gameSize: Phaser.Structs.Size) => {
      if (gameSize.width <= 0 || gameSize.height <= 0) return;
      const nextFit = this.getFitZoom(gameSize.width, gameSize.height);
      this.updateBounds(gameSize.width, gameSize.height);
      cam.setZoom(cam.zoom * (nextFit / prevFit));
      cam.scrollX += (prevW - gameSize.width) / 2;
      cam.scrollY += (prevH - gameSize.height) / 2;
      prevW = gameSize.width;
      prevH = gameSize.height;
      prevFit = nextFit;
      this.uiCamera.setSize(gameSize.width, gameSize.height);
    };

    const cleanup = () => {
      this.scene.scale.off("resize", onResize);
      this.scene.events.off("shutdown", cleanup);
      this.scene.events.off("destroy", cleanup);
    };

    this.scene.scale.on("resize", onResize);
    this.scene.events.once("shutdown", cleanup);
    this.scene.events.once("destroy", cleanup);
  }

  private zoomAt(
    cam: Phaser.Cameras.Scene2D.Camera,
    x: number,
    y: number,
    targetZoom: number,
  ) {
    const minZoom = Math.min(
      cameraConfig.minZoom,
      this.getFitZoom(cam.width, cam.height),
    );
    const newZoom = Phaser.Math.Clamp(
      targetZoom,
      minZoom,
      cameraConfig.maxZoom,
    );
    if (newZoom === cam.zoom) return;

    const zoomDelta = 1 / cam.zoom - 1 / newZoom;
    cam.scrollX += (x - cam.width / 2) * zoomDelta;
    cam.scrollY += (y - cam.height / 2) * zoomDelta;
    cam.zoom = newZoom;
  }

  private setupCameraZoom(cam: Phaser.Cameras.Scene2D.Camera) {
    this.scene.input.on(
      "wheel",
      (
        pointer: Phaser.Input.Pointer,
        _go: unknown[],
        _dx: number,
        dy: number,
      ) => {
        const factor =
          dy < 0 ? cameraConfig.zoomInFactor : cameraConfig.zoomOutFactor;
        this.zoomAt(cam, pointer.x, pointer.y, cam.zoom * factor);
      },
    );
  }

  private setupCameraDrag(cam: Phaser.Cameras.Scene2D.Camera) {
    this.scene.input.mouse?.disableContextMenu();
    if (!this.scene.input.pointer2) {
      this.scene.input.addPointer?.(1);
    }

    const touches = new Map<
      number,
      { pointer: Phaser.Input.Pointer; canPan: boolean }
    >();
    let mouseDragId: number | null = null;
    let lastX = 0;
    let lastY = 0;
    let lastPinchDist = 0;

    const pinchDistance = () => {
      const [a, b] = touches.values();
      return a && b
        ? Phaser.Math.Distance.Between(
            a.pointer.x,
            a.pointer.y,
            b.pointer.x,
            b.pointer.y,
          )
        : 0;
    };

    this.scene.input.on(
      "pointerdown",
      (
        pointer: Phaser.Input.Pointer,
        currentlyOver?: Phaser.GameObjects.GameObject[],
      ) => {
        if (pointer.rightButtonDown()) {
          mouseDragId = pointer.id;
          lastX = pointer.x;
          lastY = pointer.y;
        } else if (pointer.wasTouch && touches.size < 2) {
          touches.set(pointer.id, {
            pointer,
            canPan: (currentlyOver?.length ?? 0) === 0,
          });
          lastPinchDist = pinchDistance();
          lastX = pointer.x;
          lastY = pointer.y;
        }
      },
    );

    const stopDrag = (pointer: Phaser.Input.Pointer) => {
      if (pointer.id === mouseDragId && pointer.rightButtonReleased()) {
        mouseDragId = null;
      }
      if (touches.delete(pointer.id)) {
        lastPinchDist = 0;
        const [remaining] = touches.values();
        if (remaining) {
          lastX = remaining.pointer.x;
          lastY = remaining.pointer.y;
        }
      }
    };

    this.scene.input.on("pointerup", stopDrag);
    this.scene.input.on("pointerupoutside", stopDrag);

    this.scene.input.on("pointermove", (pointer: Phaser.Input.Pointer) => {
      const entry = touches.get(pointer.id);
      if (entry) entry.pointer = pointer;

      if (touches.size === 2 && entry) {
        const [a, b] = touches.values();
        const dist = pinchDistance();
        if (a && b && lastPinchDist > 0 && dist > 0) {
          this.zoomAt(
            cam,
            (a.pointer.x + b.pointer.x) / 2,
            (a.pointer.y + b.pointer.y) / 2,
            cam.zoom * (dist / lastPinchDist),
          );
        }
        lastPinchDist = dist;
        return;
      }

      const isSingleTouchPan = touches.size === 1 && entry?.canPan;
      if (pointer.id !== mouseDragId && !isSingleTouchPan) return;

      cam.scrollX -= (pointer.x - lastX) / cam.zoom;
      cam.scrollY -= (pointer.y - lastY) / cam.zoom;
      lastX = pointer.x;
      lastY = pointer.y;
    });
  }

  private updateCamera(cam: Phaser.Cameras.Scene2D.Camera) {
    if (this.cursors.left.isDown) {
      cam.scrollX -= cameraConfig.speed;
    } else if (this.cursors.right.isDown) {
      cam.scrollX += cameraConfig.speed;
    }

    if (this.cursors.up.isDown) {
      cam.scrollY -= cameraConfig.speed;
    } else if (this.cursors.down.isDown) {
      cam.scrollY += cameraConfig.speed;
    }
  }

  update() {
    this.updateCamera(this.scene.cameras.main);
  }

  getUICamera() {
    return this.uiCamera;
  }
}
