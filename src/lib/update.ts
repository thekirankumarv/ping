import Constants from 'expo-constants';
import { downloadUpdate, installApk } from '../../modules/ping-call';
import { readPrefs, writePrefs } from './prefs';

// Updates come from the private releases repo, read with a read-only token baked in at build time
// (EXPO_PUBLIC_RELEASES_TOKEN in .env.local, never committed).
const REPO = 'thekirankumarv/ping-releases';
const TOKEN = process.env.EXPO_PUBLIC_RELEASES_TOKEN;
export const version = Constants.expoConfig?.version ?? '0';
export const canUpdate = !!TOKEN;

export type Release = { version: string; notes: string; asset: string; size: number };

export async function latest(): Promise<Release | null> {
  if (!TOKEN) return null;
  const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
    headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/vnd.github+json' },
  });
  if (!r.ok) throw new Error(`GitHub ${r.status}`);
  const j = await r.json();
  const apk = (j.assets as { name: string; url: string; size: number }[] | undefined)?.find((a) => a.name.endsWith('.apk'));
  return apk ? { version: String(j.tag_name).replace(/^v/, ''), notes: j.body ?? '', asset: apk.url, size: apk.size } : null;
}

export function newer(a: string, b: string) {
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}

export async function install(r: Release) {
  return installApk(await downloadUpdate(r.asset, TOKEN!));
}

// Once a day, quietly: the newer release, if any, so the app can mention it.
export async function dailyCheck(): Promise<Release | null> {
  const last = Number(readPrefs('ping.update.json').at ?? 0);
  if (!TOKEN || Date.now() - last < 86_400_000) return null;
  writePrefs('ping.update.json', { at: Date.now() });
  const r = await latest().catch(() => null);
  return r && newer(r.version, version) ? r : null;
}
