// Anonymous visit counts through GoatCounter (https://www.goatcounter.com), a hosted,
// cookieless counter. The admin turns it on in club settings with the club's own GoatCounter
// site code, so nothing club-specific is in the code. Counting runs in the browser and goes
// straight to GoatCounter, so it adds no Netlify function runs.
//
// Most rowers are minors, so CrewDash sends only the bare page path (never the query string,
// which holds rower ids and invite keys), no page title (a rower's page is titled with their
// name) and no referrer. Tap events use fixed names built by countName() below.

export interface Analytics {
  // Off by default. Turning it off keeps the site code for later.
  enabled: boolean;
  // The GoatCounter site code: "yourclub" for yourclub.goatcounter.com.
  goatcounter: string;
}

export const NO_ANALYTICS: Analytics = { enabled: false, goatcounter: "" };

// GoatCounter site codes are subdomains: lowercase letters, digits and dashes.
const SITE_CODE = /^[a-z0-9](?:[a-z0-9-]{0,48}[a-z0-9])?$/;

/** Reads saved settings. Throws on a bad site code, or on counting turned on without one. */
export function parseAnalytics(value: unknown): Analytics {
  if (value === undefined || value === null) return NO_ANALYTICS;
  const v = value as Partial<Analytics>;
  const code = typeof v.goatcounter === "string" ? v.goatcounter.trim().toLowerCase() : "";
  if (code && !SITE_CODE.test(code)) {
    throw new Error(
      'The GoatCounter site code is the first part of its address, like "yourclub" for yourclub.goatcounter.com.',
    );
  }
  const enabled = v.enabled === true;
  if (enabled && !code) throw new Error("Add the GoatCounter site code to turn on visit counts.");
  return { enabled, goatcounter: code };
}

/** Where the browser sends counts, or null when counting is off. */
export function countEndpoint(analytics: Analytics): string | null {
  return analytics.enabled && analytics.goatcounter
    ? `https://${analytics.goatcounter}.goatcounter.com/count`
    : null;
}

/**
 * A tap event's name for data-count, like countName("club", "Parent handbook") ->
 * "club-parent-handbook". Only pass fixed words and labels the admin wrote for the whole
 * club, never a rower's name or id.
 */
export function countName(...parts: string[]): string {
  return parts
    .join("-")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
}
