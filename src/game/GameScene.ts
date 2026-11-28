import Phaser from 'phaser';
import { projectEnemy, RULES, Session } from './model';

function element<T extends HTMLElement>(id: string): T {
  const result = document.getElementById(id);
  if (!result) throw new Error(`Missing UI element: ${id}`);
  return result as T;
}

export class GameScene extends Phaser.Scene {
  private session?: Session;
  private sprites = new Map<number, Phaser.GameObjects.Image>();
  private crosshair!: Phaser.GameObjects.Graphics;
  private hitMarker!: Phaser.GameObjects.Graphics;
  private feedbackUntil = 0;
  private lastHealth = -1;
  private lastScore = -1;

  constructor() { super('game'); }

  create() {
    this.drawEnvironment();
    this.createWalkerTexture();
    this.crosshair = this.add.graphics().setDepth(10000).setVisible(false);
    this.crosshair.lineStyle(2, 0xf5e3aa, 1);
    this.crosshair.strokeCircle(0, 0, 13);
    for (const [x, y, ex, ey] of [[-21, 0, -7, 0], [7, 0, 21, 0], [0, -21, 0, -7], [0, 7, 0, 21]]) {
      this.crosshair.lineBetween(x, y, ex, ey);
    }
    this.crosshair.fillStyle(0xffffff).fillCircle(0, 0, 2);
    this.hitMarker = this.add.graphics().setDepth(9999).setVisible(false);
    this.hitMarker.lineStyle(3, 0xffffff);
    this.hitMarker.lineBetween(-7, -7, 7, 7).lineBetween(7, -7, -7, 7);

    const play = element<HTMLButtonElement>('play');
    play.disabled = false;
    const start = () => this.startSession();
    play.addEventListener('click', start);
    const shoot = (pointer: Phaser.Input.Pointer) => {
      if (!pointer.leftButtonDown() || !this.session) return;
      const shot = this.session.shoot(pointer.x, pointer.y);
      if (!shot.fired) return;
      this.feedbackUntil = this.time.now + 110;
      element('shot-status').textContent = shot.hit ? (shot.killed ? '+100 · Walker down' : 'Hit · One more shot') : 'Miss · Keep aiming';
      if (shot.hit) {
        this.hitMarker.setPosition(pointer.x, pointer.y).setVisible(true);
      }
      this.syncEnemies();
      this.updateHud();
    };
    this.input.on('pointerdown', shoot);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      play.removeEventListener('click', start);
      this.input.off('pointerdown', shoot);
      this.sprites.clear();
      this.input.setDefaultCursor('default');
    });
  }

  private startSession() {
    for (const sprite of this.sprites.values()) sprite.destroy();
    this.sprites.clear();
    this.session = new Session();
    this.lastHealth = this.lastScore = -1;
    this.feedbackUntil = 0;
    this.hitMarker.setVisible(false);
    element('overlay').hidden = true;
    element('hud').hidden = false;
    element('combat-info').hidden = false;
    element('shot-status').textContent = 'Ready · left click to fire';
    element('announcement').textContent = 'Game started. Aim with the mouse and left click to fire.';
    this.input.setDefaultCursor('none');
    this.updateHud();
  }

  update(_time: number, delta: number) {
    if (!this.session || this.session.over) return;
    const damage = this.session.update(delta / 1000);
    if (damage) this.cameras.main.flash(100, 120, 25, 20, false);
    this.syncEnemies();
    this.updateHud();
    const pointer = this.input.activePointer;
    this.crosshair.setPosition(pointer.x, pointer.y).setVisible(
      pointer.x >= 0 && pointer.x <= RULES.width && pointer.y >= 0 && pointer.y <= RULES.height,
    );
    if (this.time.now >= this.feedbackUntil) {
      this.hitMarker.setVisible(false);
      element('shot-status').textContent = 'Ready · left click to fire';
    }
    if (this.session.over) this.endSession();
  }

  private syncEnemies() {
    if (!this.session) return;
    const live = new Set(this.session.enemies.map(enemy => enemy.id));
    for (const [id, sprite] of this.sprites) {
      if (!live.has(id)) { sprite.destroy(); this.sprites.delete(id); }
    }
    for (const enemy of this.session.enemies) {
      let sprite = this.sprites.get(enemy.id);
      if (!sprite) {
        sprite = this.add.image(0, 0, 'walker').setOrigin(0.5, 1);
        this.sprites.set(enemy.id, sprite);
      }
      const p = projectEnemy(enemy);
      sprite.setPosition(p.x, p.y).setScale(p.scale).setDepth(enemy.distance * 100 + enemy.id * 0.0001);
      sprite.setTint(enemy.health === 1 ? 0xe4bd85 : 0xffffff);
    }
  }

  private updateHud() {
    if (!this.session) return;
    if (this.lastHealth !== this.session.health) {
      this.lastHealth = this.session.health;
      element('health').textContent = `${this.lastHealth} / 100`;
      element('health-fill').style.width = `${this.lastHealth}%`;
    }
    if (this.lastScore !== this.session.score) {
      this.lastScore = this.session.score;
      element('score').textContent = this.lastScore.toLocaleString();
    }
  }

  private endSession() {
    if (!this.session) return;
    this.crosshair.setVisible(false);
    this.hitMarker.setVisible(false);
    this.input.setDefaultCursor('default');
    element('panel-label').textContent = 'THE GRAVEYARD · GAME OVER';
    element('panel-title').textContent = 'The dead got closer.';
    const result = `Score: ${this.session.score.toLocaleString()} · Walkers killed: ${this.session.kills} · Survived: ${Math.floor(this.session.elapsed)}s`;
    element('panel-copy').textContent = result;
    element('play').innerHTML = 'Play Again <span aria-hidden="true">↗</span>';
    element('overlay').hidden = false;
    element('combat-info').hidden = true;
    element('announcement').textContent = `Game over. ${result}. Click Play Again to restart.`;
  }

  private createWalkerTexture() {
    if (this.textures.exists('walker')) return;
    const g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0x091916, 0.5).fillEllipse(64, 177, 112, 24);
    g.fillStyle(0x303e3a).fillRect(35, 119, 23, 56).fillRect(70, 119, 23, 56);
    g.fillStyle(0x17282a).fillRoundedRect(28, 164, 32, 16, 4).fillRoundedRect(68, 164, 32, 16, 4);
    g.fillStyle(0x718b64).fillRoundedRect(15, 66, 21, 68, 8).fillRoundedRect(92, 64, 21, 68, 8);
    g.fillStyle(0x546e5e).fillRoundedRect(32, 57, 64, 76, 10);
    g.fillStyle(0x89a87a).fillRoundedRect(38, 9, 52, 56, 13);
    g.fillStyle(0xb7ca8a).fillRect(45, 30, 12, 8).fillRect(71, 30, 12, 8);
    g.fillStyle(0x243631).fillRect(48, 31, 5, 6).fillRect(74, 31, 5, 6).fillRect(52, 49, 23, 6);
    g.fillStyle(0xc8d1aa).fillRect(57, 49, 5, 4).fillRect(68, 49, 4, 4);
    g.lineStyle(3, 0x344c42).lineBetween(61, 65, 58, 112).lineBetween(58, 112, 70, 120);
    g.generateTexture('walker', 128, 192);
    g.destroy();
  }

  private drawEnvironment() {
    const g = this.add.graphics();
    g.fillGradientStyle(0x14292d, 0x14292d, 0x44564a, 0x44564a).fillRect(0, 0, 1280, 720);
    g.fillStyle(0xd9d4a3, 0.85).fillCircle(975, 123, 46);
    g.fillStyle(0x193134, 0.6).fillEllipse(980, 152, 260, 35);
    g.fillStyle(0x253c39).fillTriangle(0, 332, 0, 240, 1280, 340).fillTriangle(1280, 340, 1280, 256, 0, 340);
    g.fillStyle(0x263e35).fillRect(0, 322, 1280, 398);
    g.fillStyle(0x344a3c).fillTriangle(515, 322, 765, 322, 1100, 720).fillTriangle(515, 322, 1100, 720, 180, 720);
    for (const [x, y, scale] of [[120, 375, 0.65], [1090, 395, 0.85], [230, 485, 1.2], [1030, 550, 1.5], [48, 625, 1.7]]) {
      g.fillStyle(0x152b28).fillEllipse(x, y + 7, 100 * scale, 22 * scale);
      g.fillStyle(0x596c5b).fillRoundedRect(x - 24 * scale, y - 64 * scale, 48 * scale, 70 * scale, 15 * scale);
      g.lineStyle(3 * scale, 0x354e40).lineBetween(x, y - 49 * scale, x, y - 17 * scale).lineBetween(x - 11 * scale, y - 38 * scale, x + 11 * scale, y - 38 * scale);
    }
    g.lineStyle(12, 0x162b2a);
    for (const x of [65, 1195]) {
      g.lineBetween(x, 340, x + 10, 90).lineBetween(x + 10, 160, x - 48, 100).lineBetween(x + 10, 220, x + 75, 135);
      g.lineStyle(6, 0x162b2a).lineBetween(x - 20, 130, x - 25, 67).lineBetween(x + 55, 160, x + 95, 162);
    }
    g.fillStyle(0x0e2220, 0.4).fillRect(0, 680, 1280, 40);
    // A fixed pistol silhouette anchors the stationary first-person perspective.
    g.fillStyle(0x142321).fillRoundedRect(616, 650, 60, 100, 12);
    g.fillStyle(0x82918a).fillRoundedRect(619, 601, 54, 85, 6);
    g.fillStyle(0x263b38).fillRect(626, 608, 40, 58);
    g.fillStyle(0xc4c7ab).fillRect(642, 596, 7, 17);
  }
}
