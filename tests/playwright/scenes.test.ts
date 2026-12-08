import { expect, test, type Page } from "@playwright/test";

type SceneData = Record<string, number | string>;

type GameRuntime = {
  scene: {
    scene: {
      isActive: (key: string) => boolean;
      isPaused: (key: string) => boolean;
      launch: (key: string, data?: SceneData) => void;
    };
  };
};

const scenes: {
  key: string;
  data?: SceneData;
  startsAutomatically?: boolean;
  startsPaused?: boolean;
}[] = [
  { key: "GameScene", startsAutomatically: true, startsPaused: true },
  { key: "MenuScene", startsAutomatically: true },
  { key: "TutorialScene" },
  { key: "PopupScene", data: { textId: "acacia-amf" } },
  { key: "GameOverScene" },
  { key: "EndScene", data: { score: 1000 } },
  { key: "OptionsScene" },
  { key: "SettingsScene" },
  { key: "LightningScene" },
  { key: "OrganismInfoScene", data: { organismId: "acacia" } },
];

let errors: string[] = [];

async function openGame(page: Page) {
  await page.goto("/");

  const canvas = page.locator("#root canvas").last();
  await expect(canvas).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          Boolean(
            (window as Window & { arrowManager?: GameRuntime }).arrowManager,
          ),
      ),
    )
    .toBe(true);
}

test.beforeEach(async ({ page }) => {
  const supportsWebGL = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl") || canvas.getContext("webgl2"));
  });
  test.skip(
    !supportsWebGL,
    "Phaser glow filters require WebGL in this browser environment",
  );

  errors = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console.error: ${message.text()}`);
  });

  await page.route("**/api/configs", (route) => route.fulfill({ json: {} }));
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

for (const scene of scenes) {
  test(`${scene.key} starts without browser errors`, async ({ page }) => {
    await openGame(page);

    if (!scene.startsAutomatically) {
      await page.evaluate(
        ({ key, data }) => {
          const sceneManager = (
            window as Window & { arrowManager?: GameRuntime }
          ).arrowManager?.scene.scene;

          if (!sceneManager) throw new Error("Game scene manager is unavailable");
          sceneManager.launch(key, data);
        },
        { key: scene.key, data: scene.data },
      );
    }

    await expect
      .poll(() =>
        page.evaluate(
          ({ key, startsPaused }) => {
            const sceneManager = (
              window as Window & { arrowManager?: GameRuntime }
            ).arrowManager?.scene.scene;

            if (!sceneManager) return false;
            return startsPaused
              ? sceneManager.isPaused(key)
              : sceneManager.isActive(key);
          },
          { key: scene.key, startsPaused: scene.startsPaused },
        ),
      )
      .toBe(true);
  });
}
