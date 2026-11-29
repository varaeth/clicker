import Phaser from 'phaser';
import { ENEMIES, type EnemyType, type LevelId } from './config';
import type { Prop } from './props';

type Paint = CanvasRenderingContext2D;
function polygon(c: Paint, color: string, points: number[][]) {
  c.fillStyle = color; c.beginPath();
  points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
  c.closePath(); c.fill();
}
function ellipse(c: Paint, color: string, x: number, y: number, rx: number, ry: number) {
  c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill();
}
function line(c: Paint, color: string, width: number, points: number[][]) {
  c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.beginPath();
  points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke();
}
function seeded(seed: number) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }

/** Original, resolution-independent painted assets. No downloaded artwork. */
export function environmentTexture(scene: Phaser.Scene, level: LevelId): string {
  const key = `landscape-${level}`;
  if (scene.textures.exists(key)) return key;
  const texture = scene.textures.createCanvas(key, 1280, 720)!;
  const c = texture.context;
  const random = seeded(745);
  const sky = c.createLinearGradient(0, 0, 0, 720);
  sky.addColorStop(0, level === 'farmhouse' ? '#281f29' : level === 'hospital' ? '#13252a' : '#142833');
  sky.addColorStop(0.5, level === 'farmhouse' ? '#735145' : '#4a6261'); sky.addColorStop(1, '#172a28');
  c.fillStyle = sky; c.fillRect(0, 0, 1280, 720);
  if (level !== 'hospital') {
    const moon = c.createRadialGradient(970, 110, 12, 970, 110, 150);
    moon.addColorStop(0, '#e6d7a8bb'); moon.addColorStop(0.35, '#b4c6b344'); moon.addColorStop(1, '#b4c6b300');
    c.fillStyle = moon; c.fillRect(800, 0, 340, 280);
    ellipse(c, '#dfd7b7', 970, 110, 37, 37);
    for (let i = 0; i < 12; i++) ellipse(c, '#b8baa544', 950 + random() * 38, 89 + random() * 43, 3 + random() * 7, 2 + random() * 3);
    for (let i = 0; i < 34; i++) {
      const x = i * 43 - 50;
      polygon(c, '#1b3034', [[x, 330], [x + 10, 175 + random() * 100], [x + 24, 320], [x + 42, 330]]);
    }
  }
  if (level === 'graveyard') {
    // A ruined chapel, wrought-iron gates and bare branches frame the lane.
    polygon(c, '#243a3d', [[455, 326], [455, 223], [520, 170], [590, 222], [590, 326]]);
    polygon(c, '#192e34', [[440, 227], [520, 156], [605, 227]]);
    c.fillStyle = '#16292d'; c.fillRect(508, 250, 26, 76);
    ellipse(c, '#7c857033', 521, 235, 13, 19);
    line(c, '#a4ae8866', 3, [[520, 176], [520, 139]]); line(c, '#a4ae8866', 3, [[509, 150], [531, 150]]);
    for (const direction of [-1, 1]) {
      const base = direction === -1 ? 120 : 1160;
      line(c, '#132a2d', 19, [[base, 402], [base - direction * 18, 210], [base + direction * 8, 60]]);
      for (let i = 0; i < 5; i++) {
        const y = 130 + i * 42;
        line(c, '#132a2d', 8 - i, [[base, y + 80], [base + direction * (70 + i * 13), y + 5], [base + direction * (95 + i * 17), y - 25]]);
        line(c, '#132a2d', 5, [[base, y + 30], [base - direction * 56, y - 20]]);
      }
    }
    for (const side of [0, 860]) for (let i = 0; i < 13; i++) {
      const x = side + i * 35;
      line(c, '#293d3a', 4, [[x, 305], [x, 372]]);
      polygon(c, '#a0a18a55', [[x - 5, 309], [x, 297], [x + 5, 309]]);
      line(c, '#293d3a', 3, [[side, 326], [side + 420, 326]]);
    }
  } else if (level === 'farmhouse') {
    polygon(c, '#282d30', [[350, 333], [350, 187], [510, 120], [695, 190], [695, 335]]);
    polygon(c, '#362c2f', [[322, 197], [508, 104], [720, 200]]);
    c.fillStyle = '#171e25'; c.fillRect(465, 235, 93, 98);
    for (let x = 365; x < 690; x += 17) line(c, '#7e66514d', 2, [[x, 199], [x, 330]]);
    for (const x of [390, 593]) {
      c.fillStyle = '#c9914a'; c.fillRect(x, 219, 31, 41);
      line(c, '#292528', 4, [[x + 15, 216], [x + 15, 263]]);
    }
    line(c, '#2b3030', 9, [[1030, 336], [1030, 165]]);
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + i * Math.PI / 2;
      line(c, '#333334', 8, [[1030, 174], [1030 + Math.cos(a) * 81, 174 + Math.sin(a) * 81]]);
    }
  } else {
    polygon(c, '#20363a', [[0, 0], [495, 250], [495, 352], [0, 720]]);
    polygon(c, '#20363a', [[1280, 0], [785, 250], [785, 352], [1280, 720]]);
    polygon(c, '#17292f', [[0, 0], [1280, 0], [785, 250], [495, 250]]);
    c.fillStyle = '#14252c'; c.fillRect(495, 250, 290, 110);
    c.fillStyle = '#080f17'; c.fillRect(570, 265, 140, 94);
    for (const [x, y, w] of [[190, 22, 850], [365, 120, 500], [505, 200, 250]]) {
      c.fillStyle = '#bacfb299'; c.fillRect(x, y, w, 6);
      const glow = c.createRadialGradient(x + w / 2, y, 2, x + w / 2, y, w / 2);
      glow.addColorStop(0, '#b5d5c122'); glow.addColorStop(1, '#b5d5c100');
      c.fillStyle = glow; c.fillRect(x, y, w, 150);
    }
    for (const x of [95, 1075]) {
      c.fillStyle = '#11242b'; c.fillRect(x, 135, 110, 270);
      c.fillStyle = '#55716d'; c.fillRect(x + 12, 155, 84, 90);
      line(c, '#94a49b77', 3, [[x + 10, 155], [x + 10, 395]]);
    }
  }
  const ground = c.createLinearGradient(0, 320, 0, 720);
  ground.addColorStop(0, level === 'farmhouse' ? '#50463a' : level === 'hospital' ? '#465956' : '#374a40'); ground.addColorStop(1, '#142924');
  c.fillStyle = ground; c.fillRect(0, 330, 1280, 390);
  polygon(c, level === 'hospital' ? '#52645f' : '#536050', [[520, 330], [760, 330], [1110, 720], [165, 720]]);
  for (let i = 0; i < 1000; i++) {
    const x = random() * 1280, y = 334 + random() * 386, size = (y - 300) / 110;
    line(c, i % 2 ? '#95a18217' : '#061c1c33', size / 3, [[x, y], [x + size * 2, y - size]]);
  }
  if (level === 'graveyard') {
    for (const [x, y, s] of [[130, 415, 0.8], [1110, 398, 0.7], [225, 540, 1.2], [1050, 590, 1.5], [40, 684, 1.6]]) {
      ellipse(c, '#0e242580', x, y + 8, s * 53, s * 14);
      const stone = c.createLinearGradient(x - 30, 0, x + 30, 0); stone.addColorStop(0, '#748373'); stone.addColorStop(1, '#354c47');
      c.fillStyle = stone; c.beginPath(); c.roundRect(x - 29 * s, y - 77 * s, 58 * s, 80 * s, [25 * s, 25 * s, 4, 4]); c.fill();
      line(c, '#223c36', 4 * s, [[x, y - 59 * s], [x, y - 20 * s]]); line(c, '#223c36', 4 * s, [[x - 12 * s, y - 46 * s], [x + 12 * s, y - 46 * s]]);
      line(c, '#b0b49a44', s, [[x - 23 * s, y - 53 * s], [x - 23 * s, y - 12 * s]]);
      for (let i = 0; i < 4; i++) line(c, '#a5a99344', s, [[x - 12 * s, y - (12 - i * 3) * s], [x + 12 * s, y - (12 - i * 3) * s]]);
    }
  } else if (level === 'farmhouse') {
    for (let i = 0; i < 180; i++) {
      const x = random() * 1280, y = 370 + random() * 350;
      if (Math.abs(x - 640) < (y - 280) * 0.5) continue;
      line(c, i % 2 ? '#a5935788' : '#70633b88', 2, [[x, y], [x - 4, y - 22 - (y - 350) / 8]]);
    }
    for (const x of [120, 1110]) {
      c.fillStyle = '#413930'; c.fillRect(x, 375, 18, 200);
      line(c, '#9b876b', 9, [[x - 55, 425], [x + 95, 470]]); line(c, '#544c3c', 9, [[x - 55, 470], [x + 95, 515]]);
    }
  } else {
    for (let y = 350; y < 720; y += (y - 280) / 3) line(c, '#182e333d', 2, [[0, y], [1280, y]]);
    for (const x of [0, 180, 400, 800, 1050, 1280]) line(c, '#142e333d', 2, [[640 + (x - 640) * 0.1, 330], [x, 720]]);
    for (const x of [85, 1080]) {
      polygon(c, '#778b8188', [[x, 480], [x + 45, 405], [x + 140, 430], [x + 100, 510]]);
      line(c, '#adbaab', 5, [[x, 480], [x + 100, 510], [x + 100, 564]]); line(c, '#819b94', 5, [[x + 140, 430], [x + 140, 510]]);
    }
  }
  // Low mist and a painted vignette leave the middle clear for target reading.
  for (let i = 0; i < 5; i++) ellipse(c, '#c9d2bb08', 200 + i * 250, 350 + i * 19, 260, 12);
  const shade = c.createRadialGradient(640, 360, 200, 640, 360, 740);
  shade.addColorStop(0, '#06141a00'); shade.addColorStop(1, '#06141ab0'); c.fillStyle = shade; c.fillRect(0, 0, 1280, 720);
  texture.refresh(); return key;
}

export function enemyTexture(scene: Phaser.Scene, type: EnemyType) {
  if (scene.textures.exists(type)) return;
  const texture = scene.textures.createCanvas(type, 256, 384)!;
  const c = texture.context; c.scale(2, 2);
  const definition = ENEMIES[type];
  const skin = '#' + definition.color.toString(16).padStart(6, '0');
  ellipse(c, '#06161999', 64, 182, 53, 9);
  polygon(c, '#283c3e', [[36, 117], [62, 121], [59, 174], [36, 177], [31, 151]]);
  polygon(c, '#1c2f32', [[69, 119], [93, 116], [100, 173], [74, 178], [72, 147]]);
  ellipse(c, '#101e24', 45, 175, 20, 7); ellipse(c, '#101e24', 88, 176, 20, 7);
  line(c, '#647269', 2, [[38, 145], [48, 151], [44, 166]]);
  const coat = c.createLinearGradient(25, 55, 110, 140);
  coat.addColorStop(0, type === 'runner' ? '#97674e' : '#61776a'); coat.addColorStop(1, '#253f3d');
  c.fillStyle = coat; c.beginPath(); c.moveTo(35, 59); c.bezierCurveTo(62, 48, 96, 50, 102, 80); c.lineTo(98, 133); c.lineTo(79, 127); c.lineTo(64, 139); c.lineTo(52, 128); c.lineTo(29, 133); c.closePath(); c.fill();
  polygon(c, '#3c554b', [[29, 61], [13, 69], [9, 115], [19, 139], [32, 130], [28, 107], [40, 75]]);
  polygon(c, '#314a44', [[95, 59], [113, 67], [118, 112], [109, 139], [96, 132], [100, 108], [87, 77]]);
  ellipse(c, skin, 20, 132, 9, 13); ellipse(c, skin, 108, 131, 9, 13);
  line(c, '#b5be9855', 2, [[15, 129], [19, 137]]); line(c, '#071e25', 3, [[59, 65], [56, 111], [63, 126]]);
  for (const y of [78, 94, 112]) ellipse(c, '#a4ae8c', 64, y, 1.5, 1.5);
  polygon(c, '#263e3d', [[38, 60], [51, 55], [60, 75], [44, 69]]);
  const head = c.createRadialGradient(53, 25, 2, 65, 38, 43); head.addColorStop(0, skin); head.addColorStop(1, '#374d43');
  c.fillStyle = head; c.beginPath(); c.moveTo(43, 15); c.bezierCurveTo(80, -2, 96, 19, 89, 45); c.lineTo(77, 63); c.lineTo(49, 60); c.lineTo(35, 42); c.lineTo(37, 24); c.closePath(); c.fill();
  ellipse(c, '#142e2e', 49, 34, 10, 8); ellipse(c, '#142e2e', 78, 33, 10, 8);
  ellipse(c, '#ebd99a', 50, 34, 3, 3); ellipse(c, '#ebd99a', 78, 33, 3, 3);
  line(c, '#273c35', 4, [[62, 35], [58, 44], [66, 43]]);
  polygon(c, '#15282b', [[47, 48], [77, 46], [73, 58], [54, 57]]);
  for (const x of [51, 58, 65, 72]) { c.fillStyle = '#d3cda2'; c.fillRect(x, 48, 3, 5); }
  line(c, '#af6a5d', 2, [[38, 40], [43, 44], [40, 49]]);
  if (type === 'armoured') {
    polygon(c, '#536570', [[30, 64], [99, 63], [96, 121], [64, 135], [31, 121]]);
    for (const y of [75, 91, 108]) line(c, '#97aaa6', 3, [[39, y], [89, y - 2]]);
    ellipse(c, '#637a7e', 64, 17, 30, 15); line(c, '#c2c9b0', 2, [[40, 12], [62, 6], [81, 13]]);
    line(c, '#384f5b', 5, [[34, 28], [94, 28]]);
  } else if (type === 'bloated') {
    ellipse(c, '#738849', 64, 100, 49, 40); ellipse(c, '#aab96a', 59, 95, 35, 29);
    for (const [x, y, s] of [[39, 88, 8], [79, 110, 12], [89, 81, 6], [57, 115, 5]]) {
      ellipse(c, '#c8c77c', x, y, s, s * 0.8); ellipse(c, '#8b734c', x + 2, y + 2, s / 3, s / 3);
    }
    line(c, '#506b3d', 3, [[66, 65], [60, 85], [67, 108], [63, 133]]);
  } else if (type === 'runner') {
    polygon(c, '#7d493c', [[37, 65], [88, 65], [73, 117], [53, 131]]);
    for (let y = 76; y < 110; y += 9) line(c, '#d9c7a2', 3, [[45, y], [79, y - 9]]);
    line(c, '#a8b79b', 3, [[21, 85], [17, 116]]);
  } else if (type === 'brute' || definition.boss) {
    polygon(c, type === 'matron' ? '#a9beb0' : type === 'harvester' ? '#61503a' : '#71525b', [[15, 60], [40, 54], [88, 54], [113, 63], [119, 118], [98, 135], [29, 136], [8, 111]]);
    line(c, '#c6b6a280', 5, [[25, 74], [31, 110]]); line(c, '#192c32', 6, [[64, 60], [65, 131]]);
    if (type === 'abomination') {
      ellipse(c, '#c5a281', 65, 99, 22, 25); ellipse(c, '#472d43', 65, 99, 13, 16);
      for (const x of [14, 98]) polygon(c, '#d4cbb2', [[x, 70], [x + 8, 40], [x + 20, 70]]);
      line(c, '#d4cbb2', 5, [[43, 17], [30, 3]]); line(c, '#d4cbb2', 5, [[85, 17], [99, 3]]);
    } else if (type === 'harvester') {
      ellipse(c, '#92794b', 64, 14, 42, 8); polygon(c, '#aa8c55', [[40, 13], [46, 1], [80, 1], [88, 13]]);
      line(c, '#bca275', 5, [[111, 45], [113, 164]]);
      polygon(c, '#c2c9b9', [[112, 45], [87, 25], [59, 29], [35, 51], [69, 39], [91, 38]]);
      for (const x of [40, 80]) { c.fillStyle = '#a88d58'; c.fillRect(x, 65, 8, 62); }
    } else if (type === 'matron') {
      polygon(c, '#d8d4b9', [[35, 20], [40, 2], [88, 2], [95, 20]]);
      c.fillStyle = '#a75451'; c.fillRect(60, 5, 7, 13); c.fillRect(57, 8, 13, 6);
      polygon(c, '#9fb8aa', [[42, 44], [87, 42], [79, 59], [49, 59]]);
      for (const x of [31, 82]) {
        c.fillStyle = '#314f4f'; c.fillRect(x, 84, 15, 35); c.fillStyle = '#b2dab1'; c.fillRect(x + 3, 91, 9, 25);
      }
      line(c, '#b9c9b5', 4, [[106, 71], [119, 106], [112, 136]]);
    }
  }
  texture.refresh();
}

export function propTexture(scene: Phaser.Scene, prop: Prop): string {
  const key = `prop-${prop.type}-${prop.health <= 0 ? 'ruined' : 'whole'}`;
  if (scene.textures.exists(key)) return key;
  const texture = scene.textures.createCanvas(key, 160, 100)!; const c = texture.context;
  ellipse(c, '#081d2180', 80, 91, 71, 8);
  if (prop.health <= 0) {
    polygon(c, '#33403c', [[21, 90], [39, 78], [50, 88], [69, 74], [85, 85], [105, 73], [139, 90]]);
    line(c, '#7d7960', 5, [[43, 89], [75, 83], [101, 91]]);
  } else if (prop.type === 'barrel') {
    const g = c.createLinearGradient(52, 0, 107, 0); g.addColorStop(0, '#6f4a36'); g.addColorStop(0.4, '#b68547'); g.addColorStop(1, '#523c33');
    c.fillStyle = g; c.fillRect(52, 18, 56, 68); ellipse(c, '#b69c6b', 80, 18, 28, 7); ellipse(c, '#423e34', 80, 83, 28, 8);
    for (const y of [33, 67]) line(c, '#293c3b', 5, [[54, y], [106, y]]);
    polygon(c, '#e5c984', [[80, 40], [68, 59], [92, 59]]); c.fillStyle = '#61483b'; c.fillRect(79, 46, 3, 8);
  } else {
    line(c, '#494a37', 10, [[28, 20], [28, 88]]); line(c, '#494a37', 10, [[132, 20], [132, 88]]);
    for (const y of [31, 65]) {
      polygon(c, '#9b8960', [[10, y - 12], [148, y + 4], [148, y + 22], [10, y + 6]]);
      line(c, '#c7b38766', 2, [[18, y - 6], [139, y + 9]]);
    }
  }
  texture.refresh(); return key;
}
