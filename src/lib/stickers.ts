import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { create } from 'zustand';
import { randomBytes } from './crypto';
import { readPrefs, writePrefs } from './prefs';

// Your sticker collection: made from your photos or saved from chats. Only on this phone.
export type Sticker = { id: string; uri: string; fav: boolean; ts: number };
const PREFS = 'ping.stickers.json';
const dir = new Directory(Paths.document, 'stickers');
const hex = (n: number) => Array.from(randomBytes(n), (b) => b.toString(16).padStart(2, '0')).join('');

export const useStickers = create<{ list: Sticker[] }>(() => ({ list: (readPrefs(PREFS).list as Sticker[] | undefined) ?? [] }));
function save(list: Sticker[]) {
  useStickers.setState({ list });
  writePrefs(PREFS, { list });
}

// At most 512 px WebP, so stickers stay small to send.
export async function addSticker(uri: string) {
  dir.create({ intermediates: true, idempotent: true });
  const src = await ImageManipulator.manipulate(uri).renderAsync();
  const w = Math.round(src.width * Math.min(1, 512 / Math.max(src.width, src.height)));
  const out = await (await ImageManipulator.manipulate(uri).resize({ width: w }).renderAsync()).saveAsync({ compress: 0.85, format: SaveFormat.WEBP });
  const f = new File(dir, `${hex(8)}.webp`);
  new File(out.uri).moveSync(f);
  const s: Sticker = { id: hex(8), uri: f.uri, fav: false, ts: Date.now() };
  save([s, ...useStickers.getState().list]);
  return s;
}

export const toggleFav = (id: string) => save(useStickers.getState().list.map((s) => (s.id === id ? { ...s, fav: !s.fav } : s)));

export function removeSticker(id: string) {
  const s = useStickers.getState().list.find((x) => x.id === id);
  if (s) new File(s.uri).delete();
  save(useStickers.getState().list.filter((x) => x.id !== id));
}
