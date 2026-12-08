import type { Config } from "@netlify/functions";
import { notifyFetched, sendEventReminders } from "../../src/lib/notify-run.js";
import { isRefreshHour, refreshRecent, warmConditions } from "../../src/lib/refresh.js";
import { loadClub } from "../../src/lib/club-settings.js";
import { club, isDemo } from "../../src/lib/config.js";
import { blobsStore } from "../../src/lib/store.js";

// Re-fetches regattas from the day before race day until a few days after,
// so new and corrected results reach CrewDash, then notifies followers.
export default async () => {
  // The demo's results are made up and never fetched.
  if (isDemo()) return;
  const store = blobsStore();
  // The time zone is in the club's settings, one small read.
  await loadClub(() => store.getClub());
  // Overnight in the club's time zone there's nothing to do, so the run ends here.
  if (!isRefreshHour(club.timezone)) return;
  const fetched = await refreshRecent(store);
  console.log(`Refreshed ${fetched.length} regattas`);
  try {
    const { sent, removed } = await notifyFetched(fetched, store);
    console.log(`Sent ${sent} notifications, removed ${removed} expired subscriptions`);
  } catch (err) {
    console.error("Notifying followers failed:", err);
  }
  try {
    const reminded = await sendEventReminders(store, club.timezone);
    if (reminded > 0) console.log(`Sent ${reminded} club event reminders`);
  } catch (err) {
    console.error("Club event reminders failed:", err);
  }
  try {
    console.log(`Weather warmed for ${await warmConditions(store)} race days`);
  } catch (err) {
    console.error("Warming the weather failed:", err);
  }
};

export const config: Config = {
  // Every 5 minutes, every day. Clubs race in every time zone and on any day of the week, so
  // the schedule can't know when racing is. Each run checks the club's local hours first,
  // then reads one small index of race dates (see summaries() in store.ts), and only fetches
  // regattas from the day before race day until a few days after. Off race day itself, each
  // regatta is only fetched once an hour (see refresh.ts).
  schedule: "*/5 * * * *",
};
