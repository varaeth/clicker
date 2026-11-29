import Phaser from 'phaser';
import { ENEMIES, WEAPONS, type WeaponId } from './config';
import { enemyCenter, projectEnemy, type Enemy } from './model';
import type { Gore } from './settings';

export class CombatEffects {
  private objects = new Set<Phaser.GameObjects.GameObject>();
  private splats: Phaser.GameObjects.GameObject[] = [];
  shakeEnabled = false;
  gore: Gore = 'full';

  constructor(private readonly scene: Phaser.Scene) {}

  private track<T extends Phaser.GameObjects.GameObject>(object: T): T {
    // Bound particle/corpse objects even during automatic fire and chain reactions.
    while (this.objects.size >= 180) {
      const oldest = this.objects.values().next().value!;
      this.scene.tweens.killTweensOf(oldest);
      oldest.destroy();
      this.objects.delete(oldest);
    }
    this.objects.add(object);
    object.once(Phaser.GameObjects.Events.DESTROY, () => this.objects.delete(object));
    return object;
  }

  shot(weapon: WeaponId, x: number, y: number) {
    const flash = this.track(this.scene.add.graphics().setDepth(1000));
    const size = weapon === 'shotgun' ? 30 : 18;
    flash.fillStyle(0xf6ce71, 0.9).fillTriangle(646 - size, 607, 646, 568 - size, 646 + size, 607);
    flash.fillStyle(0xfff1cc).fillTriangle(636, 605, 646, 572, 656, 605);
    flash.lineStyle(1, 0xe5cd88, 0.3);
    for (const offset of WEAPONS[weapon].pellets) flash.lineBetween(646, 600, x + offset, y);
    this.scene.tweens.add({ targets: flash, alpha: 0, duration: 65, onComplete: () => flash.destroy() });
    if (this.shakeEnabled) this.scene.cameras.main.shake(65, WEAPONS[weapon].shake);
  }

  blood(enemy: Enemy, killed: boolean) {
    if (this.gore === 'off') return;
    const p = projectEnemy(enemy);
    const center = enemyCenter(enemy);
    if (killed) {
      const stain = this.scene.add.ellipse(center.x, p.y - 3, (38 + enemy.id % 15) * p.scale, 12 * p.scale, 0x633036, 0.65).setDepth(-5);
      this.splats.push(stain);
      while (this.splats.length > 36) this.splats.shift()!.destroy();
    }
    const count = this.gore === 'low' ? (killed ? 4 : 2) : (killed ? 12 : 6);
    for (let i = 0; i < count; i++) {
      const angle = i * 2.399;
      const length = (20 + i * 4) * p.scale;
      const drop = this.track(this.scene.add.circle(center.x, center.y, (2 + i % 3) * p.scale,
        i % 2 ? 0xb94a48 : 0x7c3037).setDepth(enemy.distance * 100 + 1));
      this.scene.tweens.add({ targets: drop, x: center.x + Math.cos(angle) * length,
        y: center.y + Math.sin(angle) * length + 30 * p.scale, alpha: 0, duration: 260 + i * 12,
        ease: 'Quad.Out', onComplete: () => drop.destroy() });
    }
  }

  death(enemy: Enemy, sprite: Phaser.GameObjects.Image) {
    if (this.gore === 'full') {
      const p = projectEnemy(enemy); const center = enemyCenter(enemy);
      for (const side of [-1, 1]) {
        const fragment = this.track(this.scene.add.ellipse(center.x + side * 20 * p.scale, center.y, 13 * p.scale, 27 * p.scale, ENEMIES[enemy.type].color).setDepth(500));
        this.scene.tweens.add({ targets: fragment, x: center.x + side * 65 * p.scale, y: p.y + 12,
          angle: side * 160, alpha: 0, duration: 520, ease: 'Quad.Out', onComplete: () => fragment.destroy() });
      }
    }
    this.track(sprite);
    this.scene.tweens.killTweensOf(sprite);
    this.scene.tweens.add({ targets: sprite, y: sprite.y + 35 * sprite.scaleY,
      angle: enemy.id % 2 ? 65 : -65, scaleX: sprite.scaleX * 0.7, scaleY: sprite.scaleY * 0.65,
      alpha: 0, duration: 360, ease: 'Quad.In', onComplete: () => sprite.destroy() });
  }

  blast(x: number, y: number, radius: number) {
    const ring = this.track(this.scene.add.circle(x, y, 12, 0xd2ad55, 0.15)
      .setStrokeStyle(4, 0xe2bb69, 0.8).setDepth(500));
    this.scene.tweens.add({ targets: ring, scale: radius / 12, alpha: 0, duration: 300,
      ease: 'Quad.Out', onComplete: () => ring.destroy() });
    if (this.shakeEnabled) this.scene.cameras.main.shake(160, 0.004);
  }

  rocket(x: number, y: number) {
    const projectile = this.track(this.scene.add.ellipse(646, 600, 10, 25, 0xe6c081).setDepth(2000));
    projectile.rotation = Math.atan2(y - 600, x - 646) + Math.PI / 2;
    this.scene.tweens.add({ targets: projectile, x, y, alpha: 0, duration: 120, onComplete: () => projectile.destroy() });
  }

  debris(x: number, y: number) {
    for (let i = 0; i < 8; i++) {
      const piece = this.track(this.scene.add.rectangle(x, y - 30, 5 + i % 3 * 3, 6, i % 2 ? 0x8d7955 : 0x78877a).setDepth(200));
      this.scene.tweens.add({ targets: piece, x: x + Math.cos(i * 2.4) * (35 + i * 6), y: y + 8,
        angle: i * 71, alpha: 0, duration: 450 + i * 40, onComplete: () => piece.destroy() });
    }
  }

  clearBlood() { this.splats.forEach(stain => stain.destroy()); this.splats = []; }

  hurt() {
    const border = this.track(this.scene.add.graphics().setDepth(2000));
    border.lineStyle(18, 0xa93c3c, 0.5).strokeRect(9, 9, 1262, 702);
    this.scene.tweens.add({ targets: border, alpha: 0, duration: 300, onComplete: () => border.destroy() });
  }

  clear() {
    for (const object of [...this.objects]) {
      this.scene.tweens.killTweensOf(object);
      object.destroy();
    }
    this.objects.clear();
    this.clearBlood();
    this.scene.cameras.main?.shakeEffect.reset();
  }
}
