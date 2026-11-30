import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance, AndroidNotificationVisibility } from 'expo-notifications';
import { AppState } from 'react-native';

export const PUSH_PREFS = 'ping.push.json';
// Runs wake.ts's reply handler when Send is tapped in a notification while PING is in the background or closed.
export const REPLY_TASK = 'ping-reply';

// No message banner while PING is open; realtime already shows it. Reminders always show.
Notifications.setNotificationHandler({
  handleNotification: async (n) => {
    const quiet = AppState.currentState === 'active' && !n.request.content.data?.jump;
    return { shouldShowBanner: !quiet, shouldShowList: !quiet, shouldPlaySound: !quiet, shouldSetBadge: false };
  },
});

// Needs an EAS project id and Firebase credentials in the build; returns null until both exist.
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
    // Calls ring from modules/ping-call now (the chosen ringtone at ringtone volume); this channel only played a quiet tone.
    await Notifications.deleteNotificationChannelAsync('calls');
    // A new message's preview alerts; updating one (after a reply, or other chats caught up) stays silent.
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

// Content-free on purpose: the message itself stays encrypted in the relay.
// Data-only so the native service (plugins/call-ring.js) can fold a chat's pushes into one "N new messages" alert.
export function sendPush(to: string | null | undefined, chat: string) {
  if (!to) return;
  fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ to, priority: 'high', data: { chat, msg: true } }),
  }).catch(() => {});
}

// Opening the chat clears its alerts and restarts the count.
export function clearChatAlert(chat: string) {
  Notifications.dismissNotificationAsync(`expo-notifications://foreign_notifications?tag=ping-chat:${chat}&id=2`).catch(() => {});
  Notifications.dismissNotificationAsync(`preview:${chat}`).catch(() => {});
}

// Decrypted on this phone, for contacts the user opted in: who wrote, what they wrote, and a reply box.
export async function showPreview(chat: string, title: string, lines: string[], alert = false) {
  await Notifications.scheduleNotificationAsync({
    identifier: `preview:${chat}`,
    content: { title, body: lines.join('\n'), data: { chat }, categoryIdentifier: 'reply' },
    trigger: { channelId: alert ? 'preview-alerts' : 'previews' },
  });
  Notifications.dismissNotificationAsync(`expo-notifications://foreign_notifications?tag=ping-chat:${chat}&id=2`).catch(() => {});
}

// Data-only on purpose: a push with a title is shown by Android itself while PING is closed (one beep),
// a data-only one reaches the native ringer (plugins/call-ring.js), which rings until answered.
export function callPush(to: string | null | undefined, chat: string, video: boolean) {
  if (!to) return;
  fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    // text: for phones still on 1.0.4 or older, which read it for the notification.
    body: JSON.stringify({ to, priority: 'high', data: { chat, call: true, video, text: video ? 'Incoming video call' : 'Incoming call' } }),
  }).catch(() => {});
}

// Stops the closed phone ringing when the caller gives up first.
export function hushPush(to: string | null | undefined, chat: string) {
  if (!to) return;
  fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ to, priority: 'high', data: { chat, hush: true } }),
  }).catch(() => {});
}
