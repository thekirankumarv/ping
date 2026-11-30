import { requireNativeModule } from 'expo';

export type Fix = { lat: number; lng: number; acc: number; at: number };

const native = requireNativeModule<{
  start(title: string, video: boolean): void;
  stop(): void;
  ring(): void;
  stopRinging(): void;
  ringing(): { chat: string; video: boolean } | null;
  ringtoneName(): string;
  setPreviewChats(ids: string[]): void;
  currentLocation(): Promise<Fix | null>;
  startLive(until: number): void;
  stopLive(): void;
  downloadUpdate(url: string, token: string): Promise<string>;
  installApk(path: string): 'started' | 'permission';
  pickRingtone(): Promise<string | null>;
}>('PingCall');

// Android silences mic and camera in the background unless a foreground service ("Ongoing call") runs.
export const startCallService = (title: string, video: boolean) => native.start(title, video);
export const stopCallService = () => native.stop();

// stopRinging also stops a ring started by a push.
export const ring = () => native.ring();
export const stopRinging = () => native.stopRinging();
export const ringing = () => native.ringing();

export const setPreviewChats = (ids: string[]) => native.setPreviewChats(ids);

export const ringtoneName = () => native.ringtoneName();
export const pickRingtone = () => native.pickRingtone();

export const currentLocation = () => native.currentLocation();
export const startLive = (until: number) => native.startLive(until);
export const stopLive = () => native.stopLive();

export const downloadUpdate = (url: string, token: string) => native.downloadUpdate(url, token);
export const installApk = (path: string) => native.installApk(path);
