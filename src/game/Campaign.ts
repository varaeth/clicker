import { WAVES, unlockedWeapons } from './config';
import { Session, type ShotResult } from './model';

export interface Checkpoint {
  completedWaves: number; health: number; score: number; kills: number; elapsed: number;
}
export type CampaignPhase = 'playing' | 'break' | 'dead' | 'victory';
export const freshCheckpoint = (): Checkpoint => ({ completedWaves: 0, health: 100, score: 0, kills: 0, elapsed: 0 });

export class Campaign {
  session!: Session;
  phase: CampaignPhase = 'playing';
  checkpoint: Checkpoint;

  constructor(checkpoint: Checkpoint = freshCheckpoint(), private readonly random = Math.random) {
    this.checkpoint = { ...checkpoint };
    if (checkpoint.completedWaves >= WAVES.length) throw new Error('Completed campaigns must start a new run.');
    this.beginWave();
  }

  get waveNumber() { return WAVES.indexOf(this.session.wave!) + 1; }

  private beginWave() {
    const saved = this.checkpoint;
    this.session = new Session(this.random, WAVES[saved.completedWaves], unlockedWeapons(saved.completedWaves));
    this.session.health = saved.health;
    this.session.score = saved.score;
    this.session.kills = saved.kills;
    this.session.elapsed = saved.elapsed;
    this.phase = 'playing';
  }

  nextWave() {
    if (this.phase !== 'break') return;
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
    };
    this.phase = this.checkpoint.completedWaves === WAVES.length ? 'victory' : 'break';
  }
}
