import { describe, expect, it } from "vitest";
import {
  activeCampaigns,
  deleteCampaign,
  EMPTY_CLUB_PAGE,
  formatLinkLines,
  parseClubPage,
  parseLinkLines,
  saveCampaign,
} from "../src/lib/club-page.js";

const now = new Date("2026-12-01T15:00:00Z");
const campaign = (title: string, endsOn: string) => ({
  title,
  text: "",
  url: "https://example.org/give",
  endsOn,
  progress: "",
});

describe("club page", () => {
  it("keeps only https links when reading stored data", () => {
    const page = parseClubPage({
      volunteerUrl: "javascript:alert(1)",
      merchUrl: "https://example.org/merch",
      links: [
        { label: "Handbook", url: "https://example.org/handbook" },
        { label: "Bad", url: "http://example.org" },
        { label: "", url: "https://example.org/x" },
      ],
      campaigns: [{ id: "a", title: "Sale", url: "ftp://x", endsOn: "soon" }, { title: "No id" }],
    });
    expect(page.volunteerUrl).toBe("");
    expect(page.merchUrl).toBe("https://example.org/merch");
    expect(page.links).toEqual([{ label: "Handbook", url: "https://example.org/handbook" }]);
    expect(page.campaigns).toEqual([
      { id: "a", title: "Sale", text: "", url: "", endsOn: "", progress: "" },
    ]);
    expect(parseClubPage(null)).toEqual(EMPTY_CLUB_PAGE);
  });

  it("reads and writes link lines, refusing a line it can't read", () => {
    const text = "Handbook: https://example.org/handbook\n\n  Forms: https://example.org/forms ";
    const parsed = parseLinkLines(text);
    expect(parsed).toEqual({
      links: [
        { label: "Handbook", url: "https://example.org/handbook" },
        { label: "Forms", url: "https://example.org/forms" },
      ],
    });
    if ("links" in parsed) {
      expect(formatLinkLines(parsed.links)).toBe(
        "Handbook: https://example.org/handbook\nForms: https://example.org/forms",
      );
    }
    expect(parseLinkLines("Handbook https://example.org")).toEqual({
      error: "Handbook https://example.org",
    });
    expect(parseLinkLines("Chat: http://example.org")).toEqual({
      error: "Chat: http://example.org",
    });
  });

  it("adds, edits and deletes campaigns", () => {
    const added = saveCampaign(EMPTY_CLUB_PAGE, campaign(" Pie sale ", "2026-12-20"), now);
    const [first] = added.campaigns;
    expect(first?.title).toBe("Pie sale");
    const edited = saveCampaign(added, { ...campaign("Pie sale", "2026-12-21"), id: first!.id });
    expect(edited.campaigns).toHaveLength(1);
    expect(edited.campaigns[0]?.endsOn).toBe("2026-12-21");
    expect(deleteCampaign(edited, first!.id).campaigns).toEqual([]);
    expect(saveCampaign(EMPTY_CLUB_PAGE, campaign("x", "next week")).campaigns[0]?.endsOn).toBe("");
  });

  it("shows campaigns until their last day, soonest ending first", () => {
    const page = [
      campaign("Open", ""),
      campaign("Later", "2026-12-31"),
      campaign("Ended", "2026-11-30"),
      campaign("Today", "2026-12-01"),
    ].reduce((p, c) => saveCampaign(p, c, now), EMPTY_CLUB_PAGE);
    expect(activeCampaigns(page.campaigns, "2026-12-01").map((c) => c.title)).toEqual([
      "Today",
      "Later",
      "Open",
    ]);
  });
});
