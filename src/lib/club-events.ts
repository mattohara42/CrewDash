import { addDays } from "../crewtimer/normalize.js";
import { club } from "./config.js";
import { formatClock, startMinutes } from "./format.js";
import { safeUrl } from "./venues.js";
import { localDate, zonedInstant } from "./today.js";

// Club events away from the water: the open house, team dinners, the banquet, an
// erg-a-thon. Coaches and admins add them, everyone sees them on the home and Club pages,
// and an event can send a reminder through the push alerts. Who's coming stays with the
// club's sign-up tool: CrewDash stores no names here.

// What an event is about. Each phone chooses which of these it gets reminders for.
export const TOPICS = ["events", "volunteer", "fundraising"] as const;
export type Topic = (typeof TOPICS)[number];
export const TOPIC_LABELS: Record<Topic, string> = {
  events: "Club events",
  volunteer: "Volunteering",
  fundraising: "Fundraising and merch",
};

export const REMINDERS = ["none", "day-before", "same-day"] as const;
export type Reminder = (typeof REMINDERS)[number];
export const REMINDER_LABELS: Record<Reminder, string> = {
  none: "No reminder",
  "day-before": "The evening before",
  "same-day": "On the day (2 hours before)",
};

export interface ClubEvent {
  id: string;
  title: string;
  // "2026-12-12", in the club's time zone.
  date: string;
  // "18:30", or "" for an all-day event.
  time: string;
  place: string;
  details: string;
  // A sign-up, RSVP or order page.
  url: string;
  topic: Topic;
  reminder: Reminder;
}

export const MAX_TITLE = 80;
export const MAX_PLACE = 120;
export const MAX_DETAILS = 400;
// Past events drop off after this, so the stored list stays short.
const KEEP_PAST_DAYS = 30;
const MAX_EVENTS = 100;
// A reminder that's late by more than this (the refresh was down overnight, say) is skipped.
const LATE_HOURS = 6;
const DAY_BEFORE_AT = 18 * 60;
const MORNING_AT = 8 * 60;
const HOURS_BEFORE = 2;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const str = (v: unknown) => (typeof v === "string" ? v : "");
const oneOf = <T extends string>(list: readonly T[], v: unknown, fallback: T): T =>
  list.includes(v as T) ? (v as T) : fallback;

export function parseClubEvents(value: unknown): ClubEvent[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((v: Partial<ClubEvent> | null) => {
    if (!v || typeof v.id !== "string" || !str(v.title) || !DATE.test(str(v.date))) return [];
    return [
      {
        id: v.id,
        title: str(v.title),
        date: str(v.date),
        time: TIME.test(str(v.time)) ? str(v.time) : "",
        place: str(v.place),
        details: str(v.details),
        url: safeUrl(str(v.url)),
        topic: oneOf(TOPICS, v.topic, "events"),
        reminder: oneOf(REMINDERS, v.reminder, "none"),
      },
    ];
  });
}

/** Soonest first. All-day events come before timed ones on the same day. */
function byWhen(a: ClubEvent, b: ClubEvent): number {
  return a.date.localeCompare(b.date) || a.time.localeCompare(b.time);
}

/**
 * Adds an event, or replaces the one with the same id, and drops events long past.
 * Returns an error to show when the input can't be saved.
 */
export function saveEvent(
  list: ClubEvent[],
  input: Omit<ClubEvent, "id" | "topic" | "reminder"> & {
    id?: string;
    topic: string;
    reminder: string;
  },
  today: string,
  now: Date = new Date(),
): { list: ClubEvent[] } | { error: string } {
  const title = input.title.replace(/\s+/g, " ").trim().slice(0, MAX_TITLE);
  if (!title) return { error: "An event needs a title." };
  if (!DATE.test(input.date)) return { error: "An event needs a date." };
  if (input.time && !TIME.test(input.time)) return { error: "Use a time like 18:30." };
  if (input.url && !safeUrl(input.url)) return { error: "The link needs to start with https://" };
  const event: ClubEvent = {
    id: input.id || `${now.getTime().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    title,
    date: input.date,
    time: input.time,
    place: input.place.trim().slice(0, MAX_PLACE),
    details: input.details.trim().slice(0, MAX_DETAILS),
    url: safeUrl(input.url),
    topic: oneOf(TOPICS, input.topic, "events"),
    reminder: oneOf(REMINDERS, input.reminder, "none"),
  };
  const kept = list.filter((e) => e.id !== event.id && e.date >= addDays(today, -KEEP_PAST_DAYS));
  return { list: [...kept, event].sort(byWhen).slice(-MAX_EVENTS) };
}

export function deleteEvent(list: ClubEvent[], id: string): ClubEvent[] {
  return list.filter((e) => e.id !== id);
}

/** Events from today on, soonest first. */
export function upcomingEvents(list: ClubEvent[], today: string): ClubEvent[] {
  return list.filter((e) => e.date >= today).sort(byWhen);
}

/** When an event's reminder goes out, or null when it has none. */
export function reminderAt(event: ClubEvent, timeZone: string): Date | null {
  const minutes = event.time ? startMinutes(event.time) : null;
  switch (event.reminder) {
    case "day-before":
      return zonedInstant(addDays(event.date, -1), DAY_BEFORE_AT, timeZone);
    case "same-day":
      return zonedInstant(
        event.date,
        minutes === null ? MORNING_AT : Math.max(0, minutes - HOURS_BEFORE * 60),
        timeZone,
      );
    default:
      return null;
  }
}

/**
 * Identifies one reminder. It includes the time it was due, so moving an event to another
 * day sends its reminder again for the new day.
 */
export function reminderKey(event: ClubEvent, at: Date): string {
  return `${event.id}@${at.toISOString()}`;
}

/** Events whose reminder is due now and hasn't been sent. */
export function dueReminders(
  list: ClubEvent[],
  sent: Record<string, string>,
  now: Date,
  timeZone: string,
): { event: ClubEvent; key: string }[] {
  return list.flatMap((event) => {
    const at = reminderAt(event, timeZone);
    if (!at) return [];
    const late = now.getTime() - at.getTime();
    const key = reminderKey(event, at);
    return late >= 0 && late < LATE_HOURS * 3_600_000 && !sent[key] ? [{ event, key }] : [];
  });
}

/** Forgets reminders sent long ago, so the record stays small. */
export function pruneSent(sent: Record<string, string>, now: Date): Record<string, string> {
  const cutoff = new Date(now.getTime() - KEEP_PAST_DAYS * 86_400_000).toISOString();
  return Object.fromEntries(Object.entries(sent).filter(([, at]) => at >= cutoff));
}

/** "Sat, Dec 12" in the club's way. */
function shortDate(date: string, locale: string = club.locale): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString(locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** "Sat, Dec 12, 6:30 PM", or "Sat, Dec 12" for an all-day event. */
export function eventWhen(event: ClubEvent, locale?: string): string {
  const minutes = event.time ? startMinutes(event.time) : null;
  const day = shortDate(event.date, locale);
  return minutes === null ? day : `${day}, ${formatClock(minutes, locale)}`;
}

/** The reminder's notification text. Event text is written by coaches and never names rowers. */
export function reminderMessage(
  event: ClubEvent,
  now: Date,
  timeZone: string,
  locale?: string,
): { title: string; body: string } {
  const today = localDate(now, timeZone);
  const day = event.date === today ? "Today" : event.date === addDays(today, 1) ? "Tomorrow" : null;
  const minutes = event.time ? startMinutes(event.time) : null;
  const time = minutes === null ? "" : formatClock(minutes, locale);
  const when = day ? [day, time].filter(Boolean).join(" ") : eventWhen(event, locale);
  return {
    title: event.title,
    body: [when, event.place].filter(Boolean).join(" · "),
  };
}
