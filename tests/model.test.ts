import { describe, expect, it } from 'vitest';
import { containsPoint, projectEnemy, RULES, Session, WALKER, type Enemy } from '../src/game/model';

const walker = (id = 1, distance = 0.5): Enemy => ({ id, type: 'walker', lane: 0, distance, health: 2, attackIn: 0 });
const advance = (session: Session, seconds: number, dt = 0.05) => {
  for (let i = 0; i < Math.round(seconds / dt); i++) session.update(dt);
};

describe('pistol combat', () => {
  it('requires two hits, removes a dead enemy and awards score only once', () => {
    const session = new Session();
    session.enemies.push(walker());
    expect(session.shoot(640, 440).killed).toBe(false);
    expect(session.enemies[0].health).toBe(1);
    advance(session, 0.2);
    expect(session.shoot(640, 440).killed).toBe(true);
    expect(session.enemies).toHaveLength(0);
    expect(session.score).toBe(WALKER.score);
    expect(session.kills).toBe(1);
    advance(session, 0.2);
    session.shoot(640, 440);
    expect(session.score).toBe(WALKER.score);
  });

  it('enforces cooldown even for missed shots', () => {
    const session = new Session();
    expect(session.shoot(0, 0).fired).toBe(true);
    expect(session.shoot(0, 0).fired).toBe(false);
    advance(session, 0.15);
    expect(session.ready).toBe(false);
    advance(session, 0.05);
    expect(session.ready).toBe(true);
  });

  it('hits only the frontmost overlapping enemy', () => {
    const session = new Session();
    session.enemies.push(walker(1, 0.5), walker(2, 0.6));
    expect(session.shoot(640, 440).hit?.id).toBe(2);
    expect(session.enemies.map(enemy => enemy.health)).toEqual([2, 1]);
  });

  it('uses scaled hitboxes and rejects shots outside the enemy', () => {
    const enemy = walker();
    const p = projectEnemy(enemy);
    expect(containsPoint(enemy, p.x, p.y - 10)).toBe(true);
    expect(containsPoint(enemy, p.x + 100, p.y)).toBe(false);
    expect(containsPoint(enemy, p.x, p.y + 1)).toBe(false);
    expect(containsPoint(enemy, p.x, p.y - 300)).toBe(false);
    expect(projectEnemy(walker(1, 1)).scale).toBeGreaterThan(p.scale);
  });
});

describe('enemy lifecycle and session', () => {
  it('spawns with a bounded population and varied lanes', () => {
    const session = new Session(() => 0.8);
    advance(session, 0.7);
    expect(session.enemies).toHaveLength(1);
    expect(session.enemies[0].lane).toBeCloseTo(0.6);
    expect(session.enemies[0].health).toBe(WALKER.maxHealth);
    expect(session.enemies[0].distance).toBeGreaterThan(0);
    session.health = 100_000;
    advance(session, 60);
    expect(session.enemies).toHaveLength(RULES.maxEnemies);
  });

  it('moves consistently across frame rates', () => {
    const a = new Session(() => 0.5);
    const b = new Session(() => 0.5);
    a.enemies.push(walker()); b.enemies.push(walker());
    advance(a, 1, 0.01); advance(b, 1, 0.05);
    expect(a.enemies[0].distance).toBeCloseTo(b.enemies[0].distance, 8);
  });

  it('attacks on arrival and respects the repeat attack interval', () => {
    const session = new Session();
    session.enemies.push(walker(1, 0.999));
    session.update(0.05);
    expect(session.health).toBe(90);
    advance(session, 1);
    expect(session.health).toBe(90);
    advance(session, 0.25);
    expect(session.health).toBe(80);
  });

  it('clamps damage at zero and freezes combat after death', () => {
    const session = new Session();
    session.enemies = Array.from({ length: 12 }, (_, i) => walker(i, 1));
    session.update(0.01);
    expect(session.health).toBe(0);
    expect(session.over).toBe(true);
    const elapsed = session.elapsed;
    session.update(0.1);
    expect(session.elapsed).toBe(elapsed);
    expect(session.shoot(640, 500).fired).toBe(false);
  });

  it('starts a fresh session with no inherited enemies, cooldown or score', () => {
    const old = new Session();
    old.health = 0; old.score = 500; old.enemies.push(walker());
    const fresh = new Session();
    expect(fresh.health).toBe(RULES.playerHealth);
    expect(fresh.score).toBe(0);
    expect(fresh.enemies).toHaveLength(0);
    expect(fresh.ready).toBe(true);
  });

  it('caps stall catch-up and ignores invalid deltas', () => {
    const session = new Session();
    session.update(60);
    expect(session.elapsed).toBe(0.1);
    session.update(NaN); session.update(-1);
    expect(session.elapsed).toBe(0.1);
  });
});
