import { describe, expect, it } from 'vitest';
import { Campaign, freshCheckpoint } from '../src/game/Campaign';
import { ENEMIES, WAVES, unlockedWeapons } from '../src/game/config';
import { enemyCenter, Session } from '../src/game/model';

function advance(campaign: Campaign, seconds: number) {
  for (let i = 0; i < Math.round(seconds / 0.02); i++) campaign.update(0.02);
}

// Shoot actual spawned enemies through the combat rules; no forced wave completion.
function clearWave(campaign: Campaign) {
  for (let i = 0; i < 6000 && campaign.phase === 'playing'; i++) {
    campaign.update(0.02);
    if (campaign.session.ready && campaign.session.enemies.length) {
      const target = [...campaign.session.enemies].sort((a, b) => b.distance - a.distance)[0];
      const p = enemyCenter(target);
      campaign.shoot(p.x, p.y);
    }
  }
  expect(campaign.phase).not.toBe('playing');
  expect(campaign.phase).not.toBe('dead');
}

describe('wave and campaign lifecycle', () => {
  it('starts with a pistol and refuses locked weapon selection', () => {
    const campaign = new Campaign();
    expect(campaign.waveNumber).toBe(1);
    expect(campaign.session.unlocked).toEqual(['pistol']);
    campaign.session.selectWeapon('machinegun');
    expect(campaign.session.selected).toBe('pistol');
    expect(unlockedWeapons(1)).toEqual(['pistol', 'shotgun']);
    expect(unlockedWeapons(2)).toEqual(['pistol', 'shotgun', 'machinegun']);
  });

  it('does not complete an empty arena while scheduled enemies remain', () => {
    const campaign = new Campaign();
    expect(campaign.session.enemies).toHaveLength(0);
    expect(campaign.session.remaining).toBe(4);
    expect(campaign.session.cleared).toBe(false);
    campaign.update(0.1);
    expect(campaign.phase).toBe('playing');
  });

  it('clears a finite wave, saves totals, heals, and waits indefinitely for a click', () => {
    const campaign = new Campaign(freshCheckpoint(), () => 0.5);
    campaign.session.health = 60;
    clearWave(campaign);
    expect(campaign.phase).toBe('break');
    expect(campaign.waveNumber).toBe(1);
    expect(campaign.checkpoint).toMatchObject({ completedWaves: 1, health: 80, score: 400, kills: 4 });
    expect(campaign.session.remaining).toBe(0);
    const elapsed = campaign.session.elapsed;
    advance(campaign, 30);
    expect(campaign.session.elapsed).toBe(elapsed);
    expect(campaign.shoot(640, 320).fired).toBe(false);
    campaign.nextWave();
    expect(campaign.waveNumber).toBe(2);
    expect(campaign.session.health).toBe(80);
    expect(campaign.session.weapons.pistol.ammo).toBe(12);
    expect(campaign.session.unlocked).toContain('shotgun');
    expect(campaign.session.score).toBe(400);
  });

  it('resumes the current wave from the last checkpoint without duplicating progress', () => {
    const checkpoint = { ...freshCheckpoint(), completedWaves: 2, health: 85, score: 1000, kills: 10, elapsed: 20 };
    const campaign = new Campaign(checkpoint);
    advance(campaign, 0.8);
    campaign.session.score += 100;
    campaign.session.health = 0;
    campaign.update(0.01);
    expect(campaign.phase).toBe('dead');
    expect(campaign.checkpoint).toEqual(checkpoint);
    const retry = new Campaign(campaign.checkpoint);
    expect(retry.waveNumber).toBe(3);
    expect(retry.session.score).toBe(1000);
    expect(retry.session.health).toBe(85);
    expect(retry.session.elapsed).toBe(20);
    expect(retry.session.enemies).toHaveLength(0);
  });

  it('completes all five waves including the boss and stops progression at victory', () => {
    const campaign = new Campaign(freshCheckpoint(), () => 0.5);
    for (let index = 0; index < WAVES.length; index++) {
      expect(campaign.waveNumber).toBe(index + 1);
      if (index >= 2) campaign.session.selectWeapon('machinegun');
      clearWave(campaign);
      if (index < WAVES.length - 1) campaign.nextWave();
    }
    expect(campaign.phase).toBe('victory');
    expect(campaign.checkpoint.completedWaves).toBe(5);
    expect(campaign.session.kills).toBe(WAVES.reduce((sum, wave) => sum + wave.enemies.length, 0));
    expect(campaign.session.score).toBe(WAVES.flatMap(wave => wave.enemies).reduce((sum, type) => sum + ENEMIES[type].score, 0));
    const final = { ...campaign.checkpoint };
    campaign.nextWave(); advance(campaign, 10);
    expect(campaign.checkpoint).toEqual(final);
    expect(() => new Campaign(final)).toThrow();
  });

  it('scales speed and attack damage and bounds simultaneous enemies', () => {
    const wave = { name: 'Test', enemies: ['walker', 'walker'] as const,
      spawnInterval: 0.05, maxEnemies: 1, speed: 1.5, attack: 1.5 };
    const session = new Session(() => 0.5, wave);
    for (let i = 0; i < 100; i++) session.update(0.02);
    expect(session.enemies).toHaveLength(1);
    expect(session.remaining).toBe(2);
    expect(session.enemies[0].distance).toBeGreaterThan(0.15);
    session.enemies[0].distance = 1;
    session.update(0.02);
    expect(session.health).toBe(85);
  });

  it('does not advance on next-wave clicks during combat or after death', () => {
    const campaign = new Campaign();
    campaign.nextWave();
    expect(campaign.waveNumber).toBe(1);
    campaign.session.health = 0;
    campaign.update(0.01);
    campaign.nextWave();
    expect(campaign.phase).toBe('dead');
    expect(campaign.waveNumber).toBe(1);
  });
});
