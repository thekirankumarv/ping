import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance, AndroidNotificationVisibility } from 'expo-notifications';
import { AppState } from 'react-native';

export const PUSH_PREFS = 'ping.push.json';
export const REPLY_TASK = 'ping-reply';

Notifications.setNotificationHandler({
  handleNotification: async (n) => {
    const quiet = AppState.currentState === 'active' && !n.request.content.data?.jump;
    return { shouldShowBanner: !quiet, shouldShowList: !quiet, shouldPlaySound: !quiet, shouldSetBadge: false };
  },
});

export async function registerPush(): Promise<string | null> {
  const projectId = Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) return null;
  try {
    await Notifications.setNotificationChannelAsync('messages', {
      name: 'Messages',
      importance: AndroidImportance.MAX,
      vibrationPattern: [0, 180, 120, 180],
      lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
    });
    await Notifications.deleteNotificationChannelAsync('calls');
    await Notifications.setNotificationChannelAsync('preview-alerts', {
      name: 'Message previews',
      importance: AndroidImportance.MAX,
      vibrationPattern: [0, 180, 120, 180],
      lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
    });
    await Notifications.setNotificationChannelAsync('previews', {
      name: 'Message preview updates',
      importance: AndroidImportance.HIGH,
      sound: null,
      enableVibrate: false,
      lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
    });
    await Notifications.setNotificationCategoryAsync('reply', [
      {
        identifier: 'reply',
        buttonTitle: 'Reply',
        textInput: { submitButtonTitle: 'Send', placeholder: 'Message' },
        options: { opensAppToForeground: false },
      },
    ]);
    await Notifications.registerTaskAsync(REPLY_TASK);
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') return null;
    return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch {
    return null;
  }
}

// Content-free on purpose: the message stays encrypted in the relay.
// Data-only so call-ring.js can fold a chat's pushes into one alert.
export function sendPush(to: string | null | undefined, chat: string) {
  if (!to) return;
  fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ to, priority: 'high', data: { chat, msg: true } }),
  }).catch(() => {});
}

export function clearChatAlert(chat: string) {
  Notifications.dismissNotificationAsync(`expo-notifications://foreign_notifications?tag=ping-chat:${chat}&id=2`).catch(() => {});
  Notifications.dismissNotificationAsync(`preview:${chat}`).catch(() => {});
}

// Decrypted on this phone, only for contacts the user opted in.
export async function showPreview(chat: string, title: string, lines: string[], alert = false) {
  await Notifications.scheduleNotificationAsync({
    identifier: `preview:${chat}`,
    content: { title, body: lines.join('\n'), data: { chat }, categoryIdentifier: 'reply' },
    trigger: { channelId: alert ? 'preview-alerts' : 'previews' },
  });
  Notifications.dismissNotificationAsync(`expo-notifications://foreign_notifications?tag=ping-chat:${chat}&id=2`).catch(() => {});
}

// Data-only: Android shows a titled push itself, so it never reaches the ringer.
export function callPush(to: string | null | undefined, chat: string, video: boolean) {
  if (!to) return;
  fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    // text: read by phones on 1.0.4 or older.
    body: JSON.stringify({ to, priority: 'high', data: { chat, call: true, video, text: video ? 'Incoming video call' : 'Incoming call' } }),
  }).catch(() => {});
}

export function hushPush(to: string | null | undefined, chat: string) {
  if (!to) return;
  fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ to, priority: 'high', data: { chat, hush: true } }),
  }).catch(() => {});
}
