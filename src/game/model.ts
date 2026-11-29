import { ENEMIES, SPAWN_ROSTER, WEAPONS, type EnemyType, type WeaponId, type WaveDefinition } from './config';
import { DIFFICULTY, type Difficulty } from './settings';

export const RULES = {
  width: 1280, height: 720, playerHealth: 100,
  spawnInterval: 1.65, firstSpawn: 0.6, maxEnemies: 12,
} as const;

export const WALKER = ENEMIES.walker;

export interface Enemy {
  id: number; type: EnemyType; lane: number; distance: number; health: number; attackIn: number;
}
export interface WeaponState { ammo: number; reloadLeft: number; cooldown: number }
export interface Impact { enemy: Enemy; killed: boolean; exploded: boolean }
export interface ShotResult { fired: boolean; impacts: Impact[]; hit?: Enemy; killed?: boolean }

export function projectEnemy(enemy: Enemy) {
  const depth = Math.max(0, Math.min(1, enemy.distance));
  return {
    x: RULES.width / 2 + enemy.lane * (190 + 300 * depth),
    y: 320 + 322 * depth,
    scale: (0.32 + 1.18 * depth) * ENEMIES[enemy.type].size,
  };
}

export function containsPoint(enemy: Enemy, x: number, y: number, generosity = 1): boolean {
  const p = projectEnemy(enemy);
  const box = ENEMIES[enemy.type].hitbox;
  const center = p.y - box.height * p.scale / 2;
  return Math.abs(x - p.x) <= box.width * p.scale * generosity / 2
    && Math.abs(y - center) <= box.height * p.scale * generosity / 2;
}

export function enemyCenter(enemy: Enemy) {
  const p = projectEnemy(enemy);
  return { x: p.x, y: p.y - ENEMIES[enemy.type].hitbox.height * p.scale / 2 };
}

/** All combat state is independent of Phaser. A new Session is a clean restart. */
export class Session {
  health: number = RULES.playerHealth;
  score = 0;
  kills = 0;
  elapsed = 0;
  enemies: Enemy[] = [];
  selected: WeaponId = 'pistol';
  readonly weapons: Record<WeaponId, WeaponState> = {
    pistol: { ammo: WEAPONS.pistol.magazine, reloadLeft: 0, cooldown: 0 },
    shotgun: { ammo: WEAPONS.shotgun.magazine, reloadLeft: 0, cooldown: 0 },
    machinegun: { ammo: WEAPONS.machinegun.magazine, reloadLeft: 0, cooldown: 0 },
  };
  private spawnIn: number = RULES.firstSpawn;
  private nextId = 1;
  private spawnCount = 0;
  private switchCooldown = 0;

  constructor(private readonly random: () => number = Math.random,
    readonly wave?: WaveDefinition,
    readonly unlocked: readonly WeaponId[] = ['pistol', 'shotgun', 'machinegun'],
    readonly difficulty: Difficulty = 'normal') {}

  get over() { return this.health <= 0; }
  get remaining() { return this.wave ? this.wave.enemies.length - this.spawnCount + this.enemies.length : this.enemies.length; }
  get cleared() { return !!this.wave && this.spawnCount === this.wave.enemies.length && this.enemies.length === 0 && !this.over; }
  get weapon() { return WEAPONS[this.selected]; }
  get weaponState() { return this.weapons[this.selected]; }
  get ready() {
    const state = this.weaponState;
    return !this.over && !this.cleared && this.unlocked.includes(this.selected) && state.cooldown <= 0 && state.reloadLeft <= 0 && state.ammo > 0 && this.switchCooldown <= 0;
  }

  selectWeapon(id: WeaponId) {
    if (this.over || !this.unlocked.includes(id) || id === this.selected) return;
    this.selected = id;
    // Switching cannot bypass the previous shot's fire interval.
    this.switchCooldown = Math.max(this.switchCooldown, 0.12);
  }

  update(delta: number): number {
    if (this.over || this.cleared || !Number.isFinite(delta) || delta <= 0) return 0;
    const dt = Math.min(delta, 0.1);
    this.elapsed += dt;
    this.switchCooldown = Math.max(0, this.switchCooldown - dt);
    for (const id of Object.keys(this.weapons) as WeaponId[]) {
      const state = this.weapons[id];
      state.cooldown = Math.max(0, state.cooldown - dt);
      if (state.reloadLeft > 0) {
        state.reloadLeft = Math.max(0, state.reloadLeft - dt);
        if (state.reloadLeft < 0.00001) {
          state.reloadLeft = 0;
          state.ammo = WEAPONS[id].magazine;
        }
      }
    }
    this.spawnIn -= dt;
    if (this.spawnIn <= 0) {
      if (this.enemies.length < (this.wave?.maxEnemies ?? RULES.maxEnemies)
        && (!this.wave || this.spawnCount < this.wave.enemies.length)) this.spawn();
      this.spawnIn = (this.wave?.spawnInterval ?? RULES.spawnInterval) * DIFFICULTY[this.difficulty].spawnInterval;
    }
    let damage = 0;
    for (const enemy of this.enemies) {
      const definition = ENEMIES[enemy.type];
      const bossPace = enemy.type === 'abomination' ? 1 + Math.sin(this.elapsed * 2) * 0.3 : 1;
      enemy.distance = Math.min(1, enemy.distance + definition.approachSpeed * (this.wave?.speed ?? 1) * DIFFICULTY[this.difficulty].speed * bossPace * dt);
      if (enemy.distance < 1) continue;
      enemy.attackIn -= dt;
      if (enemy.attackIn <= 0) {
        damage += Math.round(definition.attackDamage * (this.wave?.attack ?? 1) * DIFFICULTY[this.difficulty].attack);
        enemy.attackIn = definition.attackInterval;
      }
    }
    this.health = Math.max(0, this.health - damage);
    return damage;
  }

  shoot(x: number, y: number): ShotResult {
    if (!this.ready || !Number.isFinite(x) || !Number.isFinite(y)) return { fired: false, impacts: [] };
    const state = this.weaponState;
    state.ammo--;
    state.cooldown = this.weapon.cooldown;
    this.switchCooldown = this.weapon.cooldown;
    if (state.ammo === 0) state.reloadLeft = this.weapon.reload;

    // Every pellet uses the same snapshot: later pellets cannot pass through a
    // target killed by this shot. Different pellets can hit adjacent enemies.
    const damage = new Map<Enemy, number>();
    for (const offset of this.weapon.pellets) {
      const hit = this.enemies.filter(enemy => containsPoint(enemy, x + offset, y, DIFFICULTY[this.difficulty].hitbox))
        .sort((a, b) => b.distance - a.distance || b.id - a.id)[0];
      if (hit) damage.set(hit, (damage.get(hit) ?? 0) + this.weapon.damage);
    }
    const impacts: Impact[] = [];
    const explosions: Enemy[] = [];
    const applyDamage = (enemy: Enemy, amount: number) => {
      if (enemy.health <= 0) return;
      enemy.health = Math.max(0, enemy.health - amount);
      const killed = enemy.health === 0;
      const exploded = killed && !!ENEMIES[enemy.type].explosion;
      const previous = impacts.find(impact => impact.enemy.id === enemy.id);
      if (previous) { previous.killed = killed; previous.exploded = exploded; }
      else impacts.push({ enemy, killed, exploded });
      if (killed) {
        this.score += ENEMIES[enemy.type].score;
        this.kills++;
        if (exploded) explosions.push(enemy);
      }
    };
    for (const [enemy, amount] of damage) applyDamage(enemy, amount);
    // Queued chain reactions score each enemy only once.
    for (let i = 0; i < explosions.length; i++) {
      const source = explosions[i];
      const blast = ENEMIES[source.type].explosion!;
      const center = enemyCenter(source);
      const radius = blast.radius * projectEnemy(source).scale;
      for (const target of this.enemies) {
        const point = enemyCenter(target);
        if (Math.abs(source.distance - target.distance) <= 0.22
          && Math.hypot(point.x - center.x, point.y - center.y) <= radius) applyDamage(target, blast.damage);
      }
    }
    this.enemies = this.enemies.filter(enemy => enemy.health > 0);
    return { fired: true, impacts, hit: impacts[0]?.enemy, killed: impacts[0]?.killed };
  }

  private spawn() {
    const type = this.wave ? this.wave.enemies[this.spawnCount++] : SPAWN_ROSTER[this.spawnCount++ % SPAWN_ROSTER.length];
    this.enemies.push({ id: this.nextId++, type, lane: this.random() * 2 - 1,
      distance: 0, health: ENEMIES[type].maxHealth, attackIn: 0 });
  }
}
