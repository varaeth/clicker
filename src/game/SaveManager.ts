import { WAVES, type GameMode, type LevelId } from './config';
import { isLevel, LEVEL_ORDER } from './levels';
import { emptyStats, validStats, type LifetimeStats } from './statistics';
import type { Checkpoint } from './Campaign';
import { defaultSettings, isDifficulty, isGore, type Difficulty, type Settings } from './settings';

export const SAVE_KEY = 'murder-she-clicked.save';
export interface ScoreEntry { score: number; kills: number; waves: number; elapsed: number; victory: boolean; difficulty: Difficulty; mode: GameMode; levelId: LevelId }
export interface SaveData { version: 3; settings: Settings; checkpoint: Checkpoint | null; highScores: ScoreEntry[]; unlockedLevels: LevelId[]; stats: LifetimeStats }
export interface SaveStorage { getItem(key: string): string | null; setItem(key: string, value: string): void }
export const defaultSave = (): SaveData => ({ version: 3, settings: defaultSettings(), checkpoint: null, highScores: [], unlockedLevels: ['graveyard'], stats: emptyStats() });

const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const number = (value: unknown, max: number, integer = false): value is number => typeof value === 'number'
  && Number.isFinite(value) && value >= 0 && value <= max && (!integer || Number.isInteger(value));

function isCheckpoint(value: unknown): value is Checkpoint {
  return object(value) && number(value.completedWaves, WAVES.length, true)
    && number(value.health, 100, true) && value.health > 0
    && number(value.score, 10_000_000, true) && number(value.kills, 100_000, true) && number(value.elapsed, 86400)
    && isDifficulty(value.difficulty) && isLevel(value.levelId);
}
function isScore(value: unknown): value is ScoreEntry {
  return object(value) && number(value.score, 10_000_000, true) && number(value.kills, 100_000, true)
    && number(value.waves, value.mode === 'survival' ? 100_000 : WAVES.length, true) && number(value.elapsed, 86400) && typeof value.victory === 'boolean'
    && isDifficulty(value.difficulty) && isLevel(value.levelId)
    && (value.mode === 'campaign' || value.mode === 'survival');
}

/** Accept only the current schema. Unsupported or invalid saves start fresh. */
export function parseSave(raw: string): SaveData | null {
  try {
    const value: unknown = JSON.parse(raw);
    if (!object(value) || value.version !== 3 || !object(value.settings)
      || typeof value.settings.mute !== 'boolean' || typeof value.settings.shake !== 'boolean'
      || (value.checkpoint !== null && !isCheckpoint(value.checkpoint))
      || !Array.isArray(value.highScores) || value.highScores.length > 10 || !value.highScores.every(isScore)) return null;
    if (!validStats(value.stats) || !Array.isArray(value.unlockedLevels)
      || value.unlockedLevels.length > LEVEL_ORDER.length || !value.unlockedLevels.includes('graveyard')
      || !value.unlockedLevels.every(isLevel) || new Set(value.unlockedLevels).size !== value.unlockedLevels.length) return null;
    const settings = value.settings;
    if (!isDifficulty(settings.difficulty) || !isGore(settings.gore)
      || !number(settings.masterVolume, 1) || !number(settings.effectsVolume, 1) || !number(settings.musicVolume, 1)) return null;
    return { version: 3,
      settings: { mute: settings.mute as boolean, shake: settings.shake as boolean, difficulty: settings.difficulty as Difficulty,
          gore: settings.gore as Settings['gore'], masterVolume: settings.masterVolume as number,
          effectsVolume: settings.effectsVolume as number, musicVolume: settings.musicVolume as number },
      checkpoint: value.checkpoint ? { ...(value.checkpoint as Checkpoint) } : null,
      unlockedLevels: [...value.unlockedLevels as LevelId[]], stats: { ...value.stats },
      highScores: value.highScores.map(entry => ({ ...entry })).sort((a, b) => b.score - a.score) };
  } catch { return null; }
}

export class SaveManager {
  data = defaultSave();
  status: 'ok' | 'recovered' | 'unavailable' = 'ok';
  private storage?: SaveStorage;

  constructor(storage?: SaveStorage) {
    try {
      this.storage = storage ?? window.localStorage;
      const raw = this.storage.getItem(SAVE_KEY);
      if (raw !== null) {
        const parsed = parseSave(raw);
        if (parsed) this.data = parsed;
        else this.status = 'recovered';
      }
    } catch { this.status = 'unavailable'; }
  }

  save() {
    try {
      if (!this.storage) return false;
      this.storage.setItem(SAVE_KEY, JSON.stringify(this.data));
      this.status = 'ok';
      return true;
    } catch { this.status = 'unavailable'; return false; }
  }

  record(entry: ScoreEntry) {
    const scores = [...this.data.highScores, { ...entry }].sort((a, b) => b.score - a.score || b.waves - a.waves);
    this.data.highScores = (['campaign', 'survival'] as const).flatMap(mode => scores.filter(score => score.mode === mode).slice(0, 5));
    this.save();
  }
}
