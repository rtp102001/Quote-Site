import { describe, expect, it } from "vitest";
import { seoRoute } from "../src/seo";
import { homePage } from "../src/pages";
import { PUBLIC_PATHS, TOWN_PAGES } from "../src/content";

const ld = (html: string) => [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1]));

describe("seo", () => {
  it("sitemap lists every public page", async () => {
    const xml = await seoRoute("/sitemap.xml")!.text();
    for (const p of PUBLIC_PATHS) expect(xml).toContain(`${p}</loc>`);
  });
  it("robots disallows private paths", async () => {
    const t = await seoRoute("/robots.txt")!.text();
    for (const d of ["/api/", "/verify", "/photos/", "/dev/"]) expect(t).toContain(`Disallow: ${d}`);
  });
  it("home has Organization, WebSite, FAQPage and no ratings", async () => {
    const h = await homePage("k").text();
    const types = ld(h).map((j) => j["@type"]);
    expect(types).toEqual(expect.arrayContaining(["Organization", "WebSite", "FAQPage"]));
    expect(h).not.toMatch(/aggregateRating|"review"|top-rated|best-reviewed/);
  });
  it("every page has a unique title and description", async () => {
    const seen = new Set<string>();
    for (const p of PUBLIC_PATHS.filter((x) => x !== "/" && x !== "/contractors/signup")) {
      const h = await seoRoute(p)!.text();
      const t = h.match(/<title>(.*?)<\/title>/)![1], d = h.match(/name="description" content="(.*?)"/)![1];
      expect(seen.has(t) || seen.has(d)).toBe(false); seen.add(t); seen.add(d);
      ld(h); expect(h).not.toMatch(/aggregateRating/);
    }
  });
  it("town pages carry real ZIPs and nearby towns", () => {
    expect(TOWN_PAGES.length).toBe(10);
    for (const t of TOWN_PAGES) { expect(t.zips.length).toBeGreaterThan(0); expect(t.nearby.length).toBe(3); }
  });
});
