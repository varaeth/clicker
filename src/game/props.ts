import type { LevelId } from './config';

export interface Prop {
  id: number; type: 'barrel' | 'barricade'; x: number; y: number; width: number; height: number;
  health: number; distance: number;
}
export interface PropImpact { prop: Prop; destroyed: boolean }
export function createProps(level: LevelId): Prop[] {
  const positions = level === 'hospital' ? [[280, 470], [960, 490]] : level === 'farmhouse' ? [[350, 470], [1000, 470]] : [[330, 475], [950, 485]];
  return [
    ...positions.map(([x, y], id): Prop => ({ id, type: 'barrel', x, y, width: 52, height: 76, health: 2, distance: 0.55 })),
    { id: 2, type: 'barricade', x: 150, y: 540, width: 135, height: 70, health: 4, distance: 0.7 },
    { id: 3, type: 'barricade', x: 1120, y: 540, width: 135, height: 70, health: 4, distance: 0.7 },
  ];
}
export function containsProp(prop: Prop, x: number, y: number) {
  return prop.health > 0 && Math.abs(x - prop.x) <= prop.width / 2 && y >= prop.y - prop.height && y <= prop.y;
}
