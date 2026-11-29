import type { WeaponId } from './config';

export type SoundKey = WeaponId | 'impact' | 'blast';
export const SOUND_KEYS: readonly SoundKey[] = ['pistol', 'shotgun', 'machinegun', 'rocket', 'impact', 'blast'];

export function synthesize(key: SoundKey, sampleRate: number): Float32Array {
  const duration = key === 'blast' ? 0.45 : key === 'rocket' ? 0.35 : key === 'shotgun' ? 0.24 : key === 'impact' ? 0.07 : 0.12;
  const pitch = key === 'impact' ? 210 : key === 'blast' ? 45 : key === 'rocket' ? 60 : key === 'shotgun' ? 70 : 110;
  const samples = new Float32Array(Math.ceil(sampleRate * duration));
  let seed = 12345;
  for (let i = 0; i < samples.length; i++) {
    const t = i / sampleRate;
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const noise = seed / 4294967296 * 2 - 1;
    const envelope = Math.min(t / 0.002, 1) * Math.exp(-t * (key === 'blast' ? 10 : 32));
    samples[i] = (noise * 0.5 + Math.sin(t * pitch * Math.PI * 2 * Math.exp(-t * 4)) * 0.5) * envelope * 0.55;
  }
  return samples;
}

/** Mono 16-bit PCM for browsers with HTML audio but no Web Audio API. */
export function encodeWav(samples: Float32Array, sampleRate: number): Uint8Array {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const text = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
  };
  text(0, 'RIFF'); view.setUint32(4, bytes.length - 8, true); text(8, 'WAVE');
  text(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true);
  view.setUint16(22, 1, true); view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, 'data'); view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const sample = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, Math.round(sample * (sample < 0 ? 32768 : 32767)), true);
  }
  return bytes;
}

