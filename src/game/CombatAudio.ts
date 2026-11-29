import Phaser from 'phaser';
import { SOUND_KEYS, synthesize, type SoundKey } from './generatedAudio';

/** Short synthesised buffers played and cleaned up by Phaser's sound manager. */
export class CombatAudio {
  private available = false;
  muted = false;
  volume = 0.56;
  private priming = new WeakSet<HTMLAudioElement>();

  constructor(private readonly scene: Phaser.Scene) {
    const webAudio = scene.sound instanceof Phaser.Sound.WebAudioSoundManager ? scene.sound : null;
    const htmlAudio = scene.sound instanceof Phaser.Sound.HTML5AudioSoundManager;
    if (!webAudio && !htmlAudio) return;
    try {
      for (const key of SOUND_KEYS) {
        if (scene.cache.audio.exists(key)) continue;
        const rate = webAudio?.context.sampleRate ?? 22050;
        const samples = synthesize(key, rate);
        if (webAudio) {
          const buffer = webAudio.context.createBuffer(1, samples.length, rate);
          buffer.getChannelData(0).set(samples);
          scene.cache.audio.add(key, buffer);
        } else {
          // File URLs also work in WebKit ports that reject data/blob audio.
          // The build/dev commands generate these original placeholder clips.
          const source = `./generated-audio/${key}.wav`;
          // A single tag per cue avoids native media-player limits in WebKit.
          // Phaser reuses it for rapid fire; completed sounds are destroyed below.
          const tags = Array.from({ length: 1 }, () => {
            const tag = new Audio(source);
            tag.preload = 'auto';
            tag.dataset.used = 'false';
            tag.dataset.locked = 'false';
            tag.load();
            return tag;
          });
          scene.cache.audio.add(key, tags);
        }
      }
      this.available = true;
    } catch {
      // Audio is optional when the browser cannot create buffers.
    }
  }

  unlock() {
    if (this.scene.sound instanceof Phaser.Sound.WebAudioSoundManager) {
      void this.scene.sound.context.resume().catch(() => { this.available = false; });
    } else if (this.scene.sound instanceof Phaser.Sound.HTML5AudioSoundManager) {
      this.scene.sound.unlock();
      // Some WebKit ports ignore preload until play() is called in a user
      // gesture. Prime the pool silently from Play/Resume, then rewind it.
      for (const key of SOUND_KEYS) {
        const tags = this.scene.cache.audio.get(key) as HTMLAudioElement[] | undefined;
        for (const tag of tags ?? []) {
          if (tag.readyState >= 2 || this.priming.has(tag)) continue;
          this.priming.add(tag);
          const muted = tag.muted;
          tag.muted = true;
          const finish = () => {
            if (!this.priming.has(tag)) return;
            this.priming.delete(tag);
            tag.removeEventListener('loadeddata', finish);
            if (tag.dataset.used === 'false') {
              tag.pause();
              if (tag.readyState > 0) tag.currentTime = 0;
            }
            tag.muted = muted;
          };
          tag.addEventListener('loadeddata', finish, { once: true });
          void tag.play().then(finish).catch(finish);
        }
      }
    }
  }

  play(key: SoundKey) {
    if (!this.available || this.muted || this.volume <= 0 || this.scene.sound.locked) return;
    if (this.scene.sound instanceof Phaser.Sound.HTML5AudioSoundManager) {
      const tags = this.scene.cache.audio.get(key) as HTMLAudioElement[];
      if (!tags.every(tag => !this.priming.has(tag) && tag.readyState >= 2 && Number.isFinite(tag.duration))) return;
    }
    const sound = this.scene.sound.add(key, { volume: key === 'impact' ? 0.35 : 0.5 });
    sound.once(Phaser.Sound.Events.COMPLETE, sound.destroy, sound);
    // destroy() itself emits STOP for active sounds. A STOP -> destroy listener
    // would re-enter Phaser's cleanup and disconnect the same nodes twice.
    // Completed sounds clean themselves up; the manager owns explicit teardown.
    if (!sound.play()) sound.destroy();
  }
}
