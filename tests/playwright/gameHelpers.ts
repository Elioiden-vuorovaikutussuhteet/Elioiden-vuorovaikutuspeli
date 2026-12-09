import { resolve } from "node:path";
import type { Page } from "@playwright/test";

type GameObjectRuntime = {
  getBounds?: () => { x: number; y: number; width: number; height: number };
  input?: object | null;
  list?: { text?: string }[];
  texture?: { key: string };
  type?: string;
};

type GameRuntime = {
  scene: {
    scene: {
      get: (key: string) => { children: { list: GameObjectRuntime[] } };
    };
  };
};

export type SceneObjectSelector =
  | { type: string }
  | { textureKey: string }
  | { text: string };

export async function routeCISafeArrowButtonTextures(page: Page) {
  if (!process.env.CI) return;

  // Keep CI focused on button input behavior; local runs still load the original images.
  const fallbackImage = resolve(
    process.cwd(),
    "public",
    "assets",
    "menubutton.png",
  );

  for (const texture of ["greenbutton", "redbutton"]) {
    await page.route(`**/assets/${texture}.png`, (route) =>
      route.fulfill({ path: fallbackImage }),
    );
  }
}

export async function clickGameAt(page: Page, x: number, y: number) {
  const canvas = page.locator("#root canvas").last();
  const bounds = await canvas.boundingBox();
  const viewport = page.viewportSize();

  if (!bounds || !viewport) {
    throw new Error("Game canvas or viewport is unavailable");
  }

  await page.mouse.click(
    bounds.x + (x * bounds.width) / viewport.width,
    bounds.y + (y * bounds.height) / viewport.height,
  );
}

export async function clickSceneObject(
  page: Page,
  sceneKey: string,
  selector: SceneObjectSelector,
) {
  const point = await page.evaluate(
    ({ sceneKey, selector }) => {
      const sceneManager = (
        window as Window & { arrowManager?: GameRuntime }
      ).arrowManager?.scene.scene;
      const scene = sceneManager?.get(sceneKey);
      const target = scene?.children.list.find((object) => {
        if (!object.input) return false;
        if ("type" in selector) return object.type === selector.type;
        if ("textureKey" in selector) {
          return object.texture?.key === selector.textureKey;
        }
        return object.list?.some((child) => child.text === selector.text);
      });
      const bounds = target?.getBounds?.();

      if (!bounds) {
        throw new Error(`Interactive object not found in ${sceneKey}`);
      }

      return {
        x: bounds.x + bounds.width / 2,
        y: bounds.y + bounds.height / 2,
      };
    },
    { sceneKey, selector },
  );

  await clickGameAt(page, point.x, point.y);
}

export async function refreshCanvasBounds(page: Page) {
  const viewport = page.viewportSize();
  if (!viewport) throw new Error("Browser viewport size is unavailable");

  await page.setViewportSize({ ...viewport, width: viewport.width - 1 });
  await page.setViewportSize(viewport);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
}
