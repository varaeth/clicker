import { expect, test, type Page } from '@playwright/test';

async function shootAt(page: Page, x: number, y: number) {
  const canvas = await page.locator('canvas').boundingBox();
  if (!canvas) throw new Error('Canvas missing');
  await page.mouse.click(canvas.x + x / 1280 * canvas.width, canvas.y + y / 720 * canvas.height);
}

test('mouse-only combat works at desktop and resized resolutions in the production build', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  await page.addInitScript(() => { Math.random = () => 0.5; });
  await page.clock.install();
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Play Campaign', exact: false })).toBeEnabled();
  await page.getByRole('button', { name: 'Play Campaign', exact: false }).click();
  await expect(page.locator('#overlay')).toBeHidden();
  await page.clock.runFor(1100);
  await shootAt(page, 640, 300);
  await expect(page.locator('#shot-status')).toContainText('Hit');
  await page.clock.runFor(250);
  await shootAt(page, 640, 300);
  await expect(page.locator('#score')).toHaveText('100');
  await page.setViewportSize({ width: 800, height: 700 });
  await page.clock.runFor(1700);
  await shootAt(page, 640, 300);
  await page.clock.runFor(250);
  await shootAt(page, 640, 300);
  await expect(page.locator('#score')).toHaveText('200');
  await page.screenshot({ path: 'test-results/playing.png' });
  // Let real gameplay rules resolve arrival, repeated damage and death.
  await page.clock.runFor(22_000);
  await expect(page.getByRole('button', { name: 'Play Again' })).toBeVisible();
  await expect(page.locator('#health')).toHaveText('0 / 100');
  await expect(page.locator('#panel-copy')).toContainText('Enemies killed: 2');
  await shootAt(page, 640, 300);
  await expect(page.locator('#score')).toHaveText('200');
  for (let restart = 0; restart < 3; restart++) {
    await page.getByRole('button', { name: 'Play Again' }).click();
    await expect(page.locator('#health')).toHaveText('100 / 100');
    await expect(page.locator('#score')).toHaveText('0');
    await page.clock.runFor(1100);
    await shootAt(page, 640, 300);
    await page.clock.runFor(250);
    await shootAt(page, 640, 300);
    await expect(page.locator('#score')).toHaveText('100');
    await page.clock.runFor(22_000);
    await expect(page.getByRole('button', { name: 'Play Again' })).toBeVisible();
    await expect(page.locator('#panel-copy')).toContainText('Enemies killed: 1');
  }
  await page.screenshot({ path: 'test-results/game-over.png' });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Continue Campaign', exact: true })).toBeEnabled();
  await expect(page.locator('#hud')).toBeHidden();
  expect(errors).toEqual([]);
});
