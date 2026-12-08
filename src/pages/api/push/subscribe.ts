import type { APIRoute } from "astro";
import { json, readJson } from "../../../lib/json-route.js";
import {
  blobsPushStore,
  followsNothing,
  parseFollow,
  parseSubscription,
} from "../../../lib/push.js";

// Saves this browser's push subscription and what it follows. Members only (see middleware).
export const POST: APIRoute = async ({ request }) => {
  const body = (await readJson(request)) as { subscription?: unknown; follow?: unknown } | null;
  const subscription = parseSubscription(body?.subscription);
  if (!subscription) return json({ error: "That isn't a usable push subscription." }, 400);
  const follow = parseFollow(body?.follow);
  if (followsNothing(follow)) {
    return json({ error: "Choose results, an event or a kind of club news." }, 400);
  }
  const store = blobsPushStore();
  const existing = await store.get(subscription.endpoint);
  await store.put({
    subscription,
    follow,
    createdAt: existing?.createdAt ?? new Date().toISOString(),
  });
  return json({ follow });
};
