import { layout } from "./pages";
import { esc } from "./html";
import { SITE_URL, PRIVACY_EMAIL, LAST_UPDATED } from "./site";
import { CAT_PAGES, TOWN_PAGES, PUBLIC_PATHS, DISCLAIMER, catLabel, ORG_LD, type CatPage, type TownPage } from "./content";
import { CATEGORIES } from "./categories";

const svcLd = (c: CatPage) => ({ "@context": "https://schema.org", "@type": "Service", name: `${catLabel(c.id)} quote requests`, serviceType: catLabel(c.id),
  url: `${SITE_URL}/${c.slug}`, areaServed: { "@type": "AdministrativeArea", name: "Johnston County, NC" }, provider: { "@type": "Organization", name: "QuoteLocal", url: `${SITE_URL}/` } });
const li = (xs: string[]) => `<ul>${xs.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
const cta = `<p><a class="btn" href="/#request">Start my free request</a></p>`;
const wrap = (inner: string) => `<section><div class="wrap prose" style="max-width:760px">${inner}</div></section>`;

export function categoryPage(c: CatPage): Response {
  const label = catLabel(c.id);
  return layout(label, wrap(`<h1>${esc(c.h1)}</h1>
<p class="lead">Describe your ${esc(label.toLowerCase())} job once, add 1 to 5 photos, and up to 10 local contractors who serve your ZIP contact you directly. Free for homeowners.</p>${cta}
<h2>What to include in your request</h2>${li(c.what)}
<h2>Photos that help</h2>${li(c.photos)}
<h2>Questions to ask a contractor</h2>${li(c.ask)}
<p class="disclaim">${esc(DISCLAIMER)}</p>${cta}`), {
    path: `/${c.slug}`, fullTitle: `${c.h1} | QuoteLocal`,
    description: `Free ${label.toLowerCase()} quote requests in Johnston County, NC. Describe the job once and up to 10 local contractors contact you directly.`,
    jsonLd: [svcLd(c)] });
}

export function townPage(t: TownPage): Response {
  const h1 = `Home repair quotes in ${t.name}, NC`;
  const cats = CATEGORIES.map((c) => `<a href="/${CAT_PAGES.find((p) => p.id === c.id)!.slug}">${esc(c.label)}</a>`).join(" · ");
  return layout(t.name, wrap(`<h1>${esc(h1)}</h1>
<p class="lead">QuoteLocal serves ${esc(t.name)} ${t.zips.length > 1 ? "ZIP codes" : "ZIP code"} ${esc(t.zips.join(", "))}. Describe your job once and up to 10 contractors who serve your ZIP contact you directly.</p>
<h2>Services in ${esc(t.name)}</h2><p>${cats}</p>
<h2>Nearby towns we also serve</h2>${li(t.nearby)}
<h2>How it works</h2><ol><li>Pick a service, describe the job and add 1 to 5 photos.</li><li>Confirm your email with one click.</li><li>Up to 10 local contractors near you get your request and contact you directly.</li></ol>
<p class="disclaim">${esc(DISCLAIMER)}</p>${cta}`), {
    path: `/${t.slug}`, fullTitle: `${h1} | QuoteLocal`,
    description: `Free quote requests for ${t.name}, NC (ZIP ${t.zips.join(", ")}): landscaping, HVAC, roofing, septic & plumbing, and electrical.`,
    jsonLd: [{ ...ORG_LD }] });
}

export function privacyPage(): Response {
  return layout("Privacy & Terms", wrap(`<h1>Privacy &amp; Terms</h1>
<p><b>Draft for owner review. Not legal advice.</b> Last updated: ${LAST_UPDATED}.</p>
<h2>What we collect</h2><p>When you request quotes: your name, email, phone, ZIP, job description and photos. We also log your IP address for rate limiting and spam prevention.</p>
<h2>Who receives it</h2><p>Up to 10 matched contractors who serve your ZIP. They receive your name, phone, email, ZIP, description and links to your photos. No one else.</p>
<h2>Photos</h2><p>Photos are stored in Cloudflare R2. Contractors receive private photo links, which expire after 2 days.</p>
<h2>How long we keep it</h2><p>Your request, contact details and photos are deleted automatically 2 days after you submit it.</p>
<h2>We don't sell your data</h2><p>We don't sell or rent your information.</p>
<h2>Deletion requests</h2><p>To ask us to delete your information sooner, email ${esc(PRIVACY_EMAIL)}.</p>
<h2>Terms</h2><p>QuoteLocal only passes your request to local contractors. We don't perform, guarantee or supervise contractors' work, and we don't handle payments. ${esc(DISCLAIMER)}</p>`), {
    path: "/privacy", fullTitle: "Privacy & Terms | QuoteLocal",
    description: "How QuoteLocal handles your quote request: what we collect, who receives it, how long we keep it, and how to request deletion." });
}

export function sitemapXml(): Response {
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${PUBLIC_PATHS.map((p) => `<url><loc>${SITE_URL}${p}</loc><lastmod>${LAST_UPDATED}</lastmod></url>`).join("")}</urlset>\n`;
  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
}
export function robotsTxt(): Response {
  return new Response(`User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /verify\nDisallow: /photos/\nDisallow: /dev/\n\nSitemap: ${SITE_URL}/sitemap.xml\n`, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
export function llmsTxt(): Response {
  const t = `# QuoteLocal

> QuoteLocal is a free quote-request service for homeowners in Johnston County, NC. A homeowner describes a job once, adds 1 to 5 photos, confirms their email, and the request goes to up to 10 local contractors who serve their ZIP. Contractors contact the homeowner directly.

## Area
- Johnston County, NC ZIP codes only (Smithfield, Clayton, Selma, Benson, Four Oaks, Kenly, Princeton, Pine Level, Archer Lodge, Wilson's Mills and other Johnston County ZIPs)

## Categories
${CATEGORIES.map((c) => `- ${c.label}`).join("\n")}

## Facts
- Free for homeowners
- QuoteLocal doesn't check contractor licenses or insurance; homeowners should ask each pro for proof of NC license and insurance
- QuoteLocal doesn't do, guarantee or supervise work and handles no payments
- Requests and photos are deleted 2 days after submission

## Links
- Home and request form: ${SITE_URL}/
${CAT_PAGES.map((c) => `- ${catLabel(c.id)}: ${SITE_URL}/${c.slug}`).join("\n")}
- Contractor sign-up: ${SITE_URL}/contractors/signup
- Privacy & Terms: ${SITE_URL}/privacy
`;
  return new Response(t, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

export function seoRoute(path: string): Response | null {
  if (path === "/privacy") return privacyPage();
  if (path === "/sitemap.xml") return sitemapXml();
  if (path === "/robots.txt") return robotsTxt();
  if (path === "/llms.txt") return llmsTxt();
  const c = CAT_PAGES.find((x) => `/${x.slug}` === path); if (c) return categoryPage(c);
  const t = TOWN_PAGES.find((x) => `/${x.slug}` === path); if (t) return townPage(t);
  return null;
}
