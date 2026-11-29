import Phaser from 'phaser';
import { GameScene } from './game/GameScene';
import { RULES } from './game/model';
import './styles.css';

new Phaser.Game({
  // Generated 2D shapes need no WebGL effects. Canvas also stays responsive
  // on desktops and test browsers that would otherwise use software WebGL.
  type: Phaser.CANVAS,
  parent: 'game',
  width: RULES.width,
  height: RULES.height,
  backgroundColor: '#182322',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [GameScene],
  render: { antialias: true },
});
