import { requireNativeModule } from 'expo';

// Keeps the mic (and camera) live while PING is in the background or the screen is locked during a call.
// Android silences both for background apps unless a foreground service is running, shown as "Ongoing call".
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

export const startCallService = (title: string, video: boolean) => native.start(title, video);
export const stopCallService = () => native.stop();

// Incoming-call ringer: the chosen ringtone at ringtone volume, looping. stopRinging also stops the one a push started.
export const ring = () => native.ring();
export const stopRinging = () => native.stopRinging();
// Who the push says is calling, while the phone rings; null otherwise.
export const ringing = () => native.ringing();

// Chats with message text in notifications: their pushes skip the "N new messages" alert, PING posts the preview.
export const setPreviewChats = (ids: string[]) => native.setPreviewChats(ids);

// Call ringtone, chosen with Android's own picker. Defaults to the phone's ringtone.
export const ringtoneName = () => native.ringtoneName();
export const pickRingtone = () => native.pickRingtone();

// Location: one fix now, or live updates until a time (they reach lib/location.ts even with PING closed).
export const currentLocation = () => native.currentLocation();
export const startLive = (until: number) => native.startLive(until);
export const stopLive = () => native.stopLive();

// In-app updates (lib/update.ts).
export const downloadUpdate = (url: string, token: string) => native.downloadUpdate(url, token);
export const installApk = (path: string) => native.installApk(path);
