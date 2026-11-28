import Phaser from 'phaser';
import type { WeaponId } from './config';

type SoundKey = WeaponId | 'impact' | 'blast';

/** Short synthesised buffers played and cleaned up by Phaser's sound manager. */
export class CombatAudio {
  private available = false;
  muted = false;

  constructor(private readonly scene: Phaser.Scene) {
    if (!(scene.sound instanceof Phaser.Sound.WebAudioSoundManager)) return;
    try {
      const context = scene.sound.context;
      for (const key of ['pistol', 'shotgun', 'machinegun', 'impact', 'blast'] as SoundKey[]) {
        if (scene.cache.audio.exists(key)) continue;
        const duration = key === 'blast' ? 0.45 : key === 'shotgun' ? 0.24 : key === 'impact' ? 0.07 : 0.12;
        const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate);
        const samples = buffer.getChannelData(0);
        const pitch = key === 'impact' ? 210 : key === 'blast' ? 45 : key === 'shotgun' ? 70 : 110;
        // Deterministic noise keeps sound generation independent of spawn RNG.
        let seed = 12345;
        for (let i = 0; i < samples.length; i++) {
          const t = i / context.sampleRate;
          seed = (seed * 1664525 + 1013904223) >>> 0;
          const noise = seed / 4294967296 * 2 - 1;
          const envelope = Math.min(t / 0.002, 1) * Math.exp(-t * (key === 'blast' ? 10 : 32));
          samples[i] = (noise * 0.5 + Math.sin(t * pitch * Math.PI * 2 * Math.exp(-t * 4)) * 0.5) * envelope * 0.55;
        }
        scene.cache.audio.add(key, buffer);
      }
      this.available = true;
    } catch {
      // Audio is optional when the browser cannot create buffers.
    }
  }

  unlock() {
    if (this.scene.sound instanceof Phaser.Sound.WebAudioSoundManager) {
      void this.scene.sound.context.resume().catch(() => { this.available = false; });
    }
  }

  play(key: SoundKey) {
    if (!this.available || this.muted || this.scene.sound.locked) return;
    this.scene.sound.play(key, { volume: key === 'impact' ? 0.35 : 0.5 });
  }
}
