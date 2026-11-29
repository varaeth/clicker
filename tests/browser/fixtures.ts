import type { Page } from '@playwright/test';
import { freshCheckpoint, type Checkpoint } from '../../src/game/Campaign';
import { defaultSave } from '../../src/game/SaveManager';
import type { Settings } from '../../src/game/settings';

export async function seedCampaign(page: Page, checkpoint: Partial<Checkpoint> = {}, settings: Partial<Settings> = {}) {
  const save = defaultSave();
  save.checkpoint = { ...freshCheckpoint(), ...checkpoint };
  save.settings = { ...save.settings, ...settings };
  await page.addInitScript(save => {
    Math.random = () => 0.5;
    if (!localStorage.getItem('murder-she-clicked.save')) localStorage.setItem('murder-she-clicked.save', JSON.stringify(save));
  }, save);
}
