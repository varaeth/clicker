import { expect, test, type Page } from '@playwright/test';

type AudioStatus = {
  starts: number;
  pending: number;
  contexts: string[];
  failures: string[];
};

async function audioStatus(page: Page): Promise<AudioStatus> {
  return page.evaluate(() => (window as typeof window & { audioStatus: () => AudioStatus }).audioStatus());
}

test('generated audio plays, mutes and recovers after unmuting', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    // Native media and AudioContext use their own clock. Keep this test on real
    // time; the observation wrappers below preserve the original browser calls.
    const contexts = new Set<BaseAudioContext>();
    const status: AudioStatus = { starts: 0, pending: 0, contexts: [], failures: [] };
    (window as typeof window & { audioStatus: () => AudioStatus }).audioStatus = () => ({
      ...status, contexts: [...contexts].map(context => context.state),
    });
    if (typeof AudioContext !== 'undefined') {
      const resume = AudioContext.prototype.resume;
      AudioContext.prototype.resume = function () {
        contexts.add(this);
        return resume.call(this).catch(error => {
          status.failures.push(String(error));
          throw error;
        });
      };
    }
    if (typeof AudioBufferSourceNode !== 'undefined') {
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args: Parameters<typeof start>) {
        const result = start.apply(this, args);
        if (this.buffer && this.buffer.duration > 0.05 && this.context.state === 'running') status.starts++;
        return result;
      };
    }
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      const generated = this instanceof HTMLAudioElement && this.src.includes('/generated-audio/');
      const audible = generated && !this.muted;
      if (generated) status.pending++;
      return play.call(this).then(() => {
        if (audible) status.starts++;
      }).catch(error => {
        if (audible) status.failures.push(String(error));
        throw error;
      }).finally(() => { if (generated) status.pending--; });
    };
  });

  try {
    await page.goto('./');
    await page.getByRole('button', { name: 'Play Campaign', exact: true }).click();
    const canvas = await page.locator('canvas').boundingBox();
    if (!canvas) throw new Error('Canvas missing');
    const sky = { x: canvas.x + canvas.width * 0.2, y: canvas.y + canvas.height * 0.15 };
    const fireUntilAudible = async (previous: number) => {
      await expect.poll(async () => {
        await page.mouse.click(sky.x, sky.y);
        return (await audioStatus(page)).starts;
      }, { timeout: 10_000, intervals: [200, 300, 500], message: 'A real generated sound must start playing' }).toBeGreaterThan(previous);
    };
    await fireUntilAudible(0);

    await page.getByRole('button', { name: 'Pause', exact: true }).click();
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await page.getByLabel('Mute sound').check();
    await expect.poll(async () => (await audioStatus(page)).pending).toBe(0);
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await page.getByRole('button', { name: 'Resume', exact: true }).click();
    const before = (await audioStatus(page)).starts;
    await expect(page.locator('#reload-status')).toHaveText('Unlimited reserve');
    const ammoBefore = await page.locator('#ammo').textContent();
    await expect.poll(async () => {
      await page.mouse.click(sky.x, sky.y);
      return page.locator('#ammo').textContent();
    }, { intervals: [200, 300, 500] }).not.toBe(ammoBefore);
    expect((await audioStatus(page)).starts).toBe(before);

    await page.getByRole('button', { name: 'Pause', exact: true }).click();
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await page.getByLabel('Mute sound').uncheck();
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await page.getByRole('button', { name: 'Resume', exact: true }).click();
    await fireUntilAudible(before);
    expect(errors).toEqual([]);
  } finally {
    const status = await audioStatus(page).catch(() => ({ error: 'Audio probe unavailable' }));
    await test.info().attach('native-audio-status', {
      body: JSON.stringify(status, null, 2), contentType: 'application/json',
    });
  }
});
