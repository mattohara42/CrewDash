import type { APIRoute } from "astro";
import { loadContext } from "../../lib/context.js";
import { seriesName } from "../../lib/history.js";
import { clubEventCalendar, regattaCalendar } from "../../lib/ics.js";
import { venueForSeries } from "../../lib/venues.js";
import { club } from "../../lib/config.js";
import { blobsStore } from "../../lib/store.js";

const download = (body: string, name: string) =>
  new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}.ics"`,
      "Cache-Control": "no-store",
    },
  });

// The club's events at one regatta, or one club event (?event=), as a calendar file.
// Members only (see middleware).
export const GET: APIRoute = async ({ url }) => {
  const eventId = url.searchParams.get("event");
  if (eventId) {
    const event = (await blobsStore().getClubEvents()).find((e) => e.id === eventId);
    if (!event) return new Response("Event not found", { status: 404 });
    return download(clubEventCalendar(event, club.timezone), "club-event");
  }
  const { store, records, club: withAliases } = await loadContext();
  const record = records.find((r) => r.regatta.id === url.searchParams.get("id"));
  if (!record) return new Response("Regatta not found", { status: 404 });
  const venue = venueForSeries(await store.getVenues(), seriesName(record));
  return download(regattaCalendar(record, withAliases, venue), record.regatta.id);
};
