export type EnemyType = 'walker' | 'runner' | 'armoured' | 'bloated' | 'brute' | 'abomination';
export type WeaponId = 'pistol' | 'shotgun' | 'machinegun';

export interface EnemyDefinition {
  name: string; maxHealth: number; approachSpeed: number; attackDamage: number;
  attackInterval: number; score: number; size: number; color: number;
  hitbox: { width: number; height: number }; explosion?: { radius: number; damage: number };
}

export const ENEMIES: Record<EnemyType, EnemyDefinition> = {
  walker: { name: 'Walker', maxHealth: 2, approachSpeed: 0.085, attackDamage: 10,
    attackInterval: 1.2, score: 100, size: 1, color: 0x89a87a, hitbox: { width: 104, height: 176 } },
  runner: { name: 'Runner', maxHealth: 1, approachSpeed: 0.16, attackDamage: 8,
    attackInterval: 0.9, score: 125, size: 0.85, color: 0xcb9e73, hitbox: { width: 104, height: 176 } },
  armoured: { name: 'Armoured', maxHealth: 4, approachSpeed: 0.065, attackDamage: 12,
    attackInterval: 1.4, score: 200, size: 1.1, color: 0x9cabb2, hitbox: { width: 104, height: 176 } },
  bloated: { name: 'Bloated', maxHealth: 2, approachSpeed: 0.07, attackDamage: 12,
    attackInterval: 1.5, score: 175, size: 1.15, color: 0xb8bb63, hitbox: { width: 120, height: 176 },
    explosion: { radius: 170, damage: 3 } },
  brute: { name: 'Brute', maxHealth: 15, approachSpeed: 0.055, attackDamage: 22,
    attackInterval: 1.8, score: 500, size: 1.35, color: 0xb28b8b, hitbox: { width: 120, height: 176 } },
  abomination: { name: 'Abomination', maxHealth: 40, approachSpeed: 0.045, attackDamage: 25,
    attackInterval: 1.6, score: 1500, size: 1.65, color: 0xb997c2, hitbox: { width: 120, height: 176 } },
};

export interface WeaponDefinition {
  name: string; damage: number; cooldown: number; magazine: number; reload: number;
  automatic: boolean; pellets: readonly number[]; shake: number;
}

export const WEAPONS: Record<WeaponId, WeaponDefinition> = {
  pistol: { name: 'Pistol', damage: 1, cooldown: 0.18, magazine: 12, reload: 1.1,
    automatic: false, pellets: [0], shake: 0.001 },
  shotgun: { name: 'Shotgun', damage: 1, cooldown: 0.65, magazine: 6, reload: 1.7,
    automatic: false, pellets: [-60, -30, 0, 30, 60], shake: 0.003 },
  machinegun: { name: 'Machine gun', damage: 1, cooldown: 0.095, magazine: 30, reload: 1.5,
    automatic: true, pellets: [0], shake: 0.0008 },
};

// Default combat simulation roster; the playable campaign uses WAVES below.
export const SPAWN_ROSTER: readonly EnemyType[] = [
  'walker', 'walker', 'runner', 'bloated', 'armoured', 'walker', 'runner', 'bloated', 'brute',
];

export interface WaveDefinition {
  name: string; enemies: readonly EnemyType[]; spawnInterval: number; maxEnemies: number;
  speed: number; attack: number;
}

export const WAVES: readonly WaveDefinition[] = [
  { name: 'At the gate', enemies: ['walker', 'walker', 'walker', 'walker'],
    spawnInterval: 2.2, maxEnemies: 3, speed: 1, attack: 1 },
  { name: 'Quick on their feet', enemies: ['walker', 'runner', 'walker', 'runner', 'walker', 'runner'],
    spawnInterval: 1.75, maxEnemies: 4, speed: 1.05, attack: 1 },
  { name: 'Rot and rust', enemies: ['walker', 'bloated', 'armoured', 'runner', 'bloated', 'armoured', 'walker', 'runner'],
    spawnInterval: 1.5, maxEnemies: 5, speed: 1.1, attack: 1.05 },
  { name: 'Heavy footsteps', enemies: ['runner', 'bloated', 'armoured', 'walker', 'brute', 'runner', 'bloated', 'armoured', 'runner'],
    spawnInterval: 1.35, maxEnemies: 6, speed: 1.15, attack: 1.1 },
  { name: 'The Abomination', enemies: ['walker', 'runner', 'bloated', 'abomination', 'armoured', 'runner', 'bloated', 'walker'],
    spawnInterval: 1.3, maxEnemies: 6, speed: 1.2, attack: 1.15 },
];

export function unlockedWeapons(completedWaves: number): WeaponId[] {
  return completedWaves >= 2 ? ['pistol', 'shotgun', 'machinegun']
    : completedWaves >= 1 ? ['pistol', 'shotgun'] : ['pistol'];
}
