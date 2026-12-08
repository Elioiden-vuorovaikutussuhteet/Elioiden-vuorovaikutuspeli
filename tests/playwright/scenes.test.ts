import { expect, test, type Page } from "@playwright/test";
import { spawnOrder } from "../../src/game/config/spawnOrderConfig";
import { gameSceneConfig } from "../../src/game/config/sceneConfig";
import { getRelation } from "../../src/game/services/RelationsService";
import {
  clickGameAt,
  clickSceneObject,
  refreshCanvasBounds,
  routeCISafeArrowButtonTextures,
} from "./gameHelpers";

type GameRuntime = {
  organismManager: {
    getOrganisms: () => {
      organismData: { id: string };
      x: number;
      y: number;
    }[];
  };
  scene: {
    scene: {
      isActive: (key: string) => boolean;
      isPaused: (key: string) => boolean;
    };
  };
};

let errors: string[] = [];

async function isSceneActive(page: Page, key: string) {
  return page.evaluate((sceneKey) => {
    const sceneManager = (
      window as Window & { arrowManager?: GameRuntime }
    ).arrowManager?.scene.scene;

    return sceneManager?.isActive(sceneKey) ?? false;
  }, key);
}

async function expectSceneActive(page: Page, key: string, active = true) {
  await expect
    .poll(() => isSceneActive(page, key), { timeout: 10_000 })
    .toBe(active);
}

async function openGame(page: Page) {
  await page.goto("/");

  const canvas = page.locator("#root canvas").last();
  await expect(canvas).toBeVisible();
  await expectSceneActive(page, "MenuScene");
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            (window as Window & { arrowManager?: GameRuntime }).arrowManager
              ?.scene.scene.isPaused("GameScene") ?? false,
        ),
      { timeout: 10_000 },
    )
    .toBe(true);

  await refreshCanvasBounds(page);
  await clickSceneObject(page, "MenuScene", { type: "Zone" });
  await expectSceneActive(page, "MenuScene", false);
}

async function getOrganismIds(page: Page) {
  return page.evaluate(
    () =>
      (window as Window & { arrowManager?: GameRuntime }).arrowManager
        ?.organismManager.getOrganisms()
        .map((organism) => organism.organismData.id) ?? [],
  );
}

async function clickOrganism(page: Page, id: string) {
  const point = await page.evaluate((organismId) => {
    const organism = (
      window as Window & { arrowManager?: GameRuntime }
    ).arrowManager?.organismManager
      .getOrganisms()
      .find((item) => item.organismData.id === organismId);

    if (!organism) throw new Error(`Organism "${organismId}" was not spawned`);
    return { x: organism.x, y: organism.y };
  }, id);

  await clickGameAt(page, point.x, point.y);
}

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console.error: ${message.text()}`);
  });

  await page.route("**/api/configs", (route) => route.fulfill({ json: {} }));
  await routeCISafeArrowButtonTextures(page);
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

test("navigates game settings and tutorial with in-game buttons", async ({
  page,
}) => {
  await openGame(page);

  await clickSceneObject(page, "GameScene", {
    textureKey: "menubutton_sprite",
  });
  await expectSceneActive(page, "OptionsScene");

  await clickSceneObject(page, "OptionsScene", {
    textureKey: "settingsbutton_sprite",
  });
  await expectSceneActive(page, "SettingsScene");

  await clickSceneObject(page, "SettingsScene", { text: "Close" });
  await expectSceneActive(page, "SettingsScene", false);

  await clickSceneObject(page, "OptionsScene", {
    textureKey: "infobutton_sprite",
  });
  await expectSceneActive(page, "TutorialScene");

  await clickSceneObject(page, "TutorialScene", { text: "Close" });
  await expectSceneActive(page, "TutorialScene", false);
  await expectSceneActive(page, "OptionsScene");

  await clickSceneObject(page, "GameScene", {
    textureKey: "menubutton_sprite",
  });
  await expectSceneActive(page, "OptionsScene", false);
});

test("opens relationship and organism info with game controls", async ({
  page,
}) => {
  await openGame(page);

  await expect
    .poll(getOrganismIds.bind(null, page), {
      timeout: gameSceneConfig.secondOrganismSpawnDelayMs + 10_000,
    })
    .toEqual(spawnOrder.spawnOrder.slice(0, 2));

  const relation = getRelation("acacia", "amf");
  if (relation.value === 0) {
    throw new Error("The first two spawned organisms must have a relationship");
  }

  const viewport = page.viewportSize();
  if (!viewport) throw new Error("Browser viewport size is unavailable");

  await clickGameAt(
    page,
    viewport.width / 2 + (relation.value > 0 ? -80 : 0),
    gameSceneConfig.menuButton.y,
  );
  await clickOrganism(page, "acacia");
  await clickOrganism(page, "amf");
  await expectSceneActive(page, "PopupScene");

  await clickSceneObject(page, "PopupScene", { text: "Close" });
  await expectSceneActive(page, "PopupScene", false);

  await clickSceneObject(page, "GameScene", { textureKey: "cursor" });
  await clickOrganism(page, "acacia");
  await expectSceneActive(page, "OrganismInfoScene");

  await clickSceneObject(page, "OrganismInfoScene", { text: "Close" });
  await expectSceneActive(page, "OrganismInfoScene", false);
});
