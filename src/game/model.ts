export const RULES = {
  width: 1280, height: 720, playerHealth: 100,
  spawnInterval: 1.65, firstSpawn: 0.6, maxEnemies: 12,
  pistolDamage: 1, shotCooldown: 0.18,
} as const;

export const WALKER = {
  id: 'walker', name: 'Walker', maxHealth: 2, approachSpeed: 0.085,
  attackDamage: 10, attackInterval: 1.2, score: 100,
  texture: 'walker', hitbox: { width: 104, height: 176 },
} as const;

export interface Enemy {
  id: number;
  lane: number;
  distance: number;
  health: number;
  attackIn: number;
}

export function projectEnemy(enemy: Enemy) {
  const depth = Math.max(0, Math.min(1, enemy.distance));
  return {
    x: RULES.width / 2 + enemy.lane * (190 + 300 * depth),
    y: 320 + 322 * depth,
    scale: 0.32 + 1.18 * depth,
  };
}

export function containsPoint(enemy: Enemy, x: number, y: number): boolean {
  const position = projectEnemy(enemy);
  return Math.abs(x - position.x) <= WALKER.hitbox.width * position.scale / 2
    && y >= position.y - WALKER.hitbox.height * position.scale
    && y <= position.y;
}

/** The entire mutable session lives here; rendering never owns combat state. */
export class Session {
  health: number = RULES.playerHealth;
  score = 0;
  kills = 0;
  elapsed = 0;
  enemies: Enemy[] = [];
  private spawnIn: number = RULES.firstSpawn;
  private cooldown = 0;
  private nextId = 1;

  constructor(private readonly random: () => number = Math.random) {}

  get over() { return this.health <= 0; }
  get ready() { return !this.over && this.cooldown <= 0; }

  update(delta: number): number {
    if (this.over || !Number.isFinite(delta) || delta <= 0) return 0;
    // Ignore stalled-frame catch-up so returning to the tab never teleports enemies.
    const dt = Math.min(delta, 0.1);
    this.elapsed += dt;
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.spawnIn -= dt;
    if (this.spawnIn <= 0) {
      if (this.enemies.length < RULES.maxEnemies) this.spawn();
      this.spawnIn = RULES.spawnInterval;
    }
    let damage = 0;
    for (const enemy of this.enemies) {
      enemy.distance = Math.min(1, enemy.distance + WALKER.approachSpeed * dt);
      if (enemy.distance < 1) continue;
      enemy.attackIn -= dt;
      if (enemy.attackIn <= 0) {
        damage += WALKER.attackDamage;
        enemy.attackIn = WALKER.attackInterval;
      }
    }
    this.health = Math.max(0, this.health - damage);
    return damage;
  }

  shoot(x: number, y: number): { fired: boolean; hit?: Enemy; killed?: boolean } {
    if (!this.ready) return { fired: false };
    this.cooldown = RULES.shotCooldown;
    const hit = this.enemies.filter(enemy => containsPoint(enemy, x, y))
      .sort((a, b) => b.distance - a.distance || b.id - a.id)[0];
    if (!hit) return { fired: true };
    hit.health = Math.max(0, hit.health - RULES.pistolDamage);
    const killed = hit.health === 0;
    if (killed) {
      this.enemies = this.enemies.filter(enemy => enemy.id !== hit.id);
      this.score += WALKER.score;
      this.kills++;
    }
    return { fired: true, hit, killed };
  }

  private spawn() {
    this.enemies.push({ id: this.nextId++, lane: this.random() * 2 - 1,
      distance: 0, health: WALKER.maxHealth, attackIn: 0 });
  }
}
