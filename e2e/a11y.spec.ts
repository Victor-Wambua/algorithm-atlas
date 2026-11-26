import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const ROUTES = ['#/bubble', '#/binary', '#/astar', '#/lcs', '#/knapsack', '#/race'];

for (const scheme of ['light', 'dark'] as const) {
  for (const route of ROUTES) {
    test(`no WCAG A/AA violations: ${route} (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(`./${route}`);
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(250);
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      const summary = results.violations.map(
        (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`,
      );
      expect(summary).toEqual([]);
    });
  }
}

test('everything is reachable and operable by keyboard alone', async ({ page }) => {
  await page.goto('./#/bubble?n=10&seed=1');
  // Tab through the page: every stop must be a real interactive control with an accessible name.
  const seen: string[] = [];
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const name =
        el.getAttribute('aria-label') ||
        el.textContent?.trim() ||
        (el as HTMLInputElement).labels?.[0]?.textContent?.trim() ||
        '';
      return `${el.tagName.toLowerCase()}:${name.slice(0, 30)}`;
    });
    if (info) seen.push(info);
    expect(info === null || !info.endsWith(':'), `unnamed tab stop: ${info}`).toBe(true);
  }
  expect(seen.some((s) => s.startsWith('button:Play'))).toBe(true);
  expect(seen.some((s) => s.startsWith('input:'))).toBe(true);
  expect(seen.some((s) => s.startsWith('a:Quick sort'))).toBe(true);
});

test('reduced motion: no running CSS animations or transitions on controls', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#/bubble?n=30&seed=1&spd=30');
  await page.keyboard.press('Space');
  await page.waitForTimeout(300);
  const longest = await page.evaluate(() =>
    Math.max(
      ...document.getAnimations().map((a) => Number(a.effect?.getComputedTiming().duration ?? 0)),
      0,
    ),
  );
  expect(longest).toBeLessThan(5);
});
