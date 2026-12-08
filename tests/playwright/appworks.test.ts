import { expect, test, type Page } from '@playwright/test';
import { spawnOrder } from '../../src/game/config/spawnOrderConfig';
import { gameSceneConfig } from '../../src/game/config/sceneConfig';

type GameRuntime = {
  organismManager: {
    getOrganisms: () => { organismData: { id: string } }[];
  };
  scene: {
    scene: {
      isActive: (key: string) => boolean;
      isPaused: (key: string) => boolean;
    };
  };
};

async function getGameState(page: Page) {
  return page.evaluate(() => {
    const arrowManager = (
      window as Window & {
        arrowManager?: GameRuntime;
      }
    ).arrowManager;

    if (!arrowManager) return null;

    return {
      organismIds: arrowManager.organismManager
        .getOrganisms()
        .map((organism) => organism.organismData.id),
      menuActive: arrowManager.scene.scene.isActive('MenuScene'),
      gamePaused: arrowManager.scene.scene.isPaused('GameScene'),
    };
  });
}

async function refreshCanvasBounds(page: Page) {
  const viewport = page.viewportSize();
  if (!viewport) throw new Error('Browser viewport size is unavailable');

  await page.setViewportSize({ ...viewport, width: viewport.width - 1 });
  await page.setViewportSize(viewport);
}

let errors: string[] = [];

test.beforeEach(async ({ page }) => {
  test.skip(
    process.env.CI && test.info().project.name === 'firefox',
    'Firefox in CI does not provide the WebGL context required by Phaser filters',
  );

  errors = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });

  await page.route('**/api/configs', (route) =>
    route.fulfill({ json: {} })
  );
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

test('opens the game and displays its canvas', async ({ page }) => {
  await page.goto('/');

  const canvas = page.locator('#root canvas').last();
  await expect(canvas).toBeVisible();
  await expect.poll(async () => {
    const bounds = await canvas.boundingBox();
    return bounds !== null && bounds.width > 0 && bounds.height > 0;
  }).toBe(true);
});

test('pressing Start Game resumes gameplay', async ({ page }) => {
  await page.goto('/');

  const canvas = page.locator('#root canvas').last();
  await expect(canvas).toBeVisible();
  await expect.poll(async () => {
    const state = await getGameState(page);
    return state?.menuActive && state.gamePaused;
  }).toBe(true);

  await refreshCanvasBounds(page);

  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error('Game canvas is not visible');
  await page.mouse.click(
    bounds.x + bounds.width / 2,
    bounds.y + bounds.height / 2 + 70,
  );

  await expect.poll(async () => {
    return getGameState(page);
  }, { timeout: 10_000 }).toMatchObject({
    menuActive: false,
    gamePaused: false,
  });
});

test('spawns the first organism and the next after the configured delay', async ({
  page,
}) => {
  await page.goto('/');

  const canvas = page.locator('#root canvas').last();
  await expect(canvas).toBeVisible();
  await expect.poll(async () => {
    const state = await getGameState(page);
    return state?.organismIds ?? [];
  }).toEqual([spawnOrder.spawnOrder[0]]);
  await expect.poll(async () => {
    const state = await getGameState(page);
    return state?.menuActive && state.gamePaused;
  }).toBe(true);

  await refreshCanvasBounds(page);

  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error('Game canvas is not visible');

  await page.mouse.click(
    bounds.x + bounds.width / 2,
    bounds.y + bounds.height / 2 + 70,
  );

  await expect
    .poll(async () => getGameState(page), { timeout: 10_000 })
    .toMatchObject({
      menuActive: false,
      gamePaused: false,
    });

  await expect
    .poll(
      async () => getGameState(page),
      { timeout: gameSceneConfig.secondOrganismSpawnDelayMs + 10_000 },
    )
    .toMatchObject({
      organismIds: spawnOrder.spawnOrder.slice(0, 2),
    });
});
