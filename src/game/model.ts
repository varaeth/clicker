import { ENEMIES, SPAWN_ROSTER, WEAPONS, type EnemyType, type WeaponId, type WaveDefinition, type LevelId } from './config';
import { DIFFICULTY, type Difficulty } from './settings';
import { containsProp, createProps, type Prop, type PropImpact } from './props';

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
export interface Blast { x: number; y: number; radius: number; distance: number }
export interface ShotResult { fired: boolean; impacts: Impact[]; hit?: Enemy; killed?: boolean; propImpacts?: PropImpact[]; blasts?: Blast[] }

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
    rocket: { ammo: WEAPONS.rocket.magazine, reloadLeft: 0, cooldown: 0 },
  };
  private spawnIn: number = RULES.firstSpawn;
  private nextId = 1;
  private spawnCount = 0;
  readonly props: Prop[];
  private switchCooldown = 0;

  constructor(private readonly random: () => number = Math.random,
    readonly wave?: WaveDefinition,
    readonly unlocked: readonly WeaponId[] = ['pistol', 'shotgun', 'machinegun', 'rocket'],
    readonly difficulty: Difficulty = 'normal', readonly environment: LevelId = 'graveyard') {
    this.props = createProps(environment);
  }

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
      const bossPace = ENEMIES[enemy.type].boss ? 1 + Math.sin(this.elapsed * (enemy.type === 'harvester' ? 3 : 2)) * 0.3 : 1;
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
    const propDamage = new Map<Prop, number>();
    const rocket = this.weapon.explosion;
    let rocketDepth = Math.max(0, Math.min(1, (y - 200) / 430));
    for (const offset of this.weapon.pellets) {
      const hit = this.enemies.filter(enemy => containsPoint(enemy, x + offset, y, DIFFICULTY[this.difficulty].hitbox))
        .sort((a, b) => b.distance - a.distance || b.id - a.id)[0];
      const prop = this.props.filter(prop => containsProp(prop, x + offset, y)).sort((a, b) => b.distance - a.distance)[0];
      if (prop && (!hit || prop.distance > hit.distance)) {
        propDamage.set(prop, (propDamage.get(prop) ?? 0) + this.weapon.damage);
        rocketDepth = prop.distance;
      } else if (hit) {
        damage.set(hit, (damage.get(hit) ?? 0) + this.weapon.damage);
        rocketDepth = hit.distance;
      }
    }
    const impacts: Impact[] = [];
    const propImpacts: PropImpact[] = [];
    const explosions: Array<Blast & { damage: number }> = [];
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
        if (exploded) {
          const center = enemyCenter(enemy);
          const blast = ENEMIES[enemy.type].explosion!;
          explosions.push({ ...center, radius: blast.radius * projectEnemy(enemy).scale, distance: enemy.distance, damage: blast.damage });
        }
      }
    };
    const applyPropDamage = (prop: Prop, amount: number) => {
      if (prop.health <= 0) return;
      prop.health = Math.max(0, prop.health - amount);
      const previous = propImpacts.find(impact => impact.prop.id === prop.id);
      if (previous) previous.destroyed = prop.health === 0;
      else propImpacts.push({ prop, destroyed: prop.health === 0 });
      if (prop.health === 0 && prop.type === 'barrel') {
        explosions.push({ x: prop.x, y: prop.y - prop.height / 2, radius: 210, distance: prop.distance, damage: 10 });
      }
    };
    for (const [enemy, amount] of damage) applyDamage(enemy, amount);
    for (const [prop, amount] of propDamage) applyPropDamage(prop, amount);
    const rocketBlast = rocket ? { x, y, radius: rocket.radius, distance: rocketDepth, damage: rocket.damage } : undefined;
    if (rocketBlast) explosions.push(rocketBlast);
    // Queued chain reactions score each enemy only once.
    for (let i = 0; i < explosions.length; i++) {
      const blast = explosions[i];
      for (const target of this.enemies) {
        if (blast === rocketBlast && damage.has(target)) continue;
        const point = enemyCenter(target);
        if (Math.abs(blast.distance - target.distance) <= 0.22
          && Math.hypot(point.x - blast.x, point.y - blast.y) <= blast.radius) applyDamage(target, blast.damage);
      }
      for (const prop of this.props) if (Math.abs(blast.distance - prop.distance) <= 0.22
        && Math.hypot(prop.x - blast.x, prop.y - prop.height / 2 - blast.y) <= blast.radius) applyPropDamage(prop, blast.damage);
    }
    this.enemies = this.enemies.filter(enemy => enemy.health > 0);
    return { fired: true, impacts, hit: impacts[0]?.enemy, killed: impacts[0]?.killed, propImpacts, blasts: explosions };
  }

  private spawn() {
    const type = this.wave ? this.wave.enemies[this.spawnCount++] : SPAWN_ROSTER[this.spawnCount++ % SPAWN_ROSTER.length];
    this.enemies.push({ id: this.nextId++, type, lane: this.random() * 2 - 1,
      distance: 0, health: ENEMIES[type].maxHealth, attackIn: 0 });
  }
}
