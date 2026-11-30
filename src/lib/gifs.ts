import { File, Paths } from 'expo-file-system';

const KEY = process.env.EXPO_PUBLIC_GIPHY_KEY;
export const canSearchGifs = !!KEY;

export type Gif = { id: string; thumb: string; url: string; w: number; h: number };
type Img = { url: string; width: string; height: string };

export async function searchGifs(q: string): Promise<Gif[]> {
  const path = q.trim() ? `search?q=${encodeURIComponent(q.trim())}&` : 'trending?';
  const r = await fetch(`https://api.giphy.com/v1/gifs/${path}api_key=${KEY}&limit=30&rating=pg-13`);
  if (!r.ok) throw new Error(`giphy ${r.status}`);
  const { data } = (await r.json()) as { data: { id: string; images: Record<string, Img> }[] };
  return data.map(({ id, images: i }) => ({
    id,
    thumb: i.fixed_width_downsampled.url,
    url: i.fixed_width.url,
    w: +i.fixed_width.width,
    h: +i.fixed_width.height,
  }));
}

export async function downloadGif(g: Gif) {
  const f = new File(Paths.cache, `giphy-${g.id}.gif`);
  if (!f.exists) await File.downloadFileAsync(g.url, f);
  return f.uri;
}
