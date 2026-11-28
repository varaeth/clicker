import Phaser from 'phaser';
import { GameScene } from './game/GameScene';
import { RULES } from './game/model';
import './styles.css';

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: RULES.width,
  height: RULES.height,
  backgroundColor: '#182322',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [GameScene],
  render: { antialias: true },
  audio: { noAudio: true },
});
