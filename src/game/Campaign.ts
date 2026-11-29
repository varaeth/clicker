import { unlockedWeapons, type GameMode, type LevelId } from './config';
import { LEVELS, survivalLevel, survivalWave } from './levels';
import { Session, type ShotResult } from './model';
import type { Difficulty } from './settings';

export interface Checkpoint {
  completedWaves: number; health: number; score: number; kills: number; elapsed: number; difficulty: Difficulty; levelId: LevelId;
}
export type CampaignPhase = 'playing' | 'break' | 'dead' | 'victory';
export const freshCheckpoint = (levelId: LevelId = 'graveyard'): Checkpoint => ({ completedWaves: 0, health: 100, score: 0, kills: 0, elapsed: 0, difficulty: 'normal', levelId });

export class Campaign {
  session!: Session;
  phase: CampaignPhase = 'playing';
  checkpoint: Checkpoint;
  private waveIndex = 0;

  constructor(checkpoint: Checkpoint = freshCheckpoint(), private readonly random = Math.random,
    private difficulty: Difficulty = checkpoint.difficulty, readonly mode: GameMode = 'campaign') {
    this.checkpoint = { ...checkpoint };
    if (mode === 'campaign' && checkpoint.completedWaves >= this.level.waves.length) throw new Error('Completed campaigns must start a new run.');
    this.beginWave();
  }

  get waveNumber() { return this.waveIndex + 1; }
  get levelId(): LevelId { return this.mode === 'survival' ? survivalLevel(this.waveIndex) : this.checkpoint.levelId; }
  get level() { return LEVELS[this.levelId]; }

  private beginWave() {
    const saved = this.checkpoint;
    this.waveIndex = saved.completedWaves;
    this.session = new Session(this.random, this.mode === 'survival' ? survivalWave(this.waveIndex) : this.level.waves[this.waveIndex],
      this.mode === 'survival' ? ['pistol', 'shotgun', 'machinegun', 'rocket'] : unlockedWeapons(saved.completedWaves, this.levelId), this.difficulty, this.levelId);
    this.session.health = saved.health;
    this.session.score = saved.score;
    this.session.kills = saved.kills;
    this.session.elapsed = saved.elapsed;
    this.phase = 'playing';
  }

  nextWave(difficulty: Difficulty = this.difficulty) {
    if (this.phase !== 'break') return;
    this.difficulty = difficulty;
    this.checkpoint.difficulty = difficulty;
    this.beginWave();
  }

  update(delta: number) {
    if (this.phase !== 'playing') return 0;
    const damage = this.session.update(delta);
    this.resolve();
    return damage;
  }

  shoot(x: number, y: number): ShotResult {
    if (this.phase !== 'playing') return { fired: false, impacts: [] };
    const shot = this.session.shoot(x, y);
    this.resolve();
    return shot;
  }

  private resolve() {
    if (this.session.over) { this.phase = 'dead'; return; }
    if (!this.session.cleared) return;
    this.checkpoint = {
      completedWaves: this.checkpoint.completedWaves + 1,
      health: Math.min(100, this.session.health + 20), score: this.session.score,
      kills: this.session.kills, elapsed: this.session.elapsed,
      difficulty: this.session.difficulty,
      levelId: this.checkpoint.levelId,
    };
    this.phase = this.mode === 'campaign' && this.checkpoint.completedWaves === this.level.waves.length ? 'victory' : 'break';
  }
}
