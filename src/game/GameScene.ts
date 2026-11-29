import Phaser from 'phaser';
import { containsPoint, projectEnemy, RULES, Session } from './model';
import { ENEMIES, WAVES, WEAPONS, type WeaponId, type LevelId, type GameMode } from './config';
import { LEVELS, LEVEL_ORDER, nextLevel } from './levels';
import { enemyTexture, environmentTexture, propTexture } from './Artwork';
import { containsProp } from './props';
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
  private backdrop?: Phaser.GameObjects.Image;
  private propSprites = new Map<number, Phaser.GameObjects.Image>();
  private runMode: GameMode = 'campaign';
  private pendingLevel: LevelId = 'graveyard';
  private statsSinceSave = 0;

  constructor() { super('game'); }

  create() {
    this.drawEnvironment();
    this.gun = this.add.graphics().setDepth(200);
    this.drawWeapon('pistol');
    for (const type of Object.keys(ENEMIES) as Array<keyof typeof ENEMIES>) enemyTexture(this, type);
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
    const persist = () => this.saves.save();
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
    window.addEventListener('pagehide', persist);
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
      window.removeEventListener('pagehide', persist);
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
    for (const sprite of this.propSprites.values()) sprite.destroy();
    this.propSprites.clear();
  }

  private startSession(checkpoint: Checkpoint = freshCheckpoint(), mode: GameMode = 'campaign') {
    this.runMode = mode;
    checkpoint = { ...checkpoint, difficulty: this.saves.data.settings.difficulty };
    this.campaign = new Campaign(checkpoint, Math.random, checkpoint.difficulty, mode);
    if (mode === 'campaign') this.saves.data.checkpoint = { ...checkpoint };
    this.saves.save();
    this.activateWave();
  }

  private activateWave() {
    this.tweens.timeScale = 1;
    this.time.paused = false;
    this.clearBattle();
    this.session = this.campaign!.session;
    this.drawEnvironment(this.campaign!.levelId);
    this.syncProps();
    if (this.runMode === 'survival') {
      this.saves.data.stats.bestSurvivalWave = Math.max(this.saves.data.stats.bestSurvivalWave, this.campaign!.waveNumber);
      this.saves.save();
    }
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
    const propHits = shot.propImpacts ?? [];
    const destroyedProps = propHits.filter(impact => impact.destroyed);
    const stats = this.saves.data.stats;
    stats.shots++;
    if (shot.impacts.length || propHits.length) stats.hits++;
    stats.kills += deaths.length;
    stats.propsDestroyed += destroyedProps.length;
    const reward = deaths.reduce((total, impact) => total + ENEMIES[impact.enemy.type].score, 0);
    let feedback = shot.hit ? 'Hit · Keep firing' : 'Miss · Keep aiming';
    if (propHits.length && !shot.hit) {
      const name = propHits[0].prop.type === 'barrel' ? 'Barrel' : 'Barricade';
      feedback = destroyedProps.length > 1 ? `${destroyedProps.length} objects destroyed` : `${name} ${destroyedProps.length ? 'destroyed' : 'hit'}`;
    }
    if (deaths.length) feedback = `+${reward} · ${deaths.length > 1 ? `${deaths.length} kills · MULTIKILL` : `${ENEMIES[deaths[0].enemy.type].name} down`}`;
    element('shot-status').textContent = feedback;
    if (shot.hit || propHits.length) {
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
    }
    if (this.session.selected === 'rocket') this.effects.rocket(point.x, point.y);
    for (const blast of shot.blasts ?? []) { this.effects.blast(blast.x, blast.y, blast.radius); this.audio.play('blast'); }
    for (const impact of shot.propImpacts ?? []) if (impact.destroyed) this.effects.debris(impact.prop.x, impact.prop.y);
    this.syncProps();
    this.syncEnemies();
    this.updateHud();
    this.resolveCampaign();
  }

  update(_time: number, delta: number) {
    if (!this.session || this.mode !== 'playing') return;
    const elapsed = this.session.elapsed;
    const damage = this.campaign!.update(delta / 1000);
    const played = this.session.elapsed - elapsed;
    this.saves.data.stats.playSeconds += played;
    this.statsSinceSave += played;
    if (this.statsSinceSave >= 5) { this.saves.save(); this.statsSinceSave = 0; }
    if (damage) this.effects.hurt();
    if (this.fireHeld && this.session.weapon.automatic) this.fire();
    this.syncEnemies();
    this.updateHud();
    const pointer = this.input.activePointer;
    const point = pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
    this.crosshair.setPosition(point.x, point.y).setVisible(this.pointerInside && this.mode === 'playing');
    const target = this.pointerInside ? this.session.enemies.filter(enemy => containsPoint(enemy, point.x, point.y, DIFFICULTY[this.session!.difficulty].hitbox))
      .sort((a, b) => b.distance - a.distance)[0] : undefined;
    const prop = this.pointerInside ? this.session.props.find(prop => containsProp(prop, point.x, point.y)) : undefined;
    element('target-info').textContent = target ? `${ENEMIES[target.type].name} · ${target.health} HP`
      : prop ? `${prop.type === 'barrel' ? 'Explosive barrel' : 'Barricade'} · ${prop.health} HP` : '';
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
      sprite.setPosition(p.x, p.y).setScale(p.scale / 2).setDepth(enemy.distance * 100 + enemy.id * 0.0001);
      sprite.setTint((this.hitUntil.get(enemy.id) ?? 0) > this.time.now ? 0xffdfc0 : 0xffffff);
    }
  }

  private syncProps() {
    for (const prop of this.session?.props ?? []) {
      let sprite = this.propSprites.get(prop.id);
      const texture = propTexture(this, prop);
      if (!sprite) { sprite = this.add.image(prop.x, prop.y, texture).setOrigin(0.5, 0.86); this.propSprites.set(prop.id, sprite); }
      sprite.setTexture(texture).setDisplaySize(prop.width * 160 / (prop.type === 'barrel' ? 56 : 140), prop.height * 100 / 76)
        .setDepth(prop.distance * 100);
    }
  }

  private updateHud() {
    if (!this.session) return;
    element('wave-display').textContent = `WAVE ${this.campaign!.waveNumber}${this.runMode === 'survival' ? '' : ` / ${this.campaign!.level.waves.length}`}`;
    element('location').textContent = `${this.runMode === 'survival' ? 'SURVIVAL · ' : ''}${this.campaign!.level.name}`;
    element('remaining').textContent = `${this.session.remaining} enemies remaining · ${this.session.difficulty}`;
    const boss = this.session.enemies.find(enemy => ENEMIES[enemy.type].boss);
    element('boss').hidden = !boss || this.mode !== 'playing';
    if (boss) {
      element('boss-label').textContent = `${ENEMIES[boss.type].name.toUpperCase()} · ${boss.health} / ${ENEMIES[boss.type].maxHealth}`;
      element('boss-fill').style.width = `${boss.health / ENEMIES[boss.type].maxHealth * 100}%`;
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
      button.querySelector('small')!.textContent = button.disabled ? `Clear wave ${id === 'shotgun' ? 1 : id === 'rocket' ? 4 : 2}`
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
    this.ui.show(content, !!this.session);
    this.updateSaveStatus();
  }

  private showMain() {
    if (this.session) this.saves.save();
    this.mode = 'menu';
    this.time.paused = false;
    this.tweens.timeScale = 1;
    this.clearBattle();
    this.session = undefined;
    this.campaign = undefined;
    element('hud').hidden = true;
    const checkpoint = this.saves.data.checkpoint;
    const continuing = checkpoint && checkpoint.completedWaves < WAVES.length;
    this.drawEnvironment(checkpoint?.levelId ?? 'graveyard');
    this.showScreen({ tag: 'MURDER, SHE CLICKED', title: 'Choose your mode', copy: '', layout: 'modes',
      actions: [
        { label: continuing ? 'Continue Campaign' : 'Play Campaign', action: 'play', title: 'Campaign',
          description: continuing ? `${LEVELS[checkpoint.levelId].name} · Wave ${checkpoint.completedWaves + 1} of 5`
            : checkpoint ? `${LEVELS[checkpoint.levelId].name} complete. Replay it or choose another unlocked location.`
              : 'Three locations. Five waves each. Defeat their bosses and unlock the next destination.' },
        { label: 'Play Survival', action: 'survival', title: 'Endless Survival', description: 'All weapons. Escalating waves. How long can you hold out?' },
        { label: 'Choose level', action: 'choose' },
        ...(checkpoint ? [{ label: 'New Game', action: 'new' as const }] : []),
        { label: 'High Scores', action: 'scores' }, { label: 'Statistics', action: 'stats' }, { label: 'Settings', action: 'settings' },
      ] });
  }

  private chooseLevel() {
    this.showScreen({ tag: 'CAMPAIGN', title: 'Choose your destination', copy: 'Clear a location to unlock the next.', layout: 'levels', actions: [
      ...LEVEL_ORDER.map((id, index) => ({ action: `level-${id}` as UIAction, title: LEVELS[id].name,
        label: this.saves.data.unlockedLevels.includes(id) ? `Play ${LEVELS[id].name}` : `Locked · ${LEVELS[id].name}`,
        description: this.saves.data.unlockedLevels.includes(id) ? LEVELS[id].description : `Complete ${LEVELS[LEVEL_ORDER[index - 1]].name} to unlock.`,
        disabled: !this.saves.data.unlockedLevels.includes(id) })), { label: 'Back', action: 'menu' },
    ] });
  }

  private onAction(action: UIAction) {
    if (action === 'play' || action === 'again') {
      const checkpoint = this.saves.data.checkpoint;
      if (action === 'again' && this.runMode === 'survival') this.startSession(freshCheckpoint(), 'survival');
      else this.startSession(checkpoint && checkpoint.completedWaves < WAVES.length ? checkpoint
        : freshCheckpoint(checkpoint?.levelId));
    } else if (action === 'survival') {
      this.startSession(freshCheckpoint(), 'survival');
    } else if (action === 'choose') this.chooseLevel();
    else if (action.startsWith('level-')) {
      const level = action.slice(6) as LevelId;
      if (!this.saves.data.unlockedLevels.includes(level)) return;
      const checkpoint = this.saves.data.checkpoint;
      if (checkpoint && checkpoint.completedWaves < WAVES.length && checkpoint.levelId === level) this.startSession(checkpoint);
      else if (checkpoint && checkpoint.completedWaves < WAVES.length) {
        this.pendingLevel = level;
        this.showScreen({ tag: 'CHANGE LOCATION', title: 'Start a different campaign?', copy: 'This replaces your current wave checkpoint. Your unlocked locations and lifetime statistics are kept.',
          actions: [{ label: 'Start New Game', action: 'confirm' }, { label: 'Cancel', action: 'choose' }] });
      } else this.startSession({ ...freshCheckpoint(), levelId: level });
    } else if (action === 'travel') {
      const level = nextLevel(this.campaign!.levelId);
      if (level && this.saves.data.unlockedLevels.includes(level)) this.startSession({ ...freshCheckpoint(), levelId: level });
    } else if (action === 'new') {
      this.pendingLevel = this.saves.data.checkpoint?.levelId ?? 'graveyard';
      this.showScreen({ tag: 'NEW GAME', title: 'Start this location again?',
        copy: `${LEVELS[this.pendingLevel].name} will restart from wave 1.\nYour unlocked locations, settings and records are kept.`,
        actions: [{ label: 'Start New Game', action: 'confirm' }, { label: 'Cancel', action: 'cancel' }] });
    } else if (action === 'confirm') this.startSession({ ...freshCheckpoint(), levelId: this.pendingLevel });
    else if (action === 'cancel' || action === 'menu') this.showMain();
    else if (action === 'pause' && this.mode === 'playing') {
      this.mode = 'paused';
      this.time.paused = true;
      // Keep the tween manager's clock ticking while its animations are frozen.
      // This prevents elapsed pause time being applied to effects on resume.
      this.tweens.timeScale = 0;
      this.sound.pauseAll();
      this.saves.save();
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
      if (this.runMode === 'campaign') this.saves.data.checkpoint = { ...this.campaign.checkpoint };
      this.saves.save();
      this.activateWave();
    } else if (action === 'settings' || action === 'scores' || action === 'stats') {
      this.returnScreen = this.screen;
      const scores = action === 'scores';
      const stats = action === 'stats';
      this.ui.scores(this.saves.data.highScores);
      this.ui.statistics(this.saves.data.stats);
      this.showScreen({ tag: scores ? 'PERSONAL BESTS' : stats ? 'YOUR RECORD' : 'SETTINGS', title: scores ? 'High Scores' : stats ? 'Lifetime statistics' : 'Make yourself comfortable.',
        copy: scores ? (this.saves.data.highScores.length ? 'Your five best runs in each mode, on this browser.' : 'No scores yet. Finish a run to set one.')
          : stats ? 'Every attempt counts.' : 'Choose your comfort settings. Changes are remembered.',
        actions: [{ label: 'Back', action: 'back' }], detail: scores ? 'scores' : stats ? 'stats' : 'settings' });
    } else if (action === 'back') {
      if (this.returnScreen) this.showScreen(this.returnScreen);
      else this.showMain();
    }
  }

  private resolveCampaign() {
    if (this.mode !== 'playing' || !this.campaign || this.campaign.phase === 'playing') return;
    const campaign = this.campaign;
    const session = campaign.session;
    if (campaign.phase === 'break' || campaign.phase === 'victory') this.saves.data.stats.wavesCleared++;
    if (campaign.phase === 'break') {
      this.mode = 'break';
      if (this.runMode === 'campaign') this.saves.data.checkpoint = { ...campaign.checkpoint };
      this.saves.save();
      const completed = campaign.checkpoint.completedWaves;
      const unlock = this.runMode === 'campaign' && campaign.levelId === 'graveyard'
        ? completed === 1 ? 'Shotgun unlocked!' : completed === 2 ? 'Machine gun unlocked!' : completed === 4 ? 'Rocket launcher unlocked!' : 'The dead are getting stronger.'
        : this.runMode === 'survival' ? 'Still standing.' : 'The dead are getting stronger.';
      this.showScreen({ tag: `WAVE ${completed} CLEARED`, title: unlock,
        copy: `Score: ${session.score.toLocaleString()} · Enemies killed: ${session.kills}\nHealth restored to ${campaign.checkpoint.health}. Magazines refill for the next wave.\nYour checkpoint is ready. Start when you are.`,
        actions: [{ label: `Start Wave ${completed + 1}`, action: 'next' }, { label: 'Main Menu', action: 'menu' }] });
    } else {
      this.mode = 'results';
      const victory = campaign.phase === 'victory';
      if (victory) {
        this.saves.data.checkpoint = { ...campaign.checkpoint };
        this.saves.data.stats.campaignWins++;
        const next = nextLevel(campaign.levelId);
        if (next && !this.saves.data.unlockedLevels.includes(next)) this.saves.data.unlockedLevels.push(next);
      } else this.saves.data.stats.deaths++;
      this.saves.record({ score: session.score, kills: session.kills, waves: campaign.checkpoint.completedWaves,
        elapsed: session.elapsed, victory, difficulty: session.difficulty, mode: this.runMode, levelId: campaign.levelId });
      this.showScreen({ tag: victory ? 'GRAVEYARD COMPLETE' : 'GAME OVER',
        title: victory ? campaign.levelId === 'graveyard' ? 'The graveyard is quiet.' : campaign.levelId === 'farmhouse' ? 'The farmhouse is quiet.' : 'The ward is quiet.' : 'The dead got closer.',
        copy: `Score: ${session.score.toLocaleString()} · Enemies killed: ${session.kills}\nWaves survived: ${campaign.checkpoint.completedWaves}${this.runMode === 'survival' ? '' : ` / ${WAVES.length}`} · Time: ${Math.floor(session.elapsed)}s\nPersonal best: ${this.saves.data.highScores.filter(score => score.mode === this.runMode).sort((a, b) => b.score - a.score)[0]?.score.toLocaleString() ?? '0'}\n${victory ? `You defeated ${ENEMIES[campaign.level.boss].name}. ${nextLevel(campaign.levelId) ? 'A new location is unlocked.' : 'All three locations are complete.'}`
          : this.runMode === 'survival' ? 'A new survival run starts with all weapons. Your campaign checkpoint is safe.' : `Play Again retries wave ${campaign.waveNumber} from your saved checkpoint.`}`,
        actions: [...(victory && nextLevel(campaign.levelId) ? [{ label: `Next: ${LEVELS[nextLevel(campaign.levelId)!].name}`, action: 'travel' as const }] : []),
          { label: 'Play Again', action: 'again' }, { label: 'Main Menu', action: 'menu' }] });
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
    if (settings.gore === 'off') this.effects.clearBlood();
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
      : this.saves.status === 'recovered' ? 'The previous save could not be read. You can start a new game.'
      : 'Progress is saved between waves. Continue restarts the current wave.';
  }

  private drawEnvironment(level: LevelId = 'graveyard') {
    const texture = environmentTexture(this, level);
    if (this.backdrop) this.backdrop.setTexture(texture);
    else this.backdrop = this.add.image(0, 0, texture).setOrigin(0).setDepth(-100);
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
    } else if (id === 'rocket') {
      g.fillStyle(0x667f65).fillRoundedRect(598, 602, 96, 108, 12);
      g.fillStyle(0x142825).fillEllipse(646, 606, 80, 26);
      g.lineStyle(5, 0xa5b48b).strokeEllipse(646, 606, 80, 26);
      g.fillStyle(0xa5b48b).fillRect(603, 651, 86, 9).fillRect(603, 690, 86, 9);
    } else {
      g.fillStyle(0x82918a).fillRoundedRect(619, 601, 54, 85, 6);
      g.fillStyle(0x263b38).fillRect(626, 608, 40, 58);
    }
    g.fillStyle(0xc4c7ab).fillRect(642, 596, 7, 17);
  }
}
