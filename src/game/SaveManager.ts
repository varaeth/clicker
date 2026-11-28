import { WAVES } from './config';
import type { Checkpoint } from './Campaign';

export const SAVE_KEY = 'murder-she-clicked.save';
export interface Settings { mute: boolean; shake: boolean }
export interface ScoreEntry { score: number; kills: number; waves: number; elapsed: number; victory: boolean }
export interface SaveData { version: 1; settings: Settings; checkpoint: Checkpoint | null; highScores: ScoreEntry[] }
export interface SaveStorage { getItem(key: string): string | null; setItem(key: string, value: string): void }
export const defaultSave = (): SaveData => ({ version: 1, settings: { mute: false, shake: false }, checkpoint: null, highScores: [] });

const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const number = (value: unknown, max: number, integer = false): value is number => typeof value === 'number'
  && Number.isFinite(value) && value >= 0 && value <= max && (!integer || Number.isInteger(value));

function isCheckpoint(value: unknown): value is Checkpoint {
  return object(value) && number(value.completedWaves, WAVES.length, true)
    && number(value.health, 100, true) && value.health > 0
    && number(value.score, 10_000_000, true) && number(value.kills, 100_000, true) && number(value.elapsed, 86400);
}
function isScore(value: unknown): value is ScoreEntry {
  return object(value) && number(value.score, 10_000_000, true) && number(value.kills, 100_000, true)
    && number(value.waves, WAVES.length, true) && number(value.elapsed, 86400) && typeof value.victory === 'boolean';
}

/** Unknown versions/corrupt saves recover to a safe fresh game. No storage access can block play. */
export function parseSave(raw: string): SaveData | null {
  try {
    const value: unknown = JSON.parse(raw);
    if (!object(value) || value.version !== 1 || !object(value.settings)
      || typeof value.settings.mute !== 'boolean' || typeof value.settings.shake !== 'boolean'
      || (value.checkpoint !== null && !isCheckpoint(value.checkpoint))
      || !Array.isArray(value.highScores) || value.highScores.length > 5 || !value.highScores.every(isScore)) return null;
    return { version: 1, settings: { mute: value.settings.mute, shake: value.settings.shake },
      checkpoint: value.checkpoint as Checkpoint | null,
      highScores: [...value.highScores].sort((a, b) => b.score - a.score) };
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
    this.data.highScores = [...this.data.highScores, { ...entry }]
      .sort((a, b) => b.score - a.score || b.waves - a.waves).slice(0, 5);
    this.save();
  }
}
