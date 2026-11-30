import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidAudioContentType, AndroidAudioUsage, AndroidImportance, AndroidNotificationVisibility } from 'expo-notifications';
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
    // Android takes sound from the channel, not the push, and plays it once: ring.mp3 is ~36s to cover the ring window.
    await Notifications.setNotificationChannelAsync('calls', {
      name: 'Calls',
      importance: AndroidImportance.MAX,
      sound: 'ring.mp3',
      audioAttributes: { usage: AndroidAudioUsage.NOTIFICATION_RINGTONE, contentType: AndroidAudioContentType.SONIFICATION },
      vibrationPattern: [0, 600, 900, 600, 900, 600, 900, 600],
      lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
    });
    // Rich previews replace the "N new messages" alert that already buzzed, so they stay silent.
    await Notifications.setNotificationChannelAsync('previews', {
      name: 'Message previews',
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
export async function showPreview(chat: string, title: string, lines: string[]) {
  await Notifications.scheduleNotificationAsync({
    identifier: `preview:${chat}`,
    content: { title, body: lines.join('\n'), data: { chat }, categoryIdentifier: 'reply' },
    trigger: { channelId: 'previews' },
  });
  Notifications.dismissNotificationAsync(`expo-notifications://foreign_notifications?tag=ping-chat:${chat}&id=2`).catch(() => {});
}

// Data-only on purpose: a push with a title is shown by Android itself while PING is closed (one beep),
// a data-only one reaches the native ringer (plugins/call-ring.js), which rings until answered.
export function callPush(to: string | null | undefined, chat: string, text: string) {
  if (!to) return;
  fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ to, priority: 'high', data: { chat, call: true, text } }),
  }).catch(() => {});
}

// The native ringer (plugins/call-ring.js) posts the call alert; dismissing it stops the ringtone.
export const clearCallAlerts = () => Notifications.dismissNotificationAsync('expo-notifications://foreign_notifications?tag=ping-call&id=1').catch(() => {});

// Stops the closed phone ringing when the caller gives up first.
export function hushPush(to: string | null | undefined, chat: string) {
  if (!to) return;
  fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ to, priority: 'high', data: { chat, hush: true } }),
  }).catch(() => {});
}
