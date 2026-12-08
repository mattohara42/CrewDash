import type { APIRoute } from "astro";
import { backTo, withError } from "../../../lib/admin-redirect.js";
import { deleteCampaign, parseLinkLines, saveCampaign } from "../../../lib/club-page.js";
import { blobsStore } from "../../../lib/store.js";
import { safeUrl } from "../../../lib/venues.js";

const BACK = "/admin/club-page";

// The club page's links and fundraising campaigns. Admin only (see middleware).
export const POST: APIRoute = async ({ request, redirect }) => {
  const form = await request.formData();
  const field = (name: string) => String(form.get(name) ?? "").trim();
  const back = backTo(form.get("back"), BACK);
  const store = blobsStore();
  const page = await store.getClubPage();

  switch (field("action")) {
    case "links": {
      const named = ["volunteerUrl", "merchUrl", "donateUrl"] as const;
      if (named.some((name) => field(name) && !safeUrl(field(name)))) {
        return redirect(
          withError(back, "Nothing was saved. Links need to start with https://"),
          303,
        );
      }
      const parsed = parseLinkLines(field("links"));
      if ("error" in parsed) {
        return redirect(
          withError(
            back,
            `Nothing was saved. Couldn't read this line: "${parsed.error}". Use "Label: https://...".`,
          ),
          303,
        );
      }
      await store.putClubPage({
        ...page,
        volunteerUrl: safeUrl(field("volunteerUrl")),
        merchUrl: safeUrl(field("merchUrl")),
        donateUrl: safeUrl(field("donateUrl")),
        links: parsed.links,
      });
      break;
    }
    case "campaign": {
      if (!field("title")) return redirect(withError(back, "A campaign needs a title."), 303);
      if (field("url") && !safeUrl(field("url"))) {
        return redirect(withError(back, "The campaign link needs to start with https://"), 303);
      }
      await store.putClubPage(
        saveCampaign(page, {
          id: field("id") || undefined,
          title: field("title"),
          text: field("text"),
          url: field("url"),
          endsOn: field("endsOn"),
          progress: field("progress"),
        }),
      );
      break;
    }
    case "delete-campaign":
      await store.putClubPage(deleteCampaign(page, field("id")));
      break;
  }
  return redirect(back, 303);
};
