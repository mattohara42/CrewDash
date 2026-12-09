import { describe, expect, it } from "vitest";
import { countEndpoint, countName, parseAnalytics } from "../src/lib/analytics.js";
import { parseClubConfig } from "../src/club.js";

describe("visit counts", () => {
  it("are off when nothing is saved, as for clubs set up before they existed", () => {
    expect(parseClubConfig({ name: "Lakeview", aliases: ["Lakeview"] }).analytics).toEqual({
      enabled: false,
      goatcounter: "",
    });
    expect(countEndpoint(parseAnalytics(undefined))).toBeNull();
  });

  it("send to the club's own GoatCounter site only when turned on", () => {
    expect(countEndpoint(parseAnalytics({ enabled: true, goatcounter: " Lakeview-RC " }))).toBe(
      "https://lakeview-rc.goatcounter.com/count",
    );
    expect(countEndpoint(parseAnalytics({ enabled: false, goatcounter: "lakeview" }))).toBeNull();
  });

  it("refuse a site code that isn't a plain subdomain", () => {
    for (const code of ["evil.com/x?", "-lakeview", "lake view", "lakeview.goatcounter.com"]) {
      expect(() => parseAnalytics({ enabled: true, goatcounter: code })).toThrow(/first part/);
    }
    expect(() => parseAnalytics({ enabled: true, goatcounter: "" })).toThrow(/Add the GoatCounter/);
  });

  it("name tap events with plain words that can't look like a page path", () => {
    expect(countName("club", "Parent handbook (PDF)")).toBe("club-parent-handbook-pdf");
    expect(countName("campaign", "  /Holiday pie sale! ")).toBe("campaign-holiday-pie-sale");
    expect(countName("campaign", "x".repeat(100))).toHaveLength(60);
  });
});
