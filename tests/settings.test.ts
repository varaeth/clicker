import { describe, expect, it } from 'vitest';
import { defaultSettings, DIFFICULTY, soundVolume, type Difficulty } from '../src/game/settings';
import { Session } from '../src/game/model';
import type { WaveDefinition } from '../src/game/config';

function session(difficulty: Difficulty) {
  const wave: WaveDefinition = { name: 'Balance test', enemies: Array.from({ length: 20 }, () => 'walker'),
    maxEnemies: 20, spawnInterval: 0.5, speed: 1, attack: 1 };
  return new Session(() => 0.5, wave, ['pistol'], difficulty);
}

describe('difficulty and comfort settings', () => {
  it('slows approaches and spawns on Easy, and increases pressure on Hard', () => {
    const easy = session('easy'); const normal = session('normal'); const hard = session('hard');
    for (let i = 0; i < 250; i++) { easy.update(0.01); normal.update(0.01); hard.update(0.01); }
    expect(easy.enemies.length).toBeLessThan(normal.enemies.length);
    expect(normal.enemies.length).toBeLessThan(hard.enemies.length);
    expect(easy.enemies[0].distance).toBeLessThan(normal.enemies[0].distance);
    expect(normal.enemies[0].distance).toBeLessThan(hard.enemies[0].distance);
  });

  it.each([['easy', 6], ['normal', 10], ['hard', 14]] as const)('%s applies %i incoming damage', (mode, damage) => {
    const game = session(mode);
    game.enemies = [{ id: 1, type: 'walker', lane: 0, distance: 1, health: 2, attackIn: 0 }];
    game.update(0.01);
    expect(game.health).toBe(100 - damage);
  });

  it('uses generous hitboxes on Easy without changing damage or shot controls', () => {
    const easy = session('easy'); const normal = session('normal');
    for (const game of [easy, normal]) game.enemies = [{ id: 1, type: 'walker', lane: 0, distance: 0.5, health: 2, attackIn: 0 }];
    expect(easy.shoot(695, 440).hit?.health).toBe(1);
    expect(normal.shoot(695, 440).hit).toBeUndefined();
    expect(easy.weaponState.ammo).toBe(normal.weaponState.ammo);
    expect(DIFFICULTY.easy.hitbox).toBeGreaterThan(1);
  });

  it('combines master and effects volume, and mute takes precedence', () => {
    const settings = { ...defaultSettings(), masterVolume: 0.5, effectsVolume: 0.4 };
    expect(soundVolume(settings)).toBeCloseTo(0.2);
    expect(soundVolume({ ...settings, mute: true })).toBe(0);
    expect(soundVolume({ ...settings, effectsVolume: 0 })).toBe(0);
  });
});
