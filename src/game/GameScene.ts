import Phaser from 'phaser';
import { containsPoint, projectEnemy, RULES, Session } from './model';
import { ENEMIES, WAVES, WEAPONS, type EnemyType, type WeaponId } from './config';
import { CombatEffects } from './CombatEffects';
import { CombatAudio } from './CombatAudio';
import { Campaign, freshCheckpoint, type Checkpoint } from './Campaign';
import { SaveManager } from './SaveManager';
import { GameUI, element, type MenuContent, type UIAction } from './GameUI';
import { DIFFICULTY, isDifficulty, isGore, soundVolume } from './settings';
import { FullscreenControl } from './FullscreenControl';

export class GameScene extends Phaser.Scene {
  private session?: Session;
  private sprites = new Map<number, Phaser.GameObjects.Image>();
  private crosshair!: Phaser.GameObjects.Graphics;
  private hitMarker!: Phaser.GameObjects.Graphics;
  private feedbackUntil = 0;
  private lastHealth = -1;
  private lastScore = -1;
  private effects!: CombatEffects;
  private audio!: CombatAudio;
  private fireHeld = false;
  private pointerInside = false;
  private hitUntil = new Map<number, number>();
  private gun!: Phaser.GameObjects.Graphics;
  private campaign?: Campaign;
  private saves!: SaveManager;
  private ui!: GameUI;
  private mode: 'menu' | 'playing' | 'paused' | 'break' | 'results' = 'menu';
  private screen?: MenuContent;
  private returnScreen?: MenuContent;

  constructor() { super('game'); }

  create() {
    this.drawEnvironment();
    this.gun = this.add.graphics().setDepth(200);
    this.drawWeapon('pistol');
    for (const type of Object.keys(ENEMIES) as EnemyType[]) this.createEnemyTexture(type);
    this.effects = new CombatEffects(this);
    this.audio = new CombatAudio(this);
    // Our pause menu owns audio resumption as well as gameplay resumption.
    this.sound.pauseOnBlur = false;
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

    this.saves = new SaveManager();
    this.ui = new GameUI(action => this.onAction(action));
    const fullscreen = new FullscreenControl(element('app'), element('display-status'));
    const shoot = (pointer: Phaser.Input.Pointer) => {
      if (!pointer.leftButtonDown() || this.mode !== 'playing' || !this.session || this.session.over) return;
      this.pointerInside = true;
      this.fireHeld = true;
      this.fire();
    };
    const release = () => { this.fireHeld = false; };
    const leave = () => { release(); this.pointerInside = false; this.crosshair.setVisible(false); };
    const enter = () => { this.pointerInside = true; };
    const autoPause = () => {
      leave();
      if (this.mode === 'playing') this.onAction('pause');
    };
    const visibility = () => { if (document.hidden) autoPause(); };
    const bindings: Array<() => void> = [];
    for (const id of Object.keys(WEAPONS) as WeaponId[]) {
      const button = element<HTMLButtonElement>(`weapon-${id}`);
      const select = () => {
        release();
        if (this.mode !== 'playing' || !this.session?.unlocked.includes(id)) return;
        this.session?.selectWeapon(id);
        this.drawWeapon(id);
        this.updateHud();
      };
      button.addEventListener('click', select);
      bindings.push(() => button.removeEventListener('click', select));
    }
    const shake = element<HTMLInputElement>('shake');
    const toggleShake = () => this.saveSettings();
    shake.addEventListener('change', toggleShake);
    const mute = element<HTMLInputElement>('mute');
    const toggleMute = () => {
      if (!mute.checked) this.audio.unlock();
      this.saveSettings();
    };
    mute.addEventListener('change', toggleMute);
    shake.checked = this.saves.data.settings.shake;
    mute.checked = this.saves.data.settings.mute;
    const settings = this.saves.data.settings;
    element<HTMLSelectElement>('difficulty').value = settings.difficulty;
    element<HTMLSelectElement>('gore').value = settings.gore;
    for (const [id, value] of [['master-volume', settings.masterVolume], ['effects-volume', settings.effectsVolume], ['music-volume', settings.musicVolume]] as const) {
      element<HTMLInputElement>(id).value = String(value * 100);
    }
    const changeSettings = () => this.saveSettings();
    for (const id of ['difficulty', 'gore', 'master-volume', 'effects-volume', 'music-volume']) {
      const control = element(id);
      const event = id.endsWith('volume') ? 'input' : 'change';
      control.addEventListener(event, changeSettings);
      bindings.push(() => control.removeEventListener(event, changeSettings));
    }
    this.applySettings();
    this.input.on('pointerdown', shoot);
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);
    this.input.on('gameout', leave);
    this.input.on('gameover', enter);
    this.input.on('pointermove', enter);
    window.addEventListener('pointerup', release);
    window.addEventListener('blur', autoPause);
    document.addEventListener('visibilitychange', visibility);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.ui.destroy();
      fullscreen.destroy();
      this.input.off('pointerdown', shoot);
      this.input.off('pointerup', release);
      this.input.off('pointerupoutside', release);
      this.input.off('gameout', leave);
      this.input.off('gameover', enter);
      this.input.off('pointermove', enter);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('blur', autoPause);
      document.removeEventListener('visibilitychange', visibility);
      shake.removeEventListener('change', toggleShake);
      mute.removeEventListener('change', toggleMute);
      bindings.forEach(remove => remove());
      this.effects.clear();
      this.sound.removeAll();
      this.sprites.clear();
      this.input.setDefaultCursor('default');
    });
    this.showMain();
  }

  private clearBattle() {
    this.fireHeld = false;
    this.effects.clear();
    this.sound.removeAll();
    this.hitUntil.clear();
    for (const sprite of this.sprites.values()) this.tweens.killTweensOf(sprite);
    for (const sprite of this.sprites.values()) sprite.destroy();
    this.sprites.clear();
  }

  private startSession(checkpoint: Checkpoint = freshCheckpoint()) {
    checkpoint = { ...checkpoint, difficulty: this.saves.data.settings.difficulty };
    this.campaign = new Campaign(checkpoint);
    this.saves.data.checkpoint = { ...checkpoint };
    this.saves.save();
    this.activateWave();
  }

  private activateWave() {
    this.tweens.timeScale = 1;
    this.time.paused = false;
    this.clearBattle();
    this.session = this.campaign!.session;
    this.mode = 'playing';
    this.audio.unlock();
    this.drawWeapon('pistol');
    this.lastHealth = this.lastScore = -1;
    this.feedbackUntil = 0;
    this.hitMarker.setVisible(false);
    this.ui.playing();
    element('shot-status').textContent = 'Ready · left click to fire';
    element('announcement').textContent = 'Game started. Aim with the mouse and left click to fire.';
    this.input.setDefaultCursor('none');
    this.updateHud();
    this.updateSaveStatus();
  }

  private fire() {
    if (!this.session || !this.pointerInside || this.mode !== 'playing') return;
    const pointer = this.input.activePointer;
    const point = pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
    if (point.x < 0 || point.x > RULES.width || point.y < 0 || point.y > RULES.height) return;
    const shot = this.campaign!.shoot(point.x, point.y);
    if (!shot.fired) return;
    this.hitMarker.setVisible(false);
    this.effects.shot(this.session.selected, point.x, point.y);
    this.audio.play(this.session.selected);
    this.feedbackUntil = this.time.now + 350;
    const deaths = shot.impacts.filter(impact => impact.killed);
    const reward = deaths.reduce((total, impact) => total + ENEMIES[impact.enemy.type].score, 0);
    element('shot-status').textContent = deaths.length ? `+${reward} · ${deaths.length > 1 ? `${deaths.length} kills` : `${ENEMIES[deaths[0].enemy.type].name} down`}`
      : shot.hit ? 'Hit · Keep firing' : 'Miss · Keep aiming';
    if (shot.hit) {
      this.audio.play('impact');
      this.hitMarker.setPosition(point.x, point.y).setVisible(true);
    }
    for (const impact of shot.impacts) {
      const enemy = impact.enemy;
      this.effects.blood(enemy, impact.killed);
      const sprite = this.sprites.get(enemy.id);
      if (impact.killed) {
        if (sprite) { this.effects.death(enemy, sprite); this.sprites.delete(enemy.id); }
        this.hitUntil.delete(enemy.id);
      } else if (sprite) {
        this.hitUntil.set(enemy.id, this.time.now + 120);
        this.tweens.killTweensOf(sprite);
        sprite.setAngle(enemy.id % 2 ? -8 : 8);
        this.tweens.add({ targets: sprite, angle: 0, duration: 120, ease: 'Quad.Out' });
      }
      if (impact.exploded) { this.effects.explosion(enemy); this.audio.play('blast'); }
    }
    this.syncEnemies();
    this.updateHud();
    this.resolveCampaign();
  }

  update(_time: number, delta: number) {
    if (!this.session || this.mode !== 'playing') return;
    const damage = this.campaign!.update(delta / 1000);
    if (damage) this.effects.hurt();
    if (this.fireHeld && this.session.weapon.automatic) this.fire();
    this.syncEnemies();
    this.updateHud();
    const pointer = this.input.activePointer;
    const point = pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
    this.crosshair.setPosition(point.x, point.y).setVisible(this.pointerInside && this.mode === 'playing');
    const target = this.pointerInside ? this.session.enemies.filter(enemy => containsPoint(enemy, point.x, point.y, DIFFICULTY[this.session!.difficulty].hitbox))
      .sort((a, b) => b.distance - a.distance)[0] : undefined;
    element('target-info').textContent = target ? `${ENEMIES[target.type].name} · ${target.health} HP` : '';
    if (this.time.now >= this.feedbackUntil) {
      this.hitMarker.setVisible(false);
      element('shot-status').textContent = this.session.weapon.automatic ? 'Hold left mouse to fire' : 'Left click to fire';
    }
    this.resolveCampaign();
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
        sprite = this.add.image(0, 0, enemy.type).setOrigin(0.5, 1);
        this.sprites.set(enemy.id, sprite);
      }
      const p = projectEnemy(enemy);
      sprite.setPosition(p.x, p.y).setScale(p.scale).setDepth(enemy.distance * 100 + enemy.id * 0.0001);
      sprite.setTint((this.hitUntil.get(enemy.id) ?? 0) > this.time.now ? 0xffdfc0 : 0xffffff);
    }
  }

  private updateHud() {
    if (!this.session) return;
    element('wave-display').textContent = `WAVE ${this.campaign!.waveNumber} / ${WAVES.length}`;
    element('remaining').textContent = `${this.session.remaining} enemies remaining · ${this.session.difficulty}`;
    const boss = this.session.enemies.find(enemy => enemy.type === 'abomination');
    element('boss').hidden = !boss || this.mode !== 'playing';
    if (boss) {
      element('boss-label').textContent = `ABOMINATION · ${boss.health} / ${ENEMIES.abomination.maxHealth}`;
      element('boss-fill').style.width = `${boss.health / ENEMIES.abomination.maxHealth * 100}%`;
    }
    const state = this.session.weaponState;
    this.gun.setPosition(0, state.reloadLeft > 0 ? 25 : 0).setAlpha(state.reloadLeft > 0 ? 0.6 : 1);
    element('ammo').textContent = `${this.session.weapon.name.toUpperCase()}  ${state.ammo} / ${this.session.weapon.magazine}`;
    element('reload-status').textContent = state.reloadLeft > 0 ? `Reloading… ${state.reloadLeft.toFixed(1)}s` : 'Unlimited reserve';
    element('reload-fill').style.width = `${state.reloadLeft > 0 ? (1 - state.reloadLeft / this.session.weapon.reload) * 100 : 100}%`;
    for (const id of Object.keys(WEAPONS) as WeaponId[]) {
      const button = element<HTMLButtonElement>(`weapon-${id}`);
      button.setAttribute('aria-pressed', String(id === this.session.selected));
      const weaponState = this.session.weapons[id];
      button.disabled = !this.session.unlocked.includes(id);
      button.querySelector('small')!.textContent = button.disabled ? `Clear wave ${id === 'shotgun' ? 1 : 2}`
        : weaponState.reloadLeft > 0 ? 'Reloading…' : `${weaponState.ammo} / ${WEAPONS[id].magazine}`;
    }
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

  private stopInput() {
    this.crosshair.setVisible(false);
    this.hitMarker.setVisible(false);
    this.fireHeld = false;
    this.cameras.main.shakeEffect.reset();
    element('target-info').textContent = '';
    this.input.setDefaultCursor('default');
  }

  private showScreen(content: MenuContent) {
    this.screen = content;
    this.stopInput();
    this.ui.show(content);
    this.updateSaveStatus();
  }

  private showMain() {
    this.mode = 'menu';
    this.time.paused = false;
    this.tweens.timeScale = 1;
    this.clearBattle();
    this.session = undefined;
    this.campaign = undefined;
    element('hud').hidden = true;
    const checkpoint = this.saves.data.checkpoint;
    const continuing = checkpoint && checkpoint.completedWaves < WAVES.length;
    this.showScreen({ tag: 'THE GRAVEYARD · FIVE WAVES', title: 'Keep the dead at a distance.',
      copy: continuing ? `Continue from the start of wave ${checkpoint.completedWaves + 1}.\nYour completed waves, score and weapon unlocks are saved.`
        : 'Aim with your mouse. Left click to shoot.\nClear five waves and face the Abomination.',
      actions: [
        { label: continuing ? 'Continue' : checkpoint ? 'Play Again' : 'Play', action: 'play' },
        ...(checkpoint ? [{ label: 'New Game', action: 'new' as const }] : []),
        { label: 'High Scores', action: 'scores' }, { label: 'Settings', action: 'settings' },
      ] });
  }

  private onAction(action: UIAction) {
    if (action === 'play' || action === 'again') {
      const checkpoint = this.saves.data.checkpoint;
      this.startSession(checkpoint && checkpoint.completedWaves < WAVES.length ? checkpoint : freshCheckpoint());
    } else if (action === 'new') {
      this.showScreen({ tag: 'NEW GAME', title: 'Start over at the gate?',
        copy: 'This replaces your campaign checkpoint and weapon unlocks.\nYour high scores and settings will be kept.',
        actions: [{ label: 'Start New Game', action: 'confirm' }, { label: 'Cancel', action: 'cancel' }] });
    } else if (action === 'confirm') this.startSession();
    else if (action === 'cancel' || action === 'menu') this.showMain();
    else if (action === 'pause' && this.mode === 'playing') {
      this.mode = 'paused';
      this.time.paused = true;
      // Keep the tween manager's clock ticking while its animations are frozen.
      // This prevents elapsed pause time being applied to effects on resume.
      this.tweens.timeScale = 0;
      this.sound.pauseAll();
      this.showScreen({ tag: 'PAUSED', title: 'Take a breath.',
        copy: 'The graveyard can wait.\nReturning to the menu keeps your last wave checkpoint.',
        actions: [{ label: 'Resume', action: 'resume' }, { label: 'Settings', action: 'settings' }, { label: 'Return to Main Menu', action: 'menu' }] });
    } else if (action === 'resume' && this.mode === 'paused') {
      this.mode = 'playing';
      this.time.paused = false;
      this.tweens.timeScale = 1;
      this.sound.resumeAll();
      this.audio.unlock();
      this.ui.playing();
      this.input.setDefaultCursor('none');
    } else if (action === 'next' && this.campaign?.phase === 'break') {
      this.campaign.nextWave(this.saves.data.settings.difficulty);
      this.saves.data.checkpoint = { ...this.campaign.checkpoint };
      this.saves.save();
      this.activateWave();
    } else if (action === 'settings' || action === 'scores') {
      this.returnScreen = this.screen;
      const scores = action === 'scores';
      this.ui.scores(this.saves.data.highScores);
      this.showScreen({ tag: scores ? 'PERSONAL BESTS' : 'SETTINGS', title: scores ? 'High Scores' : 'Make yourself comfortable.',
        copy: scores ? (this.saves.data.highScores.length ? 'Your five best runs on this browser.' : 'No scores yet. Finish a run to set one.')
          : 'Choose your comfort settings. Changes are remembered.',
        actions: [{ label: 'Back', action: 'back' }], detail: scores ? 'scores' : 'settings' });
    } else if (action === 'back') {
      if (this.returnScreen) this.showScreen(this.returnScreen);
      else this.showMain();
    }
  }

  private resolveCampaign() {
    if (this.mode !== 'playing' || !this.campaign || this.campaign.phase === 'playing') return;
    const campaign = this.campaign;
    const session = campaign.session;
    if (campaign.phase === 'break') {
      this.mode = 'break';
      this.saves.data.checkpoint = { ...campaign.checkpoint };
      this.saves.save();
      const completed = campaign.checkpoint.completedWaves;
      const unlock = completed === 1 ? 'Shotgun unlocked!' : completed === 2 ? 'Machine gun unlocked!' : 'The dead are getting stronger.';
      this.showScreen({ tag: `WAVE ${completed} CLEARED`, title: unlock,
        copy: `Score: ${session.score.toLocaleString()} · Enemies killed: ${session.kills}\nHealth restored to ${campaign.checkpoint.health}. Magazines refill for the next wave.\nYour checkpoint is ready. Start when you are.`,
        actions: [{ label: `Start Wave ${completed + 1}`, action: 'next' }, { label: 'Main Menu', action: 'menu' }] });
    } else {
      this.mode = 'results';
      const victory = campaign.phase === 'victory';
      if (victory) this.saves.data.checkpoint = { ...campaign.checkpoint };
      this.saves.record({ score: session.score, kills: session.kills, waves: campaign.checkpoint.completedWaves,
        elapsed: session.elapsed, victory, difficulty: session.difficulty });
      this.showScreen({ tag: victory ? 'GRAVEYARD COMPLETE' : 'GAME OVER',
        title: victory ? 'The graveyard is quiet.' : 'The dead got closer.',
        copy: `Score: ${session.score.toLocaleString()} · Enemies killed: ${session.kills}\nWaves survived: ${campaign.checkpoint.completedWaves} / ${WAVES.length} · Time: ${Math.floor(session.elapsed)}s\nPersonal best: ${this.saves.data.highScores[0]?.score.toLocaleString() ?? '0'}\n${victory ? 'You defeated the Abomination. Play again for a new campaign.' : `Play Again retries wave ${campaign.waveNumber} from your saved checkpoint.`}`,
        actions: [{ label: 'Play Again', action: 'again' }, { label: 'Main Menu', action: 'menu' }] });
    }
  }

  private saveSettings() {
    const difficulty = element<HTMLSelectElement>('difficulty').value;
    const gore = element<HTMLSelectElement>('gore').value;
    this.saves.data.settings = {
      mute: element<HTMLInputElement>('mute').checked,
      shake: element<HTMLInputElement>('shake').checked,
      difficulty: isDifficulty(difficulty) ? difficulty : 'normal', gore: isGore(gore) ? gore : 'full',
      masterVolume: Number(element<HTMLInputElement>('master-volume').value) / 100,
      effectsVolume: Number(element<HTMLInputElement>('effects-volume').value) / 100,
      musicVolume: Number(element<HTMLInputElement>('music-volume').value) / 100,
    };
    this.applySettings();
    this.saves.save();
    this.updateSaveStatus();
  }

  private applySettings() {
    const settings = this.saves.data.settings;
    this.effects.shakeEnabled = settings.shake;
    this.effects.gore = settings.gore;
    if (!settings.shake) this.cameras.main.shakeEffect.reset();
    this.audio.muted = settings.mute;
    this.audio.volume = soundVolume(settings);
    this.sound.setMute(settings.mute);
    this.sound.setVolume(settings.masterVolume * settings.effectsVolume);
    for (const id of ['master-volume', 'effects-volume', 'music-volume']) {
      element(`${id}-value`).textContent = `${element<HTMLInputElement>(id).value}%`;
    }
  }

  private updateSaveStatus() {
    element('save-status').textContent = this.saves.status === 'unavailable'
      ? 'Saving is unavailable. Progress will last only while this tab stays open.'
      : this.saves.status === 'newer' ? 'A newer save exists. This version will not replace it.'
      : this.saves.status === 'recovered' ? 'The previous save could not be read. You can start a new game.'
      : 'Progress is saved between waves. Continue restarts the current wave.';
  }

  private createEnemyTexture(type: EnemyType) {
    if (this.textures.exists(type)) return;
    const g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0x091916, 0.5).fillEllipse(64, 177, 112, 24);
    g.fillStyle(0x303e3a).fillRect(35, 119, 23, 56).fillRect(70, 119, 23, 56);
    g.fillStyle(0x17282a).fillRoundedRect(28, 164, 32, 16, 4).fillRoundedRect(68, 164, 32, 16, 4);
    g.fillStyle(0x718b64).fillRoundedRect(15, 66, 21, 68, 8).fillRoundedRect(92, 64, 21, 68, 8);
    g.fillStyle(0x546e5e).fillRoundedRect(32, 57, 64, 76, 10);
    g.fillStyle(ENEMIES[type].color).fillRoundedRect(38, 9, 52, 56, 13);
    g.fillStyle(0xb7ca8a).fillRect(45, 30, 12, 8).fillRect(71, 30, 12, 8);
    g.fillStyle(0x243631).fillRect(48, 31, 5, 6).fillRect(74, 31, 5, 6).fillRect(52, 49, 23, 6);
    g.fillStyle(0xc8d1aa).fillRect(57, 49, 5, 4).fillRect(68, 49, 4, 4);
    g.lineStyle(3, 0x344c42).lineBetween(61, 65, 58, 112).lineBetween(58, 112, 70, 120);
    if (type === 'armoured') {
      g.fillStyle(0x7d9098).fillRoundedRect(29, 61, 70, 65, 8).fillRect(34, 7, 60, 20);
      g.lineStyle(4, 0xd0b87d).strokeRect(40, 70, 48, 43);
    } else if (type === 'bloated') {
      g.fillStyle(0x9eab57).fillEllipse(64, 98, 108, 83);
      g.fillStyle(0xd8ce79).fillCircle(43, 91, 9).fillCircle(78, 108, 12).fillCircle(85, 80, 6);
      g.lineStyle(3, 0x536639).strokeEllipse(64, 98, 108, 83);
    } else if (type === 'runner') {
      g.fillStyle(0xa66a4e).fillTriangle(38, 62, 90, 62, 64, 131);
      g.lineStyle(4, 0xdcc4a0).lineBetween(38, 87, 83, 74).lineBetween(41, 99, 78, 87);
    } else if (type === 'brute') {
      g.fillStyle(0x8e5f65).fillRoundedRect(13, 58, 102, 70, 15);
      g.fillStyle(0xbaa39a).fillRect(18, 67, 22, 13).fillRect(88, 67, 22, 13);
      g.fillStyle(0x4c393f).fillRect(49, 78, 30, 40);
    } else if (type === 'abomination') {
      g.fillStyle(0x77527e).fillRoundedRect(6, 55, 116, 76, 16);
      g.fillStyle(0xd0b6ce).fillTriangle(9, 65, 13, 40, 31, 64).fillTriangle(96, 64, 115, 40, 119, 65);
      g.fillStyle(0xe1c498).fillCircle(64, 94, 21);
      g.fillStyle(0x482a45).fillCircle(64, 94, 11);
      g.lineStyle(4, 0xd7bbce).lineBetween(43, 11, 29, 0).lineBetween(85, 11, 99, 0);
    }
    g.generateTexture(type, 128, 192);
    g.destroy();
  }

  private drawEnvironment() {
    const g = this.add.graphics();
    // Graphics gradients are WebGL-only; short bands also render in Canvas.
    for (let band = 0; band < 24; band++) {
      const t = band / 23;
      const color = Phaser.Display.Color.GetColor(Math.round(20 + 48 * t), Math.round(41 + 45 * t), Math.round(45 + 29 * t));
      g.fillStyle(color).fillRect(0, band * 30, 1280, 31);
    }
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
  }

  private drawWeapon(id: WeaponId) {
    const g = this.gun.clear();
    g.fillStyle(0x142321).fillRoundedRect(610, 650, 72, 100, 12);
    if (id === 'shotgun') {
      g.fillStyle(0x8d9a91).fillRoundedRect(612, 601, 68, 79, 5);
      g.fillStyle(0x263b38).fillRect(619, 607, 21, 61).fillRect(650, 607, 21, 61);
      g.fillStyle(0x967553).fillRoundedRect(604, 672, 84, 42, 7);
    } else if (id === 'machinegun') {
      g.fillStyle(0x718681).fillRoundedRect(600, 642, 92, 72, 6);
      g.fillStyle(0x9ea99c).fillRoundedRect(630, 601, 32, 66, 4);
      g.fillStyle(0x283b36).fillRect(636, 607, 20, 49);
      g.lineStyle(4, 0x344f44);
      for (let i = 0; i < 4; i++) g.lineBetween(611, 656 + i * 12, 680, 656 + i * 12);
    } else {
      g.fillStyle(0x82918a).fillRoundedRect(619, 601, 54, 85, 6);
      g.fillStyle(0x263b38).fillRect(626, 608, 40, 58);
    }
    g.fillStyle(0xc4c7ab).fillRect(642, 596, 7, 17);
  }
}
