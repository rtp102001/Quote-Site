import { CATEGORIES } from "./categories";
import { SITE_URL, PRIVACY_EMAIL } from "./site";
import serviceZips from "../data/service-zips.json";

export const DISCLAIMER = "QuoteLocal doesn't check contractor licenses or insurance. Before hiring, ask each pro for a written estimate, proof of NC license and insurance, and references.";

export const HOME_FAQ: [string, string][] = [
  ["Is QuoteLocal free?", "Yes. QuoteLocal is free for homeowners. You describe your job once and local contractors contact you directly."],
  ["How many contractors get my request?", "Up to 10. Your request goes to up to 10 contractors who serve your ZIP, matched mostly by distance for now."],
  ["Which areas do you serve?", "Johnston County, NC only, including Smithfield, Clayton, Selma, Benson, Four Oaks, Kenly, Princeton, Pine Level, Archer Lodge and Wilson's Mills. You need a Johnston County ZIP to submit a request."],
  ["Do you check licenses or insurance?", "No. QuoteLocal doesn't check contractor licenses or insurance, so ask each pro for a written estimate, proof of NC license and insurance, and references before hiring."],
  ["Who sees my information?", "Only the up to 10 matched contractors. They receive your name, phone, email, ZIP, description and photo links. We don't sell your data."],
  ["How do I get removed or delete my request?", `Your request is deleted automatically 2 days after you submit it. To ask for earlier deletion, email ${PRIVACY_EMAIL}.`],
  ["How do contractors join?", "Contractors sign up for free on our contractor sign-up page with their business details, ZIP, service radius and services."],
];

export const faqLd = (faq: [string, string][]) => ({
  "@context": "https://schema.org", "@type": "FAQPage",
  mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
});
export const ORG_LD = { "@context": "https://schema.org", "@type": "Organization", name: "QuoteLocal", url: `${SITE_URL}/`, description: "Free quote requests from Johnston County, NC homeowners to local contractors.", areaServed: { "@type": "AdministrativeArea", name: "Johnston County, NC" } };
export const SITE_LD = { "@context": "https://schema.org", "@type": "WebSite", name: "QuoteLocal", url: `${SITE_URL}/` };

export interface CatPage { slug: string; id: string; h1: string; what: string[]; photos: string[]; ask: string[] }
export const CAT_PAGES: CatPage[] = [
  { slug: "landscaping", id: "landscaping", h1: "Landscaping quotes in Johnston County, NC",
    what: ["The type of work (lawn care, sod, mulch, trees, drainage)", "Rough size of the area", "How soon you need it done", "Any access issues, such as gates or slopes"],
    photos: ["The whole area from a distance", "Close-ups of problem spots like bare patches or standing water", "Trees or stumps to remove, with something nearby for scale"],
    ask: ["Is this a one-time job or an ongoing service?", "What's included, and is cleanup and haul-away part of the price?", "Are you insured, and can you show proof?"] },
  { slug: "hvac", id: "hvac", h1: "HVAC quotes in Johnston County, NC",
    what: ["What's happening (no cooling, no heat, noise, high bills)", "System type and age if you know it", "Whether it's a repair or a replacement", "How urgent it is"],
    photos: ["The outdoor unit and its data plate", "The indoor unit or furnace and its label", "The thermostat", "Any visible leaks or damage"],
    ask: ["Is the estimate for repair, replacement, or both?", "What warranty comes with parts and labor?", "Can you show your NC HVAC license and insurance?"] },
  { slug: "roofing", id: "roofing", h1: "Roofing quotes in Johnston County, NC",
    what: ["Whether it's a leak, storm damage or a full replacement", "Roof material if you know it", "Where water shows up inside, if anywhere", "Whether an insurance claim is involved"],
    photos: ["The roof from the ground on each side", "Close-ups of missing or damaged shingles", "Interior ceiling stains"],
    ask: ["Will you inspect the roof in person before quoting?", "What's the warranty on materials and workmanship?", "Can you show proof of license and insurance?"] },
  { slug: "septic-plumbing", id: "septic_plumbing", h1: "Septic & plumbing quotes in Johnston County, NC",
    what: ["The problem (alarm, backup, slow drains, leak, water heater)", "When it started", "When the septic tank was last pumped, if you know", "Whether you're on septic or sewer"],
    photos: ["The problem area, such as a soggy yard or a leak", "The septic alarm or tank lid, if visible", "The water heater label"],
    ask: ["Is this a repair or does the system need more work?", "Do you handle any permits needed?", "Can you show your NC license and insurance?"] },
  { slug: "electrical", id: "electrical", h1: "Electrical quotes in Johnston County, NC",
    what: ["What you need (panel, outlets, lighting, generator)", "Whether something isn't working or it's new work", "The age of the home", "Any safety concerns like sparking or burning smells"],
    photos: ["The electrical panel with the door open", "The outlets, switches or fixtures involved", "Where a generator or new circuit would go"],
    ask: ["Will this need a permit and inspection?", "Is the estimate itemized?", "Can you show your NC electrical license and insurance?"] },
];
export const catLabel = (id: string) => CATEGORIES.find((c) => c.id === id)?.label ?? id;

type Z = { city: string; lat: number; lon: number; partial: boolean };
const ZIPS = serviceZips as Record<string, Z>;
export interface TownPage { slug: string; name: string; zips: string[]; nearby: string[] }
const TOWNS: [string, string, RegExp][] = [
  ["smithfield", "Smithfield", /^Smithfield/], ["clayton", "Clayton", /^Clayton/], ["selma", "Selma", /^Selma/], ["benson", "Benson", /^Benson/],
  ["four-oaks", "Four Oaks", /^Four Oaks/], ["kenly", "Kenly", /^Kenly/], ["princeton", "Princeton", /^Princeton/], ["pine-level", "Pine Level", /^Pine Level/],
  ["archer-lodge", "Archer Lodge", /Archer Lodge/], ["wilsons-mills", "Wilson's Mills", /^Wilson's Mills/],
];
const dist = (a: Z, b: Z) => { const R = 3958.8, r = Math.PI / 180, dl = (b.lat - a.lat) * r, dn = (b.lon - a.lon) * r;
  const h = Math.sin(dl / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
export const TOWN_PAGES: TownPage[] = TOWNS.map(([slug, name, re]) => {
  const zips = Object.keys(ZIPS).filter((z) => re.test(ZIPS[z].city));
  const home = ZIPS[zips[0]];
  const others = TOWNS.filter(([s]) => s !== slug).map(([, n, r2]) => {
    const z = Object.keys(ZIPS).find((k) => r2.test(ZIPS[k].city))!; return { n, d: dist(home, ZIPS[z]) };
  }).filter((o) => o.d > 0.5).sort((a, b) => a.d - b.d).slice(0, 3).map((o) => `${o.n} (about ${Math.round(o.d)} mi)`);
  return { slug, name, zips, nearby: others };
}).filter((t) => t.zips.length > 0);

export const PUBLIC_PATHS = ["/", "/contractors/signup", "/privacy", ...CAT_PAGES.map((c) => `/${c.slug}`), ...TOWN_PAGES.map((t) => `/${t.slug}`)];
