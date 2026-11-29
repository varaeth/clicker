export type Difficulty = 'easy' | 'normal' | 'hard';
export type Gore = 'off' | 'low' | 'full';
export interface Settings {
  mute: boolean; shake: boolean; difficulty: Difficulty; gore: Gore;
  masterVolume: number; effectsVolume: number; musicVolume: number;
}

export const defaultSettings = (): Settings => ({
  mute: false, shake: false, difficulty: 'normal', gore: 'full',
  masterVolume: 0.7, effectsVolume: 0.8, musicVolume: 0.5,
});

export const DIFFICULTY = {
  easy: { speed: 0.75, attack: 0.6, spawnInterval: 1.3, hitbox: 1.25 },
  normal: { speed: 1, attack: 1, spawnInterval: 1, hitbox: 1 },
  hard: { speed: 1.2, attack: 1.4, spawnInterval: 0.8, hitbox: 1 },
} as const;

export const isDifficulty = (value: unknown): value is Difficulty => value === 'easy' || value === 'normal' || value === 'hard';
export const isGore = (value: unknown): value is Gore => value === 'off' || value === 'low' || value === 'full';

export function soundVolume(settings: Settings) {
  return settings.mute ? 0 : settings.masterVolume * settings.effectsVolume;
}
