import webpush from "web-push";
import { club as baseClub } from "./config.js";
import { appendAlerts, noticeAlerts } from "./alert-log.js";
import { resultNotices, startNotices } from "./notify.js";
import {
  blobsPushStore,
  broadcast,
  sendNotices,
  vapidKeys,
  wantsTopic,
  type PushSender,
  type PushStore,
} from "./push.js";
import { dueReminders, pruneSent, reminderMessage } from "./club-events.js";
import { fetchAndStore, type Fetched } from "./refresh.js";
import { effectiveClub } from "./settings.js";
import type { RegattaStore } from "./store.js";

/** Signs pushes with the site's keys. The subject tells push services who is sending. */
export async function webPushSender(store: PushStore): Promise<PushSender> {
  const keys = await vapidKeys(store, () => webpush.generateVAPIDKeys());
  const subject = process.env.URL ?? "https://crewdash.netlify.app";
  return async (subscription, payload) => {
    await webpush.sendNotification(subscription, JSON.stringify(payload), {
      TTL: 6 * 60 * 60,
      vapidDetails: { subject, publicKey: keys.publicKey, privateKey: keys.privateKey },
    });
  };
}

/** Notifies followers about results that finished or changed in these fetches. */
export async function notifyFetched(
  fetched: Fetched[],
  regattas: RegattaStore,
  pushStore: PushStore = blobsPushStore(),
): Promise<{ sent: number; removed: number }> {
  if (fetched.length === 0) return { sent: 0, removed: 0 };
  const settings = await regattas.getSettings();
  const club = effectiveClub(baseClub, settings);
  const now = new Date();
  const notices = fetched.flatMap(({ previous, record }) => [
    ...startNotices(previous?.regatta ?? null, record.regatta, club, settings, club.timezone, now),
    ...resultNotices(previous?.regatta ?? null, record.regatta, club, settings),
  ]);
  if (notices.length === 0) return { sent: 0, removed: 0 };
  // Logged whether or not anyone subscribed, so the bell shows them. A logging failure
  // mustn't stop the alerts going out.
  try {
    await regattas.putAlertLog(appendAlerts(await regattas.getAlertLog(), noticeAlerts(notices)));
  } catch (err) {
    console.error("Logging alerts failed:", err);
  }
  return sendNotices(notices, pushStore, await webPushSender(pushStore));
}

/** Fetches one regatta now, as an admin or coach asked, and notifies followers like the
 * scheduled refresh does. The regatta is saved first, so a notification failure is only logged. */
export async function refreshAndNotify(id: string, store: RegattaStore): Promise<void> {
  const fetched = await fetchAndStore(id, store);
  try {
    await notifyFetched([fetched], store);
  } catch (err) {
    console.error("Notifying followers failed:", err);
  }
}

/**
 * Sends club event reminders that are due. Runs with the scheduled refresh, so it adds no
 * function runs. Returns how many reminders went out.
 */
export async function sendEventReminders(
  store: RegattaStore,
  timeZone: string,
  pushStore: PushStore = blobsPushStore(),
  now: Date = new Date(),
  sender?: PushSender,
): Promise<number> {
  const events = await store.getClubEvents();
  // Most runs end here, after one small read.
  if (!events.some((e) => e.reminder !== "none")) return 0;
  const sent = await store.getRemindersSent();
  const due = dueReminders(events, sent, now, timeZone);
  if (due.length === 0) return 0;
  // Recorded before sending, so a failure further on can't repeat a reminder every 5 minutes.
  const at = now.toISOString();
  await store.putRemindersSent(
    pruneSent({ ...sent, ...Object.fromEntries(due.map(({ key }) => [key, at])) }, now),
  );
  const messages = due.map(({ event }) => ({
    event,
    ...reminderMessage(event, now, timeZone),
    url: `/club#event-${event.id}`,
  }));
  try {
    await store.putAlertLog(
      appendAlerts(
        await store.getAlertLog(),
        messages.map(({ title, body, url }) => ({ kind: "event" as const, title, body, url })),
        now,
      ),
    );
  } catch (err) {
    console.error("Logging event reminders failed:", err);
  }
  const send = sender ?? (await webPushSender(pushStore));
  for (const { event, title, body, url } of messages) {
    await broadcast({ title, body, url, tag: `event:${event.id}` }, pushStore, send, (sub) =>
      wantsTopic(sub.follow, event.topic),
    );
  }
  return messages.length;
}
