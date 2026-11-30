import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { AppState } from 'react-native';
import * as core from './core';
import { sql } from './db';
import { loadKeys } from './identity';
import { readPrefs } from './prefs';
import { clearChatAlert, PUSH_PREFS, REPLY_TASK, showPreview } from './push';
import { catchUp, savedIdent } from './relay';

// Sets up the database and keys when PING was closed; false before the first launch.
export async function ready() {
  const { uid } = savedIdent();
  if (!uid) return false;
  try {
    core.myId();
  } catch {
    core.init(sql, { id: uid, secret: (await loadKeys()).secret, push: (readPrefs(PUSH_PREFS).token as string) ?? null });
  }
  return true;
}

// In a group each line says who wrote it.
const line = (c: core.Contact) => (m: core.Msg) => (c.members ? `${core.memberName(m.author)}: ` : '') + core.summary(m);

// Started natively by a message push while PING is closed: download what arrived so the sender sees "delivered",
// then show the text for contacts the user opted in. Only the chat the push was for alerts; the rest update quietly.
export async function wake(data?: { chat?: string }) {
  if (!(await ready())) return;
  await catchUp();
  for (const { c, msgs } of core.previews()) await showPreview(c.id, c.label, msgs.reverse().map(line(c)), c.id === data?.chat).catch(() => {});
}

// Reply typed into a preview notification: send it, mark their messages read, and show it under their
// messages in the notification, like WhatsApp (Android keeps the reply box spinning until the notification changes).
async function reply(r: Notifications.NotificationResponse) {
  // The background task gets the notification's data still as a JSON string (dataString); the listener gets it parsed.
  const content = r.notification.request.content as typeof r.notification.request.content & { dataString?: string };
  const chat = content.data?.chat ?? (content.dataString ? JSON.parse(content.dataString).chat : undefined);
  const text = r.userText?.trim();
  if (r.actionIdentifier !== 'reply' || typeof chat !== 'string' || !text || !(await ready())) return;
  const c = core.contact(chat);
  const theirs =
    (c &&
      core
        .previews()
        .find((p) => p.c.id === chat)
        ?.msgs.reverse()
        .map(line(c))) ??
    [];
  core.sendText(chat, text);
  core.markRead(chat);
  await catchUp();
  if (c) await showPreview(chat, c.label, [...theirs, `You: ${text}`]).catch(() => clearChatAlert(chat));
  else clearChatAlert(chat);
}

// Android hands a notification reply to only one of these: the task while PING is in the background or
// closed, the listener while it is on screen.
TaskManager.defineTask<Notifications.NotificationTaskPayload>(REPLY_TASK, async ({ data }) => {
  if (data && 'actionIdentifier' in data) await reply(data);
});
Notifications.addNotificationResponseReceivedListener((r) => {
  if (AppState.currentState === 'active') void reply(r);
});
