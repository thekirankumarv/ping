import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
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

// Started natively by a message push while PING is closed: download what arrived so the sender sees "delivered",
// then show the text for contacts the user opted in.
export async function wake() {
  if (!(await ready())) return;
  await catchUp();
  for (const { c, msgs } of core.previews()) await showPreview(c.id, c.label, msgs.reverse().map(core.summary)).catch(() => {});
}

// Reply typed into a preview notification: send it, mark their messages read, then clear the
// notification (Android keeps the reply box spinning until it changes).
TaskManager.defineTask<Notifications.NotificationTaskPayload>(REPLY_TASK, async ({ data }) => {
  if (!data || !('actionIdentifier' in data) || data.actionIdentifier !== 'reply') return;
  const chat = data.notification.request.content.data?.chat;
  const text = data.userText?.trim();
  if (typeof chat !== 'string' || !text || !(await ready())) return;
  core.sendText(chat, text);
  core.markRead(chat);
  await catchUp();
  clearChatAlert(chat);
});
