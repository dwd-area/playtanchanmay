import type { ZoneId } from './zones';

export type ObjectId =
  | 'books' | 'laptop' | 'lamp' | 'plant' | 'notebook' | 'pencil' | 'rug'
  | 'controller' | 'mug' | 'window' | 'floorLamp';

export type ObjectBehavior =
  | { type: 'randomQuip'; listKey: 'objects.books' | 'objects.laptop' | 'objects.plant' | 'objects.notebook' | 'objects.controller' | 'objects.window' }
  | { type: 'quip'; key: 'objects.pencil' | 'objects.rug' }
  | { type: 'toggle'; onKey: 'objects.lamp.on' | 'objects.floorLamp.on'; offKey: 'objects.lamp.off' | 'objects.floorLamp.off' }
  | { type: 'mug' };

export interface SceneObject {
  id: ObjectId;
  zone: ZoneId;
  emoji: string;
  /** Position inside the scene, in % from the left and from the bottom. */
  x: number;
  y: number;
  /** Emoji size in rem. */
  size: number;
  behavior: ObjectBehavior;
}

export const OBJECTS: SceneObject[] = [
  // study nook
  { id: 'books', zone: 'study', emoji: '📚', x: 12, y: 50, size: 2.2, behavior: { type: 'randomQuip', listKey: 'objects.books' } },
  { id: 'lamp', zone: 'study', emoji: '💡', x: 80, y: 30, size: 2, behavior: { type: 'toggle', onKey: 'objects.lamp.on', offKey: 'objects.lamp.off' } },
  { id: 'laptop', zone: 'study', emoji: '💻', x: 40, y: 22, size: 1.8, behavior: { type: 'randomQuip', listKey: 'objects.laptop' } },
  { id: 'notebook', zone: 'study', emoji: '📓', x: 56, y: 22, size: 1.5, behavior: { type: 'randomQuip', listKey: 'objects.notebook' } },
  { id: 'pencil', zone: 'study', emoji: '✏️', x: 66, y: 22, size: 1.3, behavior: { type: 'quip', key: 'objects.pencil' } },
  { id: 'plant', zone: 'study', emoji: '🪴', x: 92, y: 26, size: 2.2, behavior: { type: 'randomQuip', listKey: 'objects.plant' } },
  { id: 'rug', zone: 'study', emoji: '', x: 50, y: 4, size: 2.2, behavior: { type: 'quip', key: 'objects.rug' } },
  // play nook
  { id: 'window', zone: 'play', emoji: '🪟', x: 14, y: 58, size: 2.6, behavior: { type: 'randomQuip', listKey: 'objects.window' } },
  { id: 'books', zone: 'play', emoji: '📚', x: 88, y: 56, size: 2.2, behavior: { type: 'randomQuip', listKey: 'objects.books' } },
  { id: 'controller', zone: 'play', emoji: '🎮', x: 45, y: 22, size: 2, behavior: { type: 'randomQuip', listKey: 'objects.controller' } },
  { id: 'mug', zone: 'play', emoji: '☕', x: 58, y: 22, size: 1.6, behavior: { type: 'mug' } },
  { id: 'floorLamp', zone: 'play', emoji: '🏮', x: 82, y: 28, size: 2.2, behavior: { type: 'toggle', onKey: 'objects.floorLamp.on', offKey: 'objects.floorLamp.off' } },
  { id: 'plant', zone: 'play', emoji: '🪴', x: 8, y: 26, size: 2.2, behavior: { type: 'randomQuip', listKey: 'objects.plant' } },
  { id: 'rug', zone: 'play', emoji: '', x: 50, y: 4, size: 2.2, behavior: { type: 'quip', key: 'objects.rug' } },
];
