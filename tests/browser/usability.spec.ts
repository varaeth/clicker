import { expect, test, type Page } from '@playwright/test';

const key = 'murder-she-clicked.save';
async function aim(page: Page, x: number, y: number) {
  const rect = await page.locator('canvas').boundingBox();
  if (!rect) throw new Error('Missing canvas');
  return { x: rect.x + x / 1280 * rect.width, y: rect.y + y / 720 * rect.height };
}

test('comfort settings migrate and persist, and focus loss pauses held fire', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    Math.random = () => 0.5;
    if (!localStorage.getItem('murder-she-clicked.save')) localStorage.setItem('murder-she-clicked.save', JSON.stringify({
      version: 1, settings: { mute: false, shake: false }, highScores: [],
      checkpoint: { completedWaves: 2, health: 85, score: 1000, kills: 10, elapsed: 20 },
    }));
  });
  await page.clock.install();
  await page.goto('./');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('combobox', { name: 'Difficulty', exact: true }).selectOption('easy');
  await page.getByRole('combobox', { name: 'Blood particles', exact: true }).selectOption('off');
  await page.getByRole('button', { name: 'Audio', exact: true }).click();
  await page.getByRole('slider', { name: 'Master volume', exact: true }).click({ position: { x: 1, y: 22 } });
  await expect(page.locator('#master-volume-value')).toHaveText('0%');
  await page.screenshot({ path: info.outputPath('settings.png') });
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Difficulty', exact: true })).toHaveValue('easy');
  await expect(page.getByRole('combobox', { name: 'Blood particles', exact: true })).toHaveValue('off');
  await expect(page.locator('#master-volume-value')).toHaveText('0%');
  const save = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), key);
  expect(save.version).toBe(2);
  expect(save.checkpoint).toMatchObject({ completedWaves: 2, score: 1000, health: 85 });
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.locator('#remaining')).toContainText('easy');
  await page.getByRole('button', { name: 'Machine gun', exact: false }).click();
  await page.clock.runFor(200);
  const sky = await aim(page, 250, 120);
  await page.mouse.move(sky.x, sky.y);
  await page.mouse.down();
  await page.clock.runFor(400);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(page.getByRole('button', { name: 'Resume', exact: true })).toBeVisible();
  const ammo = await page.locator('#ammo').textContent();
  const health = await page.locator('#health').textContent();
  await page.clock.runFor(3000);
  await expect(page.locator('#ammo')).toHaveText(ammo!);
  await expect(page.locator('#health')).toHaveText(health!);
  await page.mouse.up();
  await page.getByRole('button', { name: 'Resume', exact: true }).click();
  await page.clock.runFor(300);
  await expect(page.locator('#ammo')).toHaveText(ammo!);
  // Headless browser pages do not consistently change native tab visibility.
  // Exercise the real visibility listener with a hidden document state.
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.getByRole('button', { name: 'Resume', exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('aiming, menus and fullscreen preserve the game layout at desktop sizes', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  await page.addInitScript(() => { Math.random = () => 0.5; });
  await page.clock.install();
  await page.goto('./');
  await expect(page).toHaveURL(/\/clicker\/$/);
  for (const viewport of [{ width: 800, height: 600 }, { width: 1280, height: 900 }, { width: 1920, height: 1080 }]) {
    await page.setViewportSize(viewport);
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    const layout = await page.evaluate(() => {
      const arena = document.getElementById('arena')!.getBoundingClientRect();
      const back = document.getElementById('play')!.getBoundingClientRect();
      return { arenaTop: arena.top, arenaBottom: arena.bottom, backTop: back.top, backBottom: back.bottom };
    });
    expect(layout.backTop).toBeGreaterThanOrEqual(layout.arenaTop);
    expect(layout.backBottom).toBeLessThanOrEqual(layout.arenaBottom + 1);
    for (const category of ['Gameplay', 'Audio']) {
      await page.getByRole('button', { name: category, exact: true }).click();
      const visibleControls = await page.locator(category === 'Gameplay' ? '#settings-gameplay' : '#settings-audio').evaluate(panel => {
        const bounds = document.getElementById('settings-form')!.getBoundingClientRect();
        return Array.from(panel.querySelectorAll('input, select')).map(control => {
          const rect = control.getBoundingClientRect();
          return { top: rect.top, bottom: rect.bottom, containerTop: bounds.top, containerBottom: bounds.bottom };
        });
      });
      for (const control of visibleControls) {
        expect(control.top).toBeGreaterThanOrEqual(control.containerTop);
        expect(control.bottom).toBeLessThanOrEqual(control.containerBottom + 1);
      }
      await page.screenshot({ path: info.outputPath(`settings-${category.toLowerCase()}-${viewport.width}.png`) });
    }
    await page.getByRole('button', { name: 'Back', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  let kills = 0;
  for (const viewport of [{ width: 800, height: 600 }, { width: 1280, height: 900 }, { width: 1920, height: 1080 }]) {
    await page.setViewportSize(viewport);
    await page.clock.runFor(kills === 0 ? 1100 : 2000);
    const point = await aim(page, 640, 300);
    await page.mouse.click(point.x, point.y);
    await page.clock.runFor(250);
    await page.mouse.click(point.x, point.y);
    kills++;
    await expect(page.locator('#score')).toHaveText(String(kills * 100));
  }
  const fullscreen = page.locator('#fullscreen');
  if (await fullscreen.isEnabled()) {
    await fullscreen.click();
    await expect.poll(() => page.evaluate(() => !!document.fullscreenElement || !!document.getElementById('display-status')!.textContent)).toBe(true);
    const entered = await page.evaluate(() => !!document.fullscreenElement);
    if (entered) {
      await expect(fullscreen).toHaveText('Exit Fullscreen');
      if (await page.getByRole('button', { name: 'Resume', exact: true }).isVisible()) await page.getByRole('button', { name: 'Resume', exact: true }).click();
      await page.clock.runFor(2000);
      const point = await aim(page, 640, 300);
      await page.mouse.click(point.x, point.y);
      await page.clock.runFor(250);
      await page.mouse.click(point.x, point.y);
      await expect(page.locator('#score')).toHaveText('400');
      await page.screenshot({ path: info.outputPath('fullscreen.png') });
      await fullscreen.click();
      await expect(fullscreen).toHaveText('Fullscreen');
    } else await expect(page.locator('#display-status')).toContainText('could not start');
  } else await expect(fullscreen).toHaveText('Fullscreen unavailable');
  expect(errors).toEqual([]);
});

test('a newer save is retained while an older build remains playable', async ({ page }) => {
  const raw = JSON.stringify({ version: 99, futureProgress: 'Do not overwrite' });
  await page.addInitScript(({ key, raw }) => localStorage.setItem(key, raw), { key, raw });
  await page.goto('./');
  await expect(page.locator('#save-status')).toContainText('newer save');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.locator('#overlay')).toBeHidden();
  expect(await page.evaluate(key => localStorage.getItem(key), key)).toBe(raw);
});
