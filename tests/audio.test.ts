import { describe, expect, it } from 'vitest';
import { encodeWav, SOUND_KEYS, synthesize } from '../src/game/generatedAudio';

describe('generated sound compatibility', () => {
  it('encodes a valid mono PCM WAV header and signed sample limits', () => {
    const bytes = encodeWav(new Float32Array([-2, 0, 2]), 22050);
    const view = new DataView(bytes.buffer);
    expect(new TextDecoder().decode(bytes.slice(0, 4))).toBe('RIFF');
    expect(new TextDecoder().decode(bytes.slice(8, 12))).toBe('WAVE');
    expect(view.getUint32(4, true)).toBe(bytes.length - 8);
    expect(view.getUint16(20, true)).toBe(1);
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(22050);
    expect(view.getUint16(34, true)).toBe(16);
    expect(view.getUint32(40, true)).toBe(6);
    expect(view.getInt16(44, true)).toBe(-32768);
    expect(view.getInt16(48, true)).toBe(32767);
  });

  it('synthesizes finite bounded sounds deterministically without spawn randomness', () => {
    for (const key of SOUND_KEYS) {
      const samples = synthesize(key, 22050);
      expect(samples.length).toBeGreaterThan(1000);
      expect(samples[0]).toBeCloseTo(0, 10);
      expect(samples.every(sample => Number.isFinite(sample) && Math.abs(sample) <= 0.55)).toBe(true);
      expect(samples).toEqual(synthesize(key, 22050));
    }
  });

  it('writes a WAV whose payload duration matches the generated clip', () => {
    const bytes = encodeWav(synthesize('pistol', 22050), 22050);
    expect(new TextDecoder().decode(bytes.slice(0, 4))).toBe('RIFF');
    expect(bytes.length).toBe(44 + Math.ceil(0.12 * 22050) * 2);
    const view = new DataView(bytes.buffer);
    expect(view.getUint32(40, true) / view.getUint32(28, true)).toBeCloseTo(0.12, 4);
    expect(bytes.slice(44).some(byte => byte !== 0)).toBe(true);
  });
});
