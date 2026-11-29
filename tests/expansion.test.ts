import { describe, expect, it } from 'vitest';
import { Campaign, freshCheckpoint } from '../src/game/Campaign';
import { ENEMIES, type LevelId } from '../src/game/config';
import { LEVEL_ORDER, LEVELS, survivalLevel, survivalWave } from '../src/game/levels';
import { enemyCenter, Session, type Enemy } from '../src/game/model';
import { defaultSave, parseSave, SaveManager, type SaveStorage } from '../src/game/SaveManager';

function advance(session: Session, seconds: number) { for (let i = 0; i < seconds * 50; i++) session.update(0.02); }
function clear(campaign: Campaign) {
  for (let i = 0; i < 9000 && campaign.phase === 'playing'; i++) {
    campaign.update(0.02);
    const target = [...campaign.session.enemies].sort((a, b) => b.distance - a.distance)[0];
    if (!target) continue;
    const weapons = campaign.session.unlocked;
    campaign.session.selectWeapon(ENEMIES[target.type].boss && weapons.includes('rocket') ? 'rocket'
      : weapons.includes('machinegun') ? 'machinegun' : weapons.includes('shotgun') ? 'shotgun' : 'pistol');
    if (campaign.session.ready) { const point = enemyCenter(target); campaign.shoot(point.x, point.y); }
  }
  expect(['break', 'victory']).toContain(campaign.phase);
}
const enemy = (id: number, type: Enemy['type'], distance: number, lane = 0): Enemy => ({ id, type, distance, lane, health: ENEMIES[type].maxHealth, attackIn: 0 });

describe('expanded campaigns and endless survival', () => {
  it.each(LEVEL_ORDER)('plays all five waves and its distinct boss in %s through real combat', (level: LevelId) => {
    const campaign = new Campaign({ ...freshCheckpoint(), levelId: level }, () => 0.5);
    for (let wave = 0; wave < 5; wave++) {
      expect(campaign.waveNumber).toBe(wave + 1);
      clear(campaign);
      if (wave < 4) campaign.nextWave();
    }
    expect(campaign.phase).toBe('victory');
    expect(campaign.checkpoint.levelId).toBe(level);
    expect(campaign.session.kills).toBe(LEVELS[level].waves.flatMap(wave => wave.enemies).length);
  });

  it('keeps survival progressing past campaign length, with bounded escalating rosters and rotating bosses', () => {
    const campaign = new Campaign(freshCheckpoint(), () => 0.5, 'easy', 'survival');
    expect(campaign.session.unlocked).toContain('rocket');
    for (let wave = 0; wave < 6; wave++) {
      clear(campaign);
      expect(campaign.phase).toBe('break');
      const elapsed = campaign.session.elapsed;
      campaign.update(20);
      expect(campaign.session.elapsed).toBe(elapsed);
      campaign.nextWave();
    }
    expect(campaign.waveNumber).toBe(7);
    expect(campaign.levelId).toBe('farmhouse');
    for (const completed of [0, 4, 9, 14, 99, 999]) {
      const wave = survivalWave(completed);
      expect(wave.enemies.length).toBeLessThanOrEqual(36);
      expect(wave.maxEnemies).toBeLessThanOrEqual(10);
      expect(wave.spawnInterval).toBeGreaterThanOrEqual(0.65);
      if ((completed + 1) % 5 === 0) expect(wave.enemies).toContain(LEVELS[survivalLevel(completed)].boss);
    }
  });
});

describe('rocket and environmental damage', () => {
  it('damages an area once per rocket, respects depth and starts automatic reloading', () => {
    const session = new Session(() => 0.5, undefined, ['pistol', 'rocket']);
    session.enemies = [enemy(1, 'abomination', 0.5), enemy(2, 'brute', 0.52, 0.2), enemy(3, 'brute', 0.95, 0.3)];
    session.selectWeapon('rocket'); advance(session, 0.14);
    const point = enemyCenter(session.enemies[0]);
    const shot = session.shoot(point.x, point.y);
    expect(shot.blasts).toHaveLength(1);
    expect(session.enemies.map(enemy => enemy.health)).toEqual([28, 3, 15]);
    expect(session.weaponState.ammo).toBe(0);
    expect(session.shoot(point.x, point.y).fired).toBe(false);
    advance(session, 2.3);
    expect(session.weaponState.ammo).toBe(1);
  });

  it('explodes a barrel, damages nearby enemies and props, and scores each kill once', () => {
    const session = new Session(() => 0.5);
    const barrel = session.props[0];
    const target = enemy(10, 'walker', 0.52, (barrel.x - 640) / (190 + 300 * 0.52));
    session.enemies = [target];
    session.shoot(barrel.x, barrel.y - 35);
    expect(barrel.health).toBe(1);
    expect(target.health).toBe(2);
    advance(session, 0.2);
    const shot = session.shoot(barrel.x, barrel.y - 35);
    expect(barrel.health).toBe(0);
    expect(shot.propImpacts?.filter(impact => impact.destroyed).length).toBeGreaterThan(0);
    expect(session.kills).toBe(1);
    expect(session.score).toBe(100);
    advance(session, 0.2); session.shoot(barrel.x, barrel.y - 35);
    expect(session.kills).toBe(1);
    expect(new Session().props[0].health).toBe(2);
  });
});

describe('Phase 5 saves and records', () => {
  it('keeps five scores per mode and persists lifetime statistics independently of the campaign checkpoint', () => {
    let raw: string | null = null;
    const storage: SaveStorage = { getItem: () => raw, setItem: (_, value) => { raw = value; } };
    const save = new SaveManager(storage);
    save.data.checkpoint = { ...freshCheckpoint(), completedWaves: 2 };
    save.data.stats.kills = 17;
    for (const mode of ['campaign', 'survival'] as const) for (let score = 0; score < 7; score++) save.record({ score, kills: 1, waves: 2, elapsed: 10, victory: false, mode, levelId: 'graveyard', difficulty: 'normal' });
    const restored = new SaveManager(storage);
    expect(restored.data.highScores).toHaveLength(10);
    expect(restored.data.highScores.filter(score => score.mode === 'survival')).toHaveLength(5);
    expect(restored.data.checkpoint?.completedWaves).toBe(2);
    expect(restored.data.stats.kills).toBe(17);
  });
  it('rejects invalid statistics and unknown levels', () => {
    const save = defaultSave();
    expect(parseSave(JSON.stringify({ ...save, stats: { ...save.stats, kills: -1 } }))).toBeNull();
    expect(parseSave(JSON.stringify({ ...save, unlockedLevels: ['graveyard', 'missing'] }))).toBeNull();
    expect(parseSave(JSON.stringify({ ...save, checkpoint: { ...freshCheckpoint(), levelId: 'missing' } }))).toBeNull();
  });
});
