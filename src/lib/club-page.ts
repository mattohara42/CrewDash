import { safeUrl } from "./venues.js";

// The club page: links families use all year (volunteer sign-ups, the merch store,
// donations, forms) and fundraising campaigns. Written by the admin and stored in Netlify
// Blobs. CrewDash only links out: sign-ups, orders and payments stay with the club's own
// tools, which know who people are. See "Volunteers and fundraising" in docs/ROADMAP.md.

export interface ClubLink {
  label: string;
  url: string;
}

export interface Campaign {
  id: string;
  title: string;
  // One or two lines: what it's for, how to take part.
  text: string;
  // The club's main campaign or order page. Never a rower's own fundraising page.
  url: string;
  // Last day it shows, "2026-12-20". Empty for no end date.
  endsOn: string;
  // Free text the admin updates by hand, such as "$2,100 of $5,000".
  progress: string;
}

export interface ClubPage {
  volunteerUrl: string;
  merchUrl: string;
  donateUrl: string;
  // Anything else: the handbook, forms, SafeSport, contacts by role.
  links: ClubLink[];
  campaigns: Campaign[];
}

export const EMPTY_CLUB_PAGE: ClubPage = {
  volunteerUrl: "",
  merchUrl: "",
  donateUrl: "",
  links: [],
  campaigns: [],
};

export const MAX_LINKS = 30;
export const MAX_CAMPAIGNS = 10;
export const MAX_TITLE = 80;
export const MAX_CAMPAIGN_TEXT = 400;

const str = (v: unknown) => (typeof v === "string" ? v : "");
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function parseLink(value: unknown): ClubLink | null {
  const v = value as Partial<ClubLink> | null;
  const url = safeUrl(str(v?.url));
  const label = str(v?.label).trim();
  return url && label ? { label, url } : null;
}

function parseCampaign(value: unknown): Campaign | null {
  const v = value as Partial<Campaign> | null;
  if (!v || typeof v.id !== "string" || !str(v.title).trim()) return null;
  return {
    id: v.id,
    title: str(v.title),
    text: str(v.text),
    url: safeUrl(str(v.url)),
    endsOn: DATE.test(str(v.endsOn)) ? str(v.endsOn) : "",
    progress: str(v.progress),
  };
}

export function parseClubPage(value: unknown): ClubPage {
  const v = (value ?? {}) as Partial<ClubPage>;
  return {
    volunteerUrl: safeUrl(str(v.volunteerUrl)),
    merchUrl: safeUrl(str(v.merchUrl)),
    donateUrl: safeUrl(str(v.donateUrl)),
    links: Array.isArray(v.links)
      ? v.links.map(parseLink).filter((l): l is ClubLink => l !== null)
      : [],
    campaigns: Array.isArray(v.campaigns)
      ? v.campaigns.map(parseCampaign).filter((c): c is Campaign => c !== null)
      : [],
  };
}

/**
 * Reads "Label: https://..." lines into links. Returns the first line it can't read as an
 * error, so nothing is saved by half.
 */
export function parseLinkLines(text: string): { links: ClubLink[] } | { error: string } {
  const links: ClubLink[] = [];
  for (const line of text.split("\n").map((l) => l.trim())) {
    if (!line) continue;
    const at = line.indexOf(": ");
    const label = at > 0 ? line.slice(0, at).trim() : "";
    const url = at > 0 ? safeUrl(line.slice(at + 2)) : "";
    if (!label || !url) return { error: line };
    links.push({ label, url });
  }
  return { links: links.slice(0, MAX_LINKS) };
}

export function formatLinkLines(links: ClubLink[]): string {
  return links.map((l) => `${l.label}: ${l.url}`).join("\n");
}

/** Campaigns still running on this date, soonest ending first, open-ended ones last. */
export function activeCampaigns(campaigns: Campaign[], today: string): Campaign[] {
  return campaigns
    .filter((c) => !c.endsOn || c.endsOn >= today)
    .sort((a, b) => (a.endsOn || "9999").localeCompare(b.endsOn || "9999"));
}

/** Adds a campaign, or replaces the one with the same id. */
export function saveCampaign(
  page: ClubPage,
  input: Omit<Campaign, "id"> & { id?: string },
  now: Date = new Date(),
): ClubPage {
  const campaign: Campaign = {
    id: input.id || `${now.getTime().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    title: input.title.trim().slice(0, MAX_TITLE),
    text: input.text.trim().slice(0, MAX_CAMPAIGN_TEXT),
    url: safeUrl(input.url),
    endsOn: DATE.test(input.endsOn) ? input.endsOn : "",
    progress: input.progress.trim().slice(0, MAX_TITLE),
  };
  const exists = page.campaigns.some((c) => c.id === campaign.id);
  const campaigns = exists
    ? page.campaigns.map((c) => (c.id === campaign.id ? campaign : c))
    : [...page.campaigns, campaign].slice(-MAX_CAMPAIGNS);
  return { ...page, campaigns };
}

export function deleteCampaign(page: ClubPage, id: string): ClubPage {
  return { ...page, campaigns: page.campaigns.filter((c) => c.id !== id) };
}
