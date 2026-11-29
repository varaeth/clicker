import { mkdir, writeFile } from 'node:fs/promises';
import { SOUND_KEYS, synthesize, encodeWav } from '../src/game/generatedAudio.ts';

const directory = new URL('../public/generated-audio/', import.meta.url);
await mkdir(directory, { recursive: true });
for (const key of SOUND_KEYS) {
  await writeFile(new URL(`${key}.wav`, directory), encodeWav(synthesize(key, 22050), 22050));
}
