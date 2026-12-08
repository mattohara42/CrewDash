import { describe, expect, it } from "vitest";
import type { ClubEvent } from "../src/lib/club-events.js";
import type { StoredRegatta } from "../src/lib/store.js";
import { weekAhead } from "../src/lib/week.js";

const today = "2026-12-08";
const event = (id: string, date: string): ClubEvent => ({
  id,
  title: id,
  date,
  time: "",
  place: "",
  details: "",
  url: "",
  topic: "events",
  reminder: "none",
});
const regatta = (id: string, date: string) =>
  ({ regatta: { id, title: `Regatta ${id}`, date, events: [] } }) as unknown as StoredRegatta;

describe("week ahead", () => {
  it("shows up to three events in the next two weeks and counts the rest", () => {
    const week = weekAhead(
      [
        event("a", "2026-12-09"),
        event("past", "2026-12-07"),
        event("b", "2026-12-10"),
        event("c", "2026-12-22"),
        event("far", "2026-12-23"),
        event("d", "2026-12-11"),
      ],
      [],
      today,
    );
    expect(week.events.map((e) => e.id)).toEqual(["a", "b", "d"]);
    expect(week.more).toBe(2);
    expect(week.nextRegatta).toBeNull();
  });

  it("names the next regatta after tomorrow, with days to go", () => {
    const week = weekAhead(
      [],
      [
        regatta("past", "2026-11-01"),
        regatta("tomorrow", "2026-12-09"),
        regatta("later", "2027-04-10"),
        regatta("next", "2026-12-20"),
      ],
      today,
    );
    expect(week.nextRegatta).toEqual({
      id: "next",
      title: "Regatta next",
      date: "2026-12-20",
      days: 12,
    });
  });
});
