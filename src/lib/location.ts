import { PermissionsAndroid } from 'react-native';
import { currentLocation, startLive, stopLive, type Fix } from '../../modules/ping-call';
import * as core from './core';
import { readPrefs, writePrefs } from './prefs';
import { catchUp } from './relay';
import { ready } from './wake';

type Live = { id: string; until: number };
const PREFS = 'ping.live.json';
const sessions = (): Live[] => ((readPrefs(PREFS).list as Live[] | undefined) ?? []).filter((s) => s.until > Date.now());
function save(list: Live[]) {
  writePrefs(PREFS, { list });
  if (list.length) startLive(Math.max(...list.map((s) => s.until)));
  else stopLive();
}

async function allowed() {
  const P = PermissionsAndroid.PERMISSIONS;
  const r = await PermissionsAndroid.requestMultiple([P.ACCESS_FINE_LOCATION, P.ACCESS_COARSE_LOCATION]);
  return r[P.ACCESS_FINE_LOCATION] === 'granted' || r[P.ACCESS_COARSE_LOCATION] === 'granted';
}

export async function shareLocation(chat: string, minutes?: number): Promise<'ok' | 'denied' | 'no-fix'> {
  if (!(await allowed())) return 'denied';
  const fix = await currentLocation();
  if (!fix) return 'no-fix';
  const until = minutes ? Date.now() + minutes * 60_000 : undefined;
  const id = core.sendLocation(chat, { ...fix, ...(until ? { until } : {}) });
  if (id && until) save([...sessions(), { id, until }]);
  return 'ok';
}

export function stopSharing(id: string) {
  const m = core.message(id);
  const loc = m && core.metaOf(m).loc;
  if (loc) core.moveLocation(id, { ...loc, until: Date.now() });
  save(sessions().filter((s) => s.id !== id));
}

export async function onFix(fix: Fix) {
  if (!(await ready())) return;
  const live = sessions();
  for (const s of live) if (core.message(s.id)) core.moveLocation(s.id, { ...fix, until: s.until });
  save(live.filter((s) => core.message(s.id) && !core.message(s.id)!.gone));
  await catchUp();
}
