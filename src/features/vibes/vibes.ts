// Placeholder vibes: no music files and no licences needed, the sounds are generated in the browser.
// To use real tracks later: put files in public/assets/music/ and add `src: '/assets/music/<file>.mp3'` to an entry
// (an entry with `src` plays the file in a loop instead of the generated sound). Check each track's licence first.
export const VIBES = [
  { id: 'rain', synth: 'rain' },
  { id: 'cafe', synth: 'cafe' },
  { id: 'pad', synth: 'pad' },
] as const satisfies readonly { id: string; synth?: 'rain' | 'cafe' | 'pad'; src?: string }[];

export type VibeId = (typeof VIBES)[number]['id'];
export type VibeDef = { id: string; synth?: 'rain' | 'cafe' | 'pad'; src?: string };
