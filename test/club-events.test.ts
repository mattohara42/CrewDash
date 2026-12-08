import { describe, expect, it } from "vitest";
import {
  deleteEvent,
  dueReminders,
  parseClubEvents,
  pruneSent,
  reminderAt,
  reminderMessage,
  saveEvent,
  upcomingEvents,
  type ClubEvent,
} from "../src/lib/club-events.js";
import { clubEventCalendar } from "../src/lib/ics.js";
import { sendEventReminders } from "../src/lib/notify-run.js";
import { memoryPushStore, type StoredSubscription } from "../src/lib/push.js";
import { memoryStore } from "../src/lib/store.js";

const TZ = "America/New_York";
const today = "2026-12-08";
const event = (over: Partial<ClubEvent> = {}): ClubEvent => ({
  id: "e1",
  title: "Team dinner",
  date: "2026-12-12",
  time: "18:30",
  place: "Boathouse",
  details: "",
  url: "",
  topic: "events",
  reminder: "day-before",
  ...over,
});
const input = (over: Record<string, string> = {}) => ({
  title: "Team dinner",
  date: "2026-12-12",
  time: "18:30",
  place: "Boathouse",
  details: "",
  url: "",
  topic: "events",
  reminder: "day-before",
  ...over,
});

describe("club events", () => {
  it("reads stored events, dropping broken ones and fixing bad fields", () => {
    expect(
      parseClubEvents([
        { id: "a", title: "Dinner", date: "2026-12-12", time: "6pm", topic: "x", url: "http://x" },
        { id: "b", title: "No date" },
        null,
      ]),
    ).toEqual([
      {
        id: "a",
        title: "Dinner",
        date: "2026-12-12",
        time: "",
        place: "",
        details: "",
        url: "",
        topic: "events",
        reminder: "none",
      },
    ]);
    expect(parseClubEvents("nope")).toEqual([]);
  });

  it("saves, edits and deletes, and explains what it can't save", () => {
    const first = saveEvent([], input(), today, new Date("2026-12-08T12:00:00Z"));
    if (!("list" in first)) throw new Error(first.error);
    const id = first.list[0]!.id;
    const moved = saveEvent(first.list, input({ id, date: "2026-12-13" }), today);
    if (!("list" in moved)) throw new Error(moved.error);
    expect(moved.list.map((e) => e.date)).toEqual(["2026-12-13"]);
    expect(deleteEvent(moved.list, id)).toEqual([]);
    expect(saveEvent([], input({ title: " " }), today)).toEqual({
      error: "An event needs a title.",
    });
    expect(saveEvent([], input({ date: "" }), today)).toEqual({ error: "An event needs a date." });
    expect(saveEvent([], input({ time: "6:30pm" }), today)).toEqual({
      error: "Use a time like 18:30.",
    });
    expect(saveEvent([], input({ url: "http://x.org" }), today)).toEqual({
      error: "The link needs to start with https://",
    });
  });

  it("drops events more than 30 days past when saving", () => {
    const old = event({ id: "old", date: "2026-10-01" });
    const recent = event({ id: "recent", date: "2026-11-20" });
    const saved = saveEvent([old, recent], input(), today);
    if (!("list" in saved)) throw new Error(saved.error);
    expect(saved.list.map((e) => e.id).includes("old")).toBe(false);
    expect(saved.list.map((e) => e.id).includes("recent")).toBe(true);
  });

  it("lists upcoming events soonest first, all-day before timed", () => {
    const list = [
      event({ id: "late", date: "2026-12-12", time: "19:00" }),
      event({ id: "past", date: "2026-12-07" }),
      event({ id: "allday", date: "2026-12-12", time: "" }),
      event({ id: "today", date: today, time: "07:00" }),
    ];
    expect(upcomingEvents(list, today).map((e) => e.id)).toEqual(["today", "allday", "late"]);
  });

  it("times reminders in the club's time zone", () => {
    // 6 PM in New York the evening before, in winter (UTC-5).
    expect(reminderAt(event(), TZ)?.toISOString()).toBe("2026-12-11T23:00:00.000Z");
    expect(reminderAt(event({ reminder: "same-day" }), TZ)?.toISOString()).toBe(
      "2026-12-12T21:30:00.000Z",
    );
    expect(reminderAt(event({ reminder: "same-day", time: "" }), TZ)?.toISOString()).toBe(
      "2026-12-12T13:00:00.000Z",
    );
    expect(reminderAt(event({ reminder: "none" }), TZ)).toBeNull();
  });

  it("sends each reminder once, not when very late, and again if the event moves", () => {
    const list = [event()];
    const due = new Date("2026-12-11T23:02:00Z");
    expect(dueReminders(list, {}, new Date("2026-12-11T22:55:00Z"), TZ)).toEqual([]);
    const [first] = dueReminders(list, {}, due, TZ);
    expect(first?.event.id).toBe("e1");
    expect(dueReminders(list, { [first!.key]: due.toISOString() }, due, TZ)).toEqual([]);
    expect(dueReminders(list, {}, new Date("2026-12-12T06:00:00Z"), TZ)).toEqual([]);
    const moved = [event({ date: "2026-12-13" })];
    const later = new Date("2026-12-12T23:01:00Z");
    expect(dueReminders(moved, { [first!.key]: due.toISOString() }, later, TZ)).toHaveLength(1);
  });

  it("forgets reminders sent over 30 days ago", () => {
    const now = new Date("2026-12-08T12:00:00Z");
    expect(
      pruneSent({ a: "2026-10-01T00:00:00.000Z", b: "2026-12-01T00:00:00.000Z" }, now),
    ).toEqual({ b: "2026-12-01T00:00:00.000Z" });
  });

  it("words the reminder by day", () => {
    const evening = new Date("2026-12-11T23:00:00Z");
    expect(reminderMessage(event(), evening, TZ, "en-US")).toEqual({
      title: "Team dinner",
      body: "Tomorrow 6:30 PM · Boathouse",
    });
    expect(reminderMessage(event({ time: "", place: "" }), evening, TZ, "en-US").body).toBe(
      "Tomorrow",
    );
    expect(reminderMessage(event({ date: "2026-12-20" }), evening, TZ, "en-US").body).toBe(
      "Sun, Dec 20, 6:30 PM · Boathouse",
    );
  });

  it("makes a calendar file for one event", () => {
    const now = new Date("2026-12-08T12:00:00Z");
    const timed = clubEventCalendar(event({ details: "Bring a dish, please" }), TZ, now);
    expect(timed).toContain("DTSTART:20261212T233000Z");
    expect(timed).toContain("DTEND:20261213T013000Z");
    expect(timed).toContain("SUMMARY:Team dinner");
    expect(timed).toContain("DESCRIPTION:Bring a dish\\, please");
    expect(timed).toContain("LOCATION:Boathouse");
    const allDay = clubEventCalendar(event({ time: "" }), TZ, now);
    expect(allDay).toContain("DTSTART;VALUE=DATE:20261212");
    expect(allDay).toContain("DTEND;VALUE=DATE:20261213");
  });
});

describe("sending event reminders", () => {
  // Saved before club news topics existed, so its follow has none.
  const subscription = (endpoint: string) =>
    ({
      subscription: { endpoint, keys: { p256dh: "p", auth: "a" } },
      follow: { all: true, events: [] },
      createdAt: "2026-12-01T00:00:00.000Z",
    }) as unknown as StoredSubscription;

  it("pushes and logs a due reminder once", async () => {
    const store = memoryStore();
    await store.putClubEvents([event()]);
    const pushStore = memoryPushStore();
    await pushStore.put(subscription("https://fcm.googleapis.com/one"));
    const sent: { title: string; tag: string }[] = [];
    const send = async (_s: unknown, p: { title: string; tag: string }) => {
      sent.push(p);
    };
    const now = new Date("2026-12-11T23:03:00Z");
    expect(await sendEventReminders(store, TZ, pushStore, now, send)).toBe(1);
    expect(sent).toEqual([expect.objectContaining({ title: "Team dinner", tag: "event:e1" })]);
    const log = await store.getAlertLog();
    expect(log[0]).toMatchObject({ kind: "event", title: "Team dinner", url: "/club#event-e1" });
    expect(await sendEventReminders(store, TZ, pushStore, now, send)).toBe(0);
    expect(sent).toHaveLength(1);
  });

  it("only pushes to phones that chose the event's kind", async () => {
    const store = memoryStore();
    await store.putClubEvents([event({ topic: "volunteer" })]);
    const pushStore = memoryPushStore();
    await pushStore.put(subscription("https://fcm.googleapis.com/older"));
    await pushStore.put({
      ...subscription("https://fcm.googleapis.com/volunteers"),
      follow: { all: false, events: [], topics: ["volunteer"] },
    });
    await pushStore.put({
      ...subscription("https://fcm.googleapis.com/results-only"),
      follow: { all: true, events: [], topics: [] },
    });
    const to: string[] = [];
    const send = async (s: { endpoint: string }) => {
      to.push(s.endpoint);
    };
    await sendEventReminders(store, TZ, pushStore, new Date("2026-12-11T23:03:00Z"), send);
    expect(to.sort()).toEqual([
      "https://fcm.googleapis.com/older",
      "https://fcm.googleapis.com/volunteers",
    ]);
  });

  it("does nothing without reminders set", async () => {
    const store = memoryStore();
    await store.putClubEvents([event({ reminder: "none" })]);
    const send = async () => {
      throw new Error("should not send");
    };
    expect(
      await sendEventReminders(
        store,
        TZ,
        memoryPushStore(),
        new Date("2026-12-11T23:03:00Z"),
        send,
      ),
    ).toBe(0);
  });
});
