import { upcomingEvents, type ClubEvent } from "./club-events.js";
import type { StoredRegatta } from "./store.js";

// The home page's "Coming up" card: what's on at the club in the next couple of weeks and
// the next regatta, so there's a reason to open CrewDash between race weekends.

export const WEEK_DAYS = 14;
const MAX_EVENTS = 3;

export interface WeekAhead {
  events: ClubEvent[];
  // How many more upcoming events aren't shown.
  more: number;
  nextRegatta: { id: string; title: string; date: string; days: number } | null;
}

const dayNumber = (date: string) => Date.parse(`${date}T12:00:00Z`) / 86_400_000;

/**
 * Club events in the next two weeks, and the next regatta after tomorrow. Today's and
 * tomorrow's regattas have the race-day card already.
 */
export function weekAhead(events: ClubEvent[], records: StoredRegatta[], today: string): WeekAhead {
  const upcoming = upcomingEvents(events, today);
  const soon = upcoming
    .filter((e) => dayNumber(e.date) - dayNumber(today) <= WEEK_DAYS)
    .slice(0, MAX_EVENTS);
  const next = records
    .map((r) => r.regatta)
    .filter((r) => dayNumber(r.date) - dayNumber(today) > 1)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  return {
    events: soon,
    more: upcoming.length - soon.length,
    nextRegatta: next
      ? {
          id: next.id,
          title: next.title,
          date: next.date,
          days: Math.round(dayNumber(next.date) - dayNumber(today)),
        }
      : null,
  };
}
