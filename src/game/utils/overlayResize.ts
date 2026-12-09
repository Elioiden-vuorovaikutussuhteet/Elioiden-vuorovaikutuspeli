import type Phaser from "phaser";

export function bindOverlayResize(
  scene: Phaser.Scene,
  boxWidth: number,
  boxHeight: number,
  margin = 16,
): void {
  const cam = scene.cameras?.main;
  if (!cam) return;

  const { centerX, centerY } = cam;

  const fit = (w: number, h: number) => {
    if (!(w > 0 && h > 0)) return;
    const zoom = Math.min(
      1,
      (w - margin * 2) / boxWidth,
      (h - margin * 2) / boxHeight,
    );
    cam.setZoom?.(Math.max(0.25, zoom));
    cam.centerOn?.(centerX, centerY);
  };

  fit(scene.scale?.width ?? cam.width, scene.scale?.height ?? cam.height);

  if (typeof scene.scale?.on !== "function") return;
  const onResize = ({ width, height }: Phaser.Structs.Size) =>
    fit(width, height);

  scene.scale.on("resize", onResize);
  scene.events?.once?.("shutdown", () => scene.scale.off?.("resize", onResize));
}