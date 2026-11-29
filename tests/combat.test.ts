import { describe, expect, it } from 'vitest';
import { ENEMIES, WEAPONS, type EnemyType, type WeaponId } from '../src/game/config';
import { enemyCenter, Session, type Enemy } from '../src/game/model';

function enemy(id: number, type: EnemyType, lane = 0, distance = 0.5): Enemy {
  return { id, type, lane, distance, health: ENEMIES[type].maxHealth, attackIn: 0 };
}
function advance(session: Session, seconds: number) {
  for (let i = 0; i < Math.round(seconds / 0.01); i++) session.update(0.01);
}
function select(session: Session, id: WeaponId) {
  session.selectWeapon(id);
  advance(session, 0.2);
}

describe('magazines and automatic reloads', () => {
  for (const id of Object.keys(WEAPONS) as WeaponId[]) {
    it(`${id} reloads automatically, blocks empty shots, and refills exactly once`, () => {
      const session = new Session();
      select(session, id);
      const definition = WEAPONS[id];
      for (let i = 0; i < definition.magazine; i++) {
        expect(session.shoot(0, 0).fired).toBe(true);
        if (i < definition.magazine - 1) advance(session, definition.cooldown + 0.02);
      }
      expect(session.weaponState.ammo).toBe(0);
      expect(session.weaponState.reloadLeft).toBe(definition.reload);
      expect(session.shoot(0, 0).fired).toBe(false);
      advance(session, definition.reload - 0.05);
      expect(session.weaponState.ammo).toBe(0);
      advance(session, 0.06);
      expect(session.weaponState.ammo).toBe(definition.magazine);
      expect(session.shoot(0, 0).fired).toBe(true);
      advance(session, 0.1);
      expect(session.weaponState.ammo).toBe(definition.magazine - 1);
    });
  }

  it('keeps ammunition and reload time across switches, including inactive reloads', () => {
    const session = new Session();
    session.weapons.pistol.ammo = 1;
    session.shoot(0, 0);
    session.selectWeapon('shotgun');
    expect(session.ready).toBe(false);
    advance(session, 0.2);
    session.shoot(0, 0);
    session.selectWeapon('pistol');
    expect(session.weapons.shotgun.ammo).toBe(5);
    expect(session.ready).toBe(false);
    advance(session, 1);
    expect(session.weaponState.ammo).toBe(12);
    expect(session.ready).toBe(true);
  });

  it('does not bypass a shotgun cooldown by changing weapons', () => {
    const session = new Session();
    select(session, 'shotgun');
    session.shoot(0, 0);
    session.selectWeapon('pistol');
    advance(session, 0.2);
    expect(session.shoot(0, 0).fired).toBe(false);
    advance(session, 0.5);
    expect(session.shoot(0, 0).fired).toBe(true);
  });

  it('resets every weapon on restart, and freezes reloads after death', () => {
    const session = new Session();
    session.weapons.pistol.ammo = 1;
    session.shoot(0, 0);
    session.health = 0;
    advance(session, 2);
    expect(session.weaponState.ammo).toBe(0);
    expect(session.weaponState.reloadLeft).toBe(WEAPONS.pistol.reload);
    const fresh = new Session();
    for (const id of Object.keys(WEAPONS) as WeaponId[]) {
      expect(fresh.weapons[id]).toEqual({ ammo: WEAPONS[id].magazine, cooldown: 0, reloadLeft: 0 });
    }
    expect(fresh.selected).toBe('pistol');
  });
});

describe('weapon targeting', () => {
  it('shotgun pellets hit adjacent enemies and multiple pellets damage a tough target', () => {
    const session = new Session();
    select(session, 'shotgun');
    session.enemies = [enemy(10, 'walker', -0.16), enemy(11, 'walker', 0.16)];
    const shot = session.shoot(640, 440);
    expect(shot.impacts).toHaveLength(2);
    expect(session.kills).toBe(2);
    expect(session.score).toBe(200);
    advance(session, 0.7);
    session.enemies = [enemy(12, 'brute')];
    session.shoot(640, 430);
    expect(session.enemies[0].health).toBe(10);
  });

  it('does not shoot through the front target during a shotgun shot', () => {
    const session = new Session();
    select(session, 'shotgun');
    session.enemies = [enemy(10, 'brute', 0, 0.5), enemy(11, 'brute', 0, 0.6)];
    session.enemies[1].health = 1;
    session.shoot(640, 440);
    expect(session.enemies).toHaveLength(1);
    expect(session.enemies[0].id).toBe(10);
    expect(session.enemies[0].health).toBe(15);
  });

  it('rejects nonfinite aiming coordinates without consuming ammunition', () => {
    const session = new Session();
    expect(session.shoot(NaN, 100).fired).toBe(false);
    expect(session.shoot(100, Infinity).fired).toBe(false);
    expect(session.weaponState.ammo).toBe(12);
  });
});

describe('enemy variety and explosions', () => {
  it('runner approaches faster while armour and brute require more damage', () => {
    const session = new Session();
    session.enemies = [enemy(10, 'runner'), enemy(11, 'walker'), enemy(12, 'armoured'), enemy(13, 'brute')];
    advance(session, 0.5);
    expect(session.enemies[0].distance).toBeGreaterThan(session.enemies[1].distance);
    expect(session.enemies[2].health).toBe(4);
    expect(session.enemies[3].health).toBe(15);
    expect(ENEMIES.brute.attackDamage).toBeGreaterThan(ENEMIES.walker.attackDamage);
  });

  it('explodes only on death and damages nearby enemies, with finite chain reactions', () => {
    const session = new Session();
    const bloated = enemy(10, 'bloated', -0.3);
    session.enemies = [bloated, enemy(11, 'bloated', 0), enemy(12, 'walker', 0.3),
      enemy(13, 'armoured', 0.4), enemy(14, 'walker', 1), enemy(15, 'walker', -0.3, 0)];
    const center = enemyCenter(bloated);
    expect(session.shoot(center.x, center.y).impacts[0].exploded).toBe(false);
    expect(session.kills).toBe(0);
    advance(session, 0.2);
    const shot = session.shoot(center.x, center.y);
    expect(shot.impacts.filter(impact => impact.exploded)).toHaveLength(2);
    expect(session.kills).toBe(3);
    expect(session.score).toBe(450);
    expect(session.enemies.find(target => target.id === 13)?.health).toBe(1);
    expect(session.enemies.find(target => target.id === 14)?.health).toBe(2);
    expect(session.enemies.find(target => target.id === 15)?.health).toBe(2);
    advance(session, 0.2);
    session.shoot(0, 0);
    expect(session.kills).toBe(3);
  });

  it('uses every non-boss type in a bounded repeating spawn roster', () => {
    const session = new Session(() => 0.5);
    session.health = 100_000;
    advance(session, 16);
    const types = new Set(session.enemies.map(target => target.type));
    expect([...types].sort()).toEqual(Object.keys(ENEMIES).filter(type => !ENEMIES[type as keyof typeof ENEMIES].boss).sort());
  });
});
