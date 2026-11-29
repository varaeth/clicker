export interface LifetimeStats {
  shots: number; hits: number; kills: number; deaths: number; wavesCleared: number;
  campaignWins: number; bestSurvivalWave: number; propsDestroyed: number; playSeconds: number;
}
export const emptyStats = (): LifetimeStats => ({ shots: 0, hits: 0, kills: 0, deaths: 0, wavesCleared: 0,
  campaignWins: 0, bestSurvivalWave: 0, propsDestroyed: 0, playSeconds: 0 });
export function validStats(value: unknown): value is LifetimeStats {
  if (!value || typeof value !== 'object') return false;
  return Object.keys(emptyStats()).every(key => {
    const number = (value as Record<string, unknown>)[key];
    return typeof number === 'number' && Number.isFinite(number) && number >= 0 && number <= 1e12
      && (key === 'playSeconds' || Number.isInteger(number));
  });
}
