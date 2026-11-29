import { WAVES } from './config';
import type { Checkpoint } from './Campaign';
import { defaultSettings, isDifficulty, isGore, type Difficulty, type Settings } from './settings';

export const SAVE_KEY = 'murder-she-clicked.save';
export interface ScoreEntry { score: number; kills: number; waves: number; elapsed: number; victory: boolean; difficulty?: Difficulty }
export interface SaveData { version: 2; settings: Settings; checkpoint: Checkpoint | null; highScores: ScoreEntry[] }
export interface SaveStorage { getItem(key: string): string | null; setItem(key: string, value: string): void }
export const defaultSave = (): SaveData => ({ version: 2, settings: defaultSettings(), checkpoint: null, highScores: [] });

const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const number = (value: unknown, max: number, integer = false): value is number => typeof value === 'number'
  && Number.isFinite(value) && value >= 0 && value <= max && (!integer || Number.isInteger(value));

function isCheckpoint(value: unknown): value is Checkpoint {
  return object(value) && number(value.completedWaves, WAVES.length, true)
    && number(value.health, 100, true) && value.health > 0
    && number(value.score, 10_000_000, true) && number(value.kills, 100_000, true) && number(value.elapsed, 86400)
    && (value.difficulty === undefined || isDifficulty(value.difficulty));
}
function isScore(value: unknown): value is ScoreEntry {
  return object(value) && number(value.score, 10_000_000, true) && number(value.kills, 100_000, true)
    && number(value.waves, WAVES.length, true) && number(value.elapsed, 86400) && typeof value.victory === 'boolean'
    && (value.difficulty === undefined || isDifficulty(value.difficulty));
}

/** Migrate v1, validate v2, and preserve newer saves. Storage never blocks play. */
export function parseSave(raw: string): SaveData | null {
  try {
    const value: unknown = JSON.parse(raw);
    if (!object(value) || (value.version !== 1 && value.version !== 2) || !object(value.settings)
      || typeof value.settings.mute !== 'boolean' || typeof value.settings.shake !== 'boolean'
      || (value.checkpoint !== null && !isCheckpoint(value.checkpoint))
      || !Array.isArray(value.highScores) || value.highScores.length > 5 || !value.highScores.every(isScore)) return null;
    const legacy = value.version === 1;
    const settings = value.settings;
    if (!legacy && (!isDifficulty(settings.difficulty) || !isGore(settings.gore)
      || !number(settings.masterVolume, 1) || !number(settings.effectsVolume, 1) || !number(settings.musicVolume, 1))) return null;
    return { version: 2,
      settings: legacy ? { ...defaultSettings(), mute: settings.mute as boolean, shake: settings.shake as boolean }
        : { mute: settings.mute as boolean, shake: settings.shake as boolean, difficulty: settings.difficulty as Difficulty,
          gore: settings.gore as Settings['gore'], masterVolume: settings.masterVolume as number,
          effectsVolume: settings.effectsVolume as number, musicVolume: settings.musicVolume as number },
      checkpoint: value.checkpoint ? { ...(value.checkpoint as Checkpoint), ...(legacy ? { difficulty: 'normal' as const } : {}) } : null,
      highScores: value.highScores.map(entry => ({ ...entry, ...(legacy ? { difficulty: 'normal' as const } : {}) }))
        .sort((a, b) => b.score - a.score) };
  } catch { return null; }
}

export class SaveManager {
  data = defaultSave();
  status: 'ok' | 'recovered' | 'unavailable' | 'newer' = 'ok';
  private storage?: SaveStorage;

  constructor(storage?: SaveStorage) {
    try {
      this.storage = storage ?? window.localStorage;
      const raw = this.storage.getItem(SAVE_KEY);
      if (raw !== null) {
        const parsed = parseSave(raw);
        if (parsed) {
          this.data = parsed;
          if (JSON.parse(raw).version === 1) this.save();
        } else {
          try { this.status = JSON.parse(raw)?.version > 2 ? 'newer' : 'recovered'; }
          catch { this.status = 'recovered'; }
        }
      }
    } catch { this.status = 'unavailable'; }
  }

  save() {
    // An older build must never overwrite a newer build's progress.
    if (this.status === 'newer') return false;
    try {
      if (!this.storage) return false;
      this.storage.setItem(SAVE_KEY, JSON.stringify(this.data));
      this.status = 'ok';
      return true;
    } catch { this.status = 'unavailable'; return false; }
  }

  record(entry: ScoreEntry) {
    this.data.highScores = [...this.data.highScores, { ...entry }]
      .sort((a, b) => b.score - a.score || b.waves - a.waves).slice(0, 5);
    this.save();
  }
}
