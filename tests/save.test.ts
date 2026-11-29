import { describe, expect, it } from 'vitest';
import { defaultSave, parseSave, SAVE_KEY, SaveManager, type SaveStorage } from '../src/game/SaveManager';

function memoryStorage(): SaveStorage {
  const values = new Map<string, string>();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value); } };
}

describe('versioned browser saves', () => {
  it('handles a missing save and round-trips settings, checkpoint, and scores', () => {
    const storage = memoryStorage();
    const saves = new SaveManager(storage);
    expect(saves.data).toEqual(defaultSave());
    saves.data.settings = { ...saves.data.settings, mute: true, shake: true };
    saves.data.checkpoint = { completedWaves: 2, health: 83, score: 1000, kills: 10, elapsed: 27.5 };
    saves.record({ score: 1200, kills: 12, waves: 2, elapsed: 33, victory: false });
    const restored = new SaveManager(storage);
    expect(restored.data).toEqual(saves.data);
    expect(restored.status).toBe('ok');
  });

  it.each(['broken json', '{}', '{"version":0}', 'null', '[]'])('recovers from invalid or unsupported save: %s', raw => {
    const storage = memoryStorage();
    storage.setItem(SAVE_KEY, raw);
    const saves = new SaveManager(storage);
    expect(saves.data).toEqual(defaultSave());
    expect(saves.status).toBe('recovered');
    expect(saves.save()).toBe(true);
    expect(new SaveManager(storage).status).toBe('ok');
  });

  it('rejects invalid checkpoint fields instead of breaking campaign indexing', () => {
    for (const completedWaves of [-1, 1.5, 6, '2', null]) {
      expect(parseSave(JSON.stringify({ ...defaultSave(), checkpoint: { completedWaves, health: 100, score: 0, kills: 0, elapsed: 0 } }))).toBeNull();
    }
    for (const health of [0, -10, 101, '100']) {
      expect(parseSave(JSON.stringify({ ...defaultSave(), checkpoint: { completedWaves: 0, health, score: 0, kills: 0, elapsed: 0 } }))).toBeNull();
    }
  });

  it('keeps a sorted top five while leaving the checkpoint intact', () => {
    const saves = new SaveManager(memoryStorage());
    saves.data.checkpoint = { completedWaves: 1, health: 100, score: 400, kills: 4, elapsed: 8 };
    for (const score of [100, 700, 300, 500, 200, 900, 400]) saves.record({ score, kills: 1, waves: 1, elapsed: 1, victory: false });
    expect(saves.data.highScores.map(entry => entry.score)).toEqual([900, 700, 500, 400, 300]);
    expect(saves.data.checkpoint.score).toBe(400);
  });

  it('survives storage read and write failures and retains playable in-memory state', () => {
    const saves = new SaveManager({ getItem: () => { throw new Error('Denied'); }, setItem: () => { throw new Error('Full'); } });
    expect(saves.status).toBe('unavailable');
    saves.data.settings.mute = true;
    expect(saves.save()).toBe(false);
    expect(() => saves.record({ score: 100, kills: 1, waves: 0, elapsed: 1, victory: false })).not.toThrow();
    expect(saves.data.highScores[0].score).toBe(100);
    expect(saves.data.settings.mute).toBe(true);
  });

  it('migrates Phase 3 saves without losing progress, scores or mute/shake choices', () => {
    const storage = memoryStorage();
    const checkpoint = { completedWaves: 3, health: 71, score: 2400, kills: 18, elapsed: 42 };
    const score = { score: 3000, kills: 22, waves: 3, elapsed: 53, victory: false };
    storage.setItem(SAVE_KEY, JSON.stringify({ version: 1, settings: { mute: true, shake: true }, checkpoint, highScores: [score] }));
    const saves = new SaveManager(storage);
    expect(saves.data.version).toBe(2);
    expect(saves.data.checkpoint).toEqual({ ...checkpoint, difficulty: 'normal' });
    expect(saves.data.highScores).toEqual([{ ...score, difficulty: 'normal' }]);
    expect(saves.data.settings).toMatchObject({ mute: true, shake: true, difficulty: 'normal', gore: 'full' });
    expect(JSON.parse(storage.getItem(SAVE_KEY)!).version).toBe(2);
    expect(new SaveManager(storage).data).toEqual(saves.data);
  });

  it('preserves a future save without overwriting it from an older build', () => {
    const storage = memoryStorage();
    const raw = JSON.stringify({ version: 99, futureProgress: 'Keep this' });
    storage.setItem(SAVE_KEY, raw);
    const saves = new SaveManager(storage);
    expect(saves.status).toBe('newer');
    expect(saves.save()).toBe(false);
    saves.record({ score: 100, kills: 1, waves: 0, elapsed: 1, victory: false });
    expect(storage.getItem(SAVE_KEY)).toBe(raw);
  });

  it('rejects invalid audio, gore and difficulty fields', () => {
    for (const masterVolume of [-1, 1.01, null, 'loud']) {
      const save = defaultSave();
      expect(parseSave(JSON.stringify({ ...save, settings: { ...save.settings, masterVolume } }))).toBeNull();
    }
    const save = defaultSave();
    expect(parseSave(JSON.stringify({ ...save, settings: { ...save.settings, difficulty: 'impossible' } }))).toBeNull();
    expect(parseSave(JSON.stringify({ ...save, settings: { ...save.settings, gore: 'unknown' } }))).toBeNull();
  });

  it('retains migrated progress in memory even when the migration cannot be written', () => {
    const checkpoint = { completedWaves: 1, health: 90, score: 400, kills: 4, elapsed: 8 };
    const raw = JSON.stringify({ version: 1, settings: { mute: false, shake: false }, checkpoint, highScores: [] });
    const saves = new SaveManager({ getItem: () => raw, setItem: () => { throw new Error('Quota exceeded'); } });
    expect(saves.data.checkpoint).toMatchObject(checkpoint);
    expect(saves.status).toBe('unavailable');
  });
});
