import { WAVES, type EnemyType, type LevelId, type WaveDefinition } from './config';

export interface LevelDefinition {
  name: string;
  description: string;
  boss: EnemyType;
  waves: readonly WaveDefinition[];
}
export const LEVEL_ORDER: readonly LevelId[] = ['graveyard', 'farmhouse', 'hospital'];
export const LEVELS: Record<LevelId, LevelDefinition> = {
  graveyard: { name: 'Graveyard', description: 'Hold the gates. Put the Abomination to rest.', boss: 'abomination', waves: WAVES },
  farmhouse: { name: 'Abandoned Farmhouse', description: 'Burning fields. Heavy footsteps. The Harvester waits.', boss: 'harvester', waves: [
    { name: 'The old road', enemies: ['walker', 'runner', 'armoured', 'bloated', 'runner', 'brute'], spawnInterval: 1.6, maxEnemies: 5, speed: 1.1, attack: 1.05 },
    { name: 'Through the fields', enemies: ['runner', 'runner', 'bloated', 'armoured', 'brute', 'runner', 'bloated'], spawnInterval: 1.5, maxEnemies: 5, speed: 1.15, attack: 1.1 },
    { name: 'Rotten harvest', enemies: ['bloated', 'armoured', 'brute', 'runner', 'bloated', 'brute', 'runner', 'armoured'], spawnInterval: 1.4, maxEnemies: 6, speed: 1.2, attack: 1.1 },
    { name: 'At the barn', enemies: ['brute', 'runner', 'armoured', 'bloated', 'brute', 'runner', 'armoured', 'bloated'], spawnInterval: 1.3, maxEnemies: 6, speed: 1.25, attack: 1.15 },
    { name: 'The Harvester', enemies: ['runner', 'bloated', 'harvester', 'armoured', 'runner', 'brute', 'bloated'], spawnInterval: 1.5, maxEnemies: 6, speed: 1.15, attack: 1.1 },
  ] },
  hospital: { name: 'Forsaken Hospital', description: 'An empty ward. One last visiting hour.', boss: 'matron', waves: [
    { name: 'Triage', enemies: ['walker', 'armoured', 'runner', 'bloated', 'brute', 'runner', 'armoured'], spawnInterval: 1.5, maxEnemies: 5, speed: 1.15, attack: 1.1 },
    { name: 'Night shift', enemies: ['runner', 'brute', 'armoured', 'bloated', 'runner', 'brute', 'bloated', 'armoured'], spawnInterval: 1.4, maxEnemies: 6, speed: 1.2, attack: 1.1 },
    { name: 'Isolation', enemies: ['bloated', 'bloated', 'brute', 'runner', 'armoured', 'brute', 'runner', 'bloated'], spawnInterval: 1.3, maxEnemies: 6, speed: 1.2, attack: 1.15 },
    { name: 'Critical condition', enemies: ['brute', 'armoured', 'runner', 'brute', 'bloated', 'armoured', 'runner', 'brute'], spawnInterval: 1.3, maxEnemies: 6, speed: 1.25, attack: 1.15 },
    { name: 'The Matron', enemies: ['armoured', 'bloated', 'matron', 'runner', 'brute', 'bloated', 'runner'], spawnInterval: 1.6, maxEnemies: 6, speed: 1.15, attack: 1.1 },
  ] },
};
export const isLevel = (value: unknown): value is LevelId => LEVEL_ORDER.includes(value as LevelId);
export const nextLevel = (level: LevelId): LevelId | undefined => LEVEL_ORDER[LEVEL_ORDER.indexOf(level) + 1];
export const survivalLevel = (completed: number): LevelId => LEVEL_ORDER[Math.floor(completed / 5) % LEVEL_ORDER.length];

/** Finite, bounded rosters per wave; the run itself has no final wave. */
export function survivalWave(completed: number): WaveDefinition {
  const level = LEVELS[survivalLevel(completed)];
  const roster: EnemyType[] = ['walker', 'runner', 'bloated', 'armoured', 'runner', 'brute'];
  const count = Math.min(36, 6 + completed * 2);
  const enemies = Array.from({ length: count }, (_, index) => roster[(index + completed) % roster.length]);
  if ((completed + 1) % 5 === 0) enemies[Math.floor(count / 2)] = level.boss;
  return { name: `Survival ${completed + 1}`, enemies, spawnInterval: Math.max(0.65, 1.7 - completed * 0.06),
    maxEnemies: Math.min(10, 4 + Math.floor(completed / 2)), speed: Math.min(2, 1 + completed * 0.04), attack: Math.min(2, 1 + completed * 0.035) };
}
