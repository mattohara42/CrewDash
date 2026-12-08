import type { APIRoute } from "astro";
import { backTo, withError } from "../../../lib/admin-redirect.js";
import { deleteEvent, saveEvent } from "../../../lib/club-events.js";
import { club } from "../../../lib/config.js";
import { blobsStore } from "../../../lib/store.js";
import { localDate } from "../../../lib/today.js";

const BACK = "/coach/events";

// Adds, edits or removes a club event. Coaches and admins only (see middleware).
export const POST: APIRoute = async ({ request, redirect }) => {
  const form = await request.formData();
  const field = (name: string) => String(form.get(name) ?? "").trim();
  const back = backTo(form.get("back"), BACK);
  const store = blobsStore();
  const list = await store.getClubEvents();

  if (field("action") === "delete") {
    await store.putClubEvents(deleteEvent(list, field("id")));
    return redirect(back, 303);
  }

  const saved = saveEvent(
    list,
    {
      id: field("id") || undefined,
      title: field("title"),
      date: field("date"),
      time: field("time"),
      place: field("place"),
      details: field("details"),
      url: field("url"),
      topic: field("topic"),
      reminder: field("reminder"),
    },
    localDate(new Date(), club.timezone),
  );
  if ("error" in saved) return redirect(withError(back, `Nothing was saved. ${saved.error}`), 303);
  await store.putClubEvents(saved.list);
  return redirect(back, 303);
};
