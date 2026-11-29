import { expect, test, type Page } from '@playwright/test';

async function point(page: Page, x: number, y: number) {
  const canvas = await page.locator('canvas').boundingBox();
  if (!canvas) throw new Error('Canvas missing');
  return { x: canvas.x + x / 1280 * canvas.width, y: canvas.y + y / 720 * canvas.height };
}

test('weapons, reloads, automatic fire, audio and mouse options work in production', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    Math.random = () => 0.5;
    localStorage.setItem('murder-she-clicked.save', JSON.stringify({ version: 1,
      settings: { mute: false, shake: false }, highScores: [],
      checkpoint: { completedWaves: 2, health: 100, score: 1000, kills: 10, elapsed: 0 } }));
    const state = window as typeof window & { audioStarts: number };
    state.audioStarts = 0;
    if (typeof AudioBufferSourceNode !== 'undefined') {
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args: Parameters<typeof start>) {
        if (this.buffer && this.buffer.duration > 0.05) state.audioStarts++;
        return start.apply(this, args);
      };
    }
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      const generated = this instanceof HTMLAudioElement && this.src.includes('/generated-audio/') && !this.muted;
      return play.call(this).then(() => { if (generated) state.audioStarts++; });
    };
  });
  await page.clock.install();
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  const miss = await point(page, 250, 120);
  for (let i = 0; i < 12; i++) {
    await page.mouse.click(miss.x, miss.y);
    if (i < 11) await page.clock.runFor(200);
  }
  await expect(page.locator('#ammo')).toHaveText('PISTOL  0 / 12');
  await expect(page.locator('#reload-status')).toContainText('Reloading');
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  const reloadWhenPaused = await page.locator('#reload-status').textContent();
  await page.clock.runFor(5000);
  await expect(page.locator('#reload-status')).toHaveText(reloadWhenPaused!);
  await expect(page.locator('#ammo')).toHaveText('PISTOL  0 / 12');
  await page.getByRole('button', { name: 'Resume', exact: true }).click();
  await page.clock.runFor(1200);
  await expect(page.locator('#ammo')).toHaveText('PISTOL  12 / 12');
  expect(await page.evaluate(() => (window as typeof window & { audioStarts: number }).audioStarts)).toBeGreaterThan(0);

  await page.getByRole('button', { name: 'Shotgun' }).click();
  await expect(page.locator('#weapon-shotgun')).toHaveAttribute('aria-pressed', 'true');
  await page.clock.runFor(200);
  const target = await point(page, 640, 350);
  await page.mouse.click(target.x, target.y);
  await expect(page.locator('#score')).toHaveText('1,100');
  await expect(page.locator('#ammo')).toHaveText('SHOTGUN  5 / 6');

  await page.getByRole('button', { name: 'Machine gun' }).click();
  await page.clock.runFor(700);
  const sky = await point(page, 250, 120);
  await page.mouse.move(sky.x, sky.y);
  await page.mouse.down();
  await page.clock.runFor(500);
  await page.mouse.up();
  const afterBurst = await page.locator('#ammo').textContent();
  expect(afterBurst).not.toBe('MACHINE GUN  30 / 30');
  await page.clock.runFor(400);
  await expect(page.locator('#ammo')).toHaveText(afterBurst!);
  await page.mouse.down();
  await page.clock.runFor(2500);
  await expect(page.locator('#reload-status')).toContainText('Reloading');
  await page.clock.runFor(1700);
  await expect(page.locator('#reload-status')).toHaveText('Unlimited reserve');
  expect(await page.locator('#ammo').textContent()).not.toBe('MACHINE GUN  30 / 30');
  await page.mouse.move(0, 0);
  const afterExit = await page.locator('#ammo').textContent();
  await page.clock.runFor(300);
  await expect(page.locator('#ammo')).toHaveText(afterExit!);
  await page.mouse.up();

  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByLabel('Screen shake').check();
  await expect(page.getByLabel('Screen shake')).toBeChecked();
  await page.getByLabel('Mute sound').check();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Resume', exact: true }).click();
  const ammoBeforeMuteShot = await page.locator('#ammo').textContent();
  const soundsBefore = await page.evaluate(() => (window as typeof window & { audioStarts: number }).audioStarts);
  await page.mouse.click(sky.x, sky.y);
  const soundsAfter = await page.evaluate(() => (window as typeof window & { audioStarts: number }).audioStarts);
  expect(soundsAfter).toBe(soundsBefore);
  expect(await page.locator('#ammo').textContent()).not.toBe(ammoBeforeMuteShot);
  await page.clock.runFor(100);
  await page.screenshot({ path: 'test-results/phase-2-combat.png' });
  await page.clock.runFor(22_000);
  await expect(page.getByRole('button', { name: 'Play Again' })).toBeVisible();
  await page.getByRole('button', { name: 'Play Again' }).click();
  await expect(page.locator('#ammo')).toHaveText('PISTOL  12 / 12');
  await expect(page.locator('#score')).toHaveText('1,000');
  await expect(page.getByLabel('Screen shake')).toBeChecked();
  await expect(page.getByLabel('Mute sound')).toBeChecked();
  expect(errors).toEqual([]);
});

test('hit, death and bloated explosion effects run through the real combat loop', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    Math.random = () => 0.5;
    localStorage.setItem('murder-she-clicked.save', JSON.stringify({ version: 1,
      settings: { mute: false, shake: false }, highScores: [],
      checkpoint: { completedWaves: 2, health: 100, score: 1000, kills: 10, elapsed: 0 } }));
  });
  await page.clock.install();
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.clock.runFor(1100);
  const aim = await point(page, 640, 300);
  await page.mouse.click(aim.x, aim.y);
  await page.clock.runFor(30);
  await expect(page.locator('#target-info')).toContainText('Walker · 1 HP');
  await page.screenshot({ path: 'test-results/phase-2-hit.png' });
  await page.clock.runFor(220);
  await page.mouse.click(aim.x, aim.y);
  await page.clock.runFor(30);
  await expect(page.locator('#target-info')).toHaveText('');
  await page.screenshot({ path: 'test-results/phase-2-death.png' });
  await page.clock.runFor(1700);
  await page.mouse.click(aim.x, aim.y);
  await page.clock.runFor(250);
  await page.mouse.click(aim.x, aim.y);
  await expect(page.locator('#score')).toHaveText('1,275');
  await expect(page.locator('#shot-status')).toContainText('Bloated down');
  await page.clock.runFor(30);
  await page.screenshot({ path: 'test-results/phase-2-explosion.png' });
  await page.clock.runFor(700);
  await page.screenshot({ path: 'test-results/phase-2-effects-cleared.png' });
  expect(errors).toEqual([]);
});
