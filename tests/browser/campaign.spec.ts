import { expect, test, type Page } from '@playwright/test';
import { seedCampaign } from './fixtures';

const key = 'murder-she-clicked.save';

async function point(page: Page, x: number, y: number) {
  const canvas = await page.locator('canvas').boundingBox();
  if (!canvas) throw new Error('Canvas missing');
  return { x: canvas.x + x / 1280 * canvas.width, y: canvas.y + y / 720 * canvas.height };
}

test('mouse-only progression, checkpoint continuation, pause, settings and high scores', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  await page.addInitScript(() => { Math.random = () => 0.5; });
  await page.clock.install();
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Play Campaign', exact: true })).toBeEnabled();
  await page.screenshot({ path: 'test-results/phase-3-main.png' });
  await page.getByRole('button', { name: 'Play Campaign', exact: true }).click();
  const arenaDuringPlay = await page.locator('#arena').boundingBox();
  await expect(page.locator('#weapon-shotgun')).toBeDisabled();
  await expect(page.locator('#weapon-machinegun')).toBeDisabled();
  for (let walker = 0; walker < 4; walker++) {
    await page.clock.runFor(walker === 0 ? 1100 : 2000);
    const aim = await point(page, 640, 300);
    await page.mouse.click(aim.x, aim.y);
    await page.clock.runFor(250);
    await page.mouse.click(aim.x, aim.y);
    if (walker === 0) {
      await page.getByRole('button', { name: 'Pause', exact: true }).click();
      await expect(page.locator('#weapons')).toBeVisible();
      await expect(page.locator('#weapons')).toHaveAttribute('inert', '');
      expect(await page.locator('#arena').boundingBox()).toEqual(arenaDuringPlay);
      const ammo = await page.locator('#ammo').textContent();
      const remaining = await page.locator('#remaining').textContent();
      const pausedFrame = await page.locator('#arena').screenshot();
      await page.clock.runFor(20_000);
      expect(await page.locator('#arena').screenshot()).toEqual(pausedFrame);
      await expect(page.locator('#health')).toHaveText('100 / 100');
      await expect(page.locator('#ammo')).toHaveText(ammo!);
      await expect(page.locator('#remaining')).toHaveText(remaining!);
      await page.getByRole('button', { name: 'Settings', exact: true }).click();
      await page.getByLabel('Mute sound').check();
      await page.getByRole('button', { name: 'Back', exact: true }).click();
      await page.screenshot({ path: 'test-results/phase-3-pause.png' });
      await page.getByRole('button', { name: 'Resume', exact: true }).click();
    }
  }
  await expect(page.locator('#panel-title')).toHaveText('Shotgun unlocked!');
  await expect(page.getByRole('button', { name: 'Start Wave 2', exact: true })).toBeVisible();
  await expect(page.locator('#weapons')).toBeVisible();
  await expect(page.locator('#weapons')).toHaveAttribute('inert', '');
  expect(await page.locator('#arena').boundingBox()).toEqual(arenaDuringPlay);
  await page.clock.runFor(15_000);
  await expect(page.getByRole('button', { name: 'Start Wave 2', exact: true })).toBeVisible();
  await expect(page.locator('#score')).toHaveText('400');
  await page.screenshot({ path: 'test-results/phase-3-break.png' });
  const checkpoint = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).checkpoint, key);
  expect(checkpoint).toMatchObject({ completedWaves: 1, score: 400, kills: 4, health: 100 });
  await page.getByRole('button', { name: 'Start Wave 2', exact: true }).click();
  await expect(page.locator('#wave-display')).toHaveText('WAVE 2 / 5');
  await expect(page.locator('#weapons')).not.toHaveAttribute('inert', '');
  expect(await page.locator('#arena').boundingBox()).toEqual(arenaDuringPlay);
  await expect(page.locator('#weapon-shotgun')).toBeEnabled();
  await expect(page.locator('#weapon-machinegun')).toBeDisabled();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Continue Campaign', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'New Game', exact: true }).click();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).checkpoint, key)).toEqual(checkpoint);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.getByLabel('Mute sound')).toBeChecked();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Continue Campaign', exact: true }).click();
  await expect(page.locator('#wave-display')).toHaveText('WAVE 2 / 5');
  await expect(page.locator('#score')).toHaveText('400');
  for (let attempt = 0; attempt < 2; attempt++) {
    await page.clock.runFor(30_000);
    await expect(page.locator('#panel-title')).toHaveText('The dead got closer.');
    await expect(page.locator('#panel-copy')).toContainText('Waves survived: 1 / 5');
    await expect(page.locator('#panel-copy')).toContainText('Personal best: 400');
    await page.screenshot({ path: 'test-results/phase-3-results.png' });
    await page.getByRole('button', { name: 'Play Again', exact: true }).click();
    await expect(page.locator('#health')).toHaveText('100 / 100');
    await expect(page.locator('#score')).toHaveText('400');
    await expect(page.locator('#wave-display')).toHaveText('WAVE 2 / 5');
  }
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await page.getByRole('button', { name: 'Return to Main Menu', exact: true }).click();
  await page.reload();
  await page.getByRole('button', { name: 'High Scores', exact: true }).click();
  await expect(page.locator('#score-list')).toContainText('400 points');
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'New Game', exact: true }).click();
  await page.getByRole('button', { name: 'Start New Game', exact: true }).click();
  await expect(page.locator('#wave-display')).toHaveText('WAVE 1 / 5');
  await expect(page.locator('#score')).toHaveText('0');
  await expect(page.locator('#weapon-shotgun')).toBeDisabled();
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).highScores.length, key)).toBe(2);
  expect(errors).toEqual([]);
});

test('a saved final wave can be played through the boss to a persistent victory', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await seedCampaign(page, { completedWaves: 4, score: 5000, kills: 27, elapsed: 80 }, { mute: true });
  await page.clock.install();
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Continue Campaign', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Continue Campaign', exact: true }).click();
  await page.getByRole('button', { name: 'Machine gun', exact: false }).click();
  await page.clock.runFor(200);
  const aim = await point(page, 640, 320);
  await page.mouse.move(aim.x, aim.y);
  await page.mouse.down();
  let sawBoss = false;
  for (let tick = 0; tick < 130; tick++) {
    // Sweep near/far targets with real mouse input, without modifying game state.
    const target = await point(page, 640, [320, 380, 450][Math.floor(tick / 3) % 3]);
    await page.mouse.move(target.x, target.y);
    await page.clock.runFor(200);
    if (await page.locator('#boss').isVisible()) {
      if (!sawBoss) await page.screenshot({ path: 'test-results/phase-3-boss.png' });
      sawBoss = true;
    }
    if (await page.locator('#overlay').isVisible()) break;
  }
  await page.mouse.up();
  expect(sawBoss).toBe(true);
  await expect(page.locator('#panel-title')).toHaveText('The graveyard is quiet.');
  await expect(page.locator('#panel-copy')).toContainText('Waves survived: 5 / 5');
  await page.screenshot({ path: 'test-results/phase-3-victory.png' });
  const save = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), key);
  expect(save.checkpoint.completedWaves).toBe(5);
  expect(save.highScores[0].victory).toBe(true);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Play Campaign', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'High Scores', exact: true }).click();
  await expect(page.locator('#score-list')).toContainText('Victory');
  expect(errors).toEqual([]);
});

test('corrupted or inaccessible storage never prevents starting a campaign', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('murder-she-clicked.save', 'invalid'); } catch { /* Storage denial is intentional in this test. */ } });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Play Campaign', exact: true })).toBeEnabled();
  await expect(page.locator('#save-status')).toContainText('could not be read');
  await page.getByRole('button', { name: 'Play Campaign', exact: true }).click();
  await expect(page.locator('#overlay')).toBeHidden();
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => { throw new Error('Storage disabled'); };
    Storage.prototype.setItem = () => { throw new Error('Storage disabled'); };
  });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Play Campaign', exact: true })).toBeEnabled();
  await expect(page.locator('#save-status')).toContainText('Saving is unavailable');
  await page.getByRole('button', { name: 'Play Campaign', exact: true }).click();
  await expect(page.locator('#overlay')).toBeHidden();
});
