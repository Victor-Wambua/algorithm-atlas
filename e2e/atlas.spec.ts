import { expect, test, type Page } from '@playwright/test';

/** Collect anything that would indicate a broken page: console errors, CSP violations, exceptions. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`);
  });
  return errors;
}

const caption = (page: Page) => page.locator('#caption');
const readout = async (page: Page): Promise<number[]> => {
  const text = (await page.locator('#readout').textContent()) ?? '';
  return text
    .replace(/[[\]]/g, '')
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => !Number.isNaN(n));
};
const counter = async (page: Page, label: string): Promise<number> => {
  const text = await page.locator('.counter', { hasText: label }).locator('dd').textContent();
  return Number((text ?? '0').replace(/[^\d]/g, ''));
};

test('loads the atlas with no console errors or CSP violations', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./');
  await expect(page).toHaveTitle(/Bubble sort · Algorithm Atlas/);
  await expect(page.getByRole('heading', { level: 2, name: 'Bubble sort' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Algorithms' }).getByRole('link')).toHaveCount(
    15,
  );
  await expect(page.locator('canvas')).toBeVisible();
  expect(errors).toEqual([]);
});

test('pick an algorithm, play it to the end, and the result is sorted', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./');
  await page
    .getByRole('navigation', { name: 'Algorithms' })
    .getByRole('link', { name: 'Quick sort' })
    .click();
  await expect(page).toHaveURL(/#\/quick/);
  await expect(page.getByRole('heading', { level: 2, name: 'Quick sort' })).toBeVisible();

  const before = await readout(page);
  expect(before.length).toBe(24);
  expect(before).not.toEqual([...before].sort((a, b) => a - b));

  // Maximum speed, then press play.
  await page.locator('#speed').fill('100');
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(caption(page)).toContainText(/^Sorted\./, { timeout: 15_000 });

  const after = await readout(page);
  expect(after).toEqual([...before].sort((a, b) => a - b));
  expect(await counter(page, 'Comparisons')).toBeGreaterThan(20);
  await expect(page.getByRole('button', { name: 'Replay' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('step forward and back is exact, and the scrubber time-travels', async ({ page }) => {
  await page.goto('./#/insertion?n=12&seed=4');
  const start = await readout(page);
  expect(await counter(page, 'Comparisons')).toBe(0);

  for (let i = 0; i < 30; i++) await page.keyboard.press('ArrowRight');
  const comparisonsAt30 = await counter(page, 'Comparisons');
  const arrayAt30 = await readout(page);
  expect(comparisonsAt30).toBeGreaterThan(0);

  for (let i = 0; i < 30; i++) await page.keyboard.press('ArrowLeft');
  expect(await counter(page, 'Comparisons')).toBe(0);
  expect(await readout(page)).toEqual(start);

  // Scrub to the middle, then jump to step 30 and compare with the first visit.
  await page.locator('#scrub').fill('30');
  expect(await readout(page)).toEqual(arrayAt30);
  expect(await counter(page, 'Comparisons')).toBe(comparisonsAt30);
  await expect(page.locator('.pos')).toContainText('Step 30 /');
});

test('pseudo-code highlights the executing line and updates the caption', async ({ page }) => {
  await page.goto('./#/bubble?n=8&seed=2');
  await expect(page.locator('.pseudo li.is-active')).toHaveCount(0);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.pseudo li.is-active')).toHaveCount(1);
  await expect(caption(page)).toContainText(/Is \d+ bigger than/);
  await expect(page.locator('#live')).toHaveAttribute('aria-live', 'polite');
});

test('space plays and pauses; shortcuts dialog opens', async ({ page }) => {
  await page.goto('./#/bubble?n=40&seed=2&spd=30');
  await page.locator('body').click({ position: { x: 5, y: 300 } });
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();

  await page.getByRole('button', { name: 'Shortcuts' }).click();
  await expect(page.getByRole('dialog')).toContainText('Play or pause');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('shareable URL restores algorithm, size, seed and shape; changes write back to the hash', async ({
  page,
}) => {
  await page.goto('./#/merge?n=30&seed=11&shape=reversed');
  const values = await readout(page);
  expect(values).toHaveLength(30);
  expect(values).toEqual([...values].sort((a, b) => b - a)); // reversed
  await expect(page.getByLabel('Input shape')).toHaveValue('reversed');

  await page.getByLabel('Input shape').selectOption('sorted');
  await expect(page).toHaveURL(/shape=sorted/);
  await page.getByLabel('Array size').fill('45');
  await expect(page).toHaveURL(/n=45/);
  expect(await readout(page)).toHaveLength(45);

  // Reloading the new URL gives the identical input.
  const url = page.url();
  const first = await readout(page);
  await page.goto(url);
  expect(await readout(page)).toEqual(first);
});

test('race mode: same input, two algorithms, a declared winner', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./#/race?a=quick&b=bubble&n=60&seed=5&spd=100');
  await expect(page.getByRole('heading', { level: 2, name: /Race/ })).toBeVisible();
  await expect(page.locator('.lane')).toHaveCount(2);
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.locator('.race-result')).toContainText('wins with', { timeout: 20_000 });
  await expect(page.locator('.race-result')).toContainText('Quick sort wins');
  const ops = async (lane: number): Promise<number> =>
    Number(
      (
        (await page
          .locator('.lane')
          .nth(lane)
          .locator('.counter', { hasText: 'Operations' })
          .locator('dd')
          .textContent()) ?? ''
      ).replace(/\D/g, ''),
    );
  expect(await ops(0)).toBeLessThan(await ops(1));
  expect(errors).toEqual([]);
});

test('pathfinding: A* finds the route on the default map, and the maze button works', async ({
  page,
}) => {
  await page.goto('./#/astar');
  await page.keyboard.press('End');
  await expect(caption(page)).toContainText('Goal reached');
  const cost = await counter(page, 'Route cost');
  expect(cost).toBeGreaterThan(0);

  // Dijkstra on the same map must agree on cost.
  await page
    .getByRole('navigation', { name: 'Algorithms' })
    .getByRole('link', { name: "Dijkstra's algorithm" })
    .click();
  // Wait for the new view before pressing keys, or the key goes to the old one.
  await expect(page.getByRole('heading', { level: 2, name: "Dijkstra's algorithm" })).toBeVisible();
  await page.keyboard.press('End');
  await expect(caption(page)).toContainText('Goal reached');
  expect(await counter(page, 'Route cost')).toBe(cost);

  await page.getByRole('button', { name: 'Maze' }).click();
  await expect(page).toHaveURL(/m=\d+/);
  await page.keyboard.press('End');
  await expect(caption(page)).toContainText('Goal reached');
});

test('map editor: keyboard painting walls off the goal makes the search report no route', async ({
  page,
}) => {
  await page.goto('./#/bfs?n=12');
  const canvas = page.locator('canvas[data-editor="grid"]');
  await canvas.focus();
  // Cursor starts on the start cell. Walk to the goal's neighbours and wall them in with Enter.
  // Simpler and robust: clear the map, move the goal, and fence the start in.
  await page.getByRole('button', { name: 'Clear' }).click();
  await canvas.focus();
  for (const key of [
    'ArrowRight',
    'Enter',
    'ArrowLeft',
    'ArrowLeft',
    'Enter',
    'ArrowRight',
    'ArrowUp',
    'Enter',
    'ArrowDown',
    'ArrowDown',
    'Enter',
  ]) {
    await page.keyboard.press(key);
  }
  // Edits are applied on the next frame and written to the URL; wait for that before running.
  await expect(page).toHaveURL(/g=/);
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  await page.keyboard.press('Escape');
  await page.keyboard.press('End');
  await expect(caption(page)).toContainText('No route exists');
});

test('dynamic programming: LCS and knapsack complete with an answer', async ({ page }) => {
  await page.goto('./#/lcs?a=AGGTAB&b=GXTXAYB');
  await page.keyboard.press('End');
  await expect(caption(page)).toContainText('Done');
  await expect(caption(page)).toContainText('GTAB');
  await expect(page.locator('#readout')).toContainText('length 4');

  await page.goto('./#/knapsack?n=6&seed=7');
  await page.keyboard.press('End');
  await expect(caption(page)).toContainText('Done. Best value');
});

test('binary search finds its target and counts probes', async ({ page }) => {
  await page.goto('./#/binary?n=64&seed=3&spd=100');
  await page.keyboard.press('End');
  await expect(caption(page)).toContainText(/Found \d+ at position \d+ after \d+ probes/);
  expect(await counter(page, 'Probes')).toBeLessThanOrEqual(7);

  await page.locator('#target-input').fill('9999');
  await page.keyboard.press('Tab'); // leave the field so shortcuts apply
  await page.locator('body').click({ position: { x: 5, y: 300 } });
  await page.keyboard.press('End');
  await expect(caption(page)).toContainText('is not in the list');
});

test('theme toggle switches between light and dark and survives reload', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: /Switch to dark theme/ }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: /Switch to light theme/ }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('works offline after the first load (service worker)', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // Wait until the worker has finished precaching.
  await expect
    .poll(async () => page.evaluate(async () => (await caches.keys()).length))
    .toBeGreaterThan(0);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 2, name: 'Bubble sort' })).toBeVisible();
  await page.goto('./#/heap?n=20&seed=1');
  await page.keyboard.press('End');
  await expect(caption(page)).toContainText(/^Sorted\./);
  await context.setOffline(false);
});

test('makes no network requests beyond its own origin', async ({ page }) => {
  const foreign: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (
      u.origin !==
        new URL(page.url() === 'about:blank' ? 'http://localhost:4102' : page.url()).origin &&
      !r.url().startsWith('data:')
    ) {
      foreign.push(r.url());
    }
  });
  await page.goto('./');
  for (const id of ['quick', 'astar', 'lcs', 'race']) await page.goto(`./#/${id}`);
  expect(foreign).toEqual([]);
});
