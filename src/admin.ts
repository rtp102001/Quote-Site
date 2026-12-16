import { CATEGORIES } from "./categories";
import { esc } from "./html";
import { icon, layout, messagePage } from "./pages";
import { validateSignup } from "./validation";
import type { Sql } from "./sql";
import type { VerifiedIdentity } from "../cursor/identity";

export interface AdminContractor {
  id: string;
  business_name: string;
  contact_name: string;
  email: string;
  phone: string;
  zip: string;
  service_radius_miles: number;
  categories: string;
}

export async function listContractors(db: Sql): Promise<AdminContractor[]> {
  const { results } = await db.prepare(
    `SELECT c.id, c.business_name, c.contact_name, c.email, c.phone, c.zip, c.service_radius_miles,
            COALESCE(string_agg(cc.category, ',' ORDER BY cc.category), '') AS categories
     FROM contractors c
     LEFT JOIN contractor_categories cc ON cc.contractor_id = c.id
     GROUP BY c.id
     ORDER BY c.business_name`,
  ).all<AdminContractor>();
  return results;
}

export function adminPage(identity: VerifiedIdentity, rows: AdminContractor[], errors: string[] = [], notice = ""): Response {
  const who = identity.name || identity.email || "signed-in owner";
  const catBoxes = CATEGORIES.map((c) =>
    `<label class="check"><input type="checkbox" name="categories" value="${c.id}"> ${esc(c.label)}</label>`).join("");
  const table = rows.map((r) => `<tr>
<td>${esc(r.business_name)}</td>
<td>${esc(r.categories.split(",").filter(Boolean).join(", "))}</td>
<td>${esc(r.zip)}</td>
<td>${esc(String(r.service_radius_miles))} mi</td>
<td>${esc(r.email)}</td>
<td>${esc(r.phone)}</td>
<td><form method="post" action="/admin/contractors/delete"><input type="hidden" name="id" value="${esc(r.id)}"><button class="btn" type="submit">Remove</button></form></td>
</tr>`).join("");
  return layout("Owner", `<section class="hero"><div class="wrap">
<h1>Contractors</h1>
<p class="lead">Signed in as ${esc(who)}. Homeowners and contractors do not need an account. This page is only for the owner, through Grok Build sign-in.</p>
<p class="disclaim">Ratings are not shown. None of these listings has a public source link, so every rating is stored as zero.</p>
${notice ? `<p class="alert" style="background:#e7f0ea;border:1px solid #cfe0d4">${esc(notice)}</p>` : ""}
${errors.length ? `<div class="alert err" role="alert"><div><ul>${errors.map((e) => `<li>${esc(e)}</li>`).join("")}</ul></div></div>` : ""}
<p class="fine"><a href="/dev/outbox">Email log</a> — preview only. Nothing is sent.</p>
</div></section>
<section><div class="wrap panel">
<h2>Listed pros (${rows.length})</h2>
<div style="overflow-x:auto"><table>
<thead><tr><th>Business</th><th>Services</th><th>ZIP</th><th>Radius</th><th>Email</th><th>Phone</th><th></th></tr></thead>
<tbody>${table}</tbody>
</table></div>
<h2>Add a contractor</h2>
<form method="post" action="/admin/contractors">
<div class="grid2">
<div class="field"><label for="contact_name">Contact name</label><input id="contact_name" name="contact_name" required></div>
<div class="field"><label for="business_name">Business name</label><input id="business_name" name="business_name" required></div>
<div class="field"><label for="email">Email</label><input id="email" name="email" type="email" required></div>
<div class="field"><label for="phone">Phone</label><input id="phone" name="phone" required></div>
<div class="field"><label for="zip">ZIP</label><input id="zip" name="zip" inputmode="numeric" required></div>
<div class="field"><label for="service_radius_miles">Service radius (miles)</label><input id="service_radius_miles" name="service_radius_miles" type="number" min="1" max="200" value="30" required></div>
</div>
<fieldset class="checks"><legend>Services</legend>${catBoxes}</fieldset>
<button class="btn" type="submit">${icon("check", 18)} Add contractor</button>
</form>
</div></section>`, { path: "/admin", fullTitle: "Owner · QuoteLocal", description: "Owner tools for QuoteLocal contractors." });
}

export async function addContractor(db: Sql, form: FormData): Promise<{ ok: true } | { ok: false; errors: string[] }> {
  const raw: Record<string, string | string[]> = {};
  for (const key of ["contact_name", "business_name", "email", "phone", "zip", "service_radius_miles"]) {
    raw[key] = String(form.get(key) ?? "");
  }
  raw.categories = form.getAll("categories").map(String);
  const parsed = validateSignup(raw);
  if (!parsed.ok) return parsed;
  const c = parsed.value;
  const exists = await db.prepare("SELECT id FROM contractors WHERE email = ?").bind(c.email).first();
  if (exists) return { ok: false, errors: ["That email is already registered."] };
  const id = `c_${crypto.randomUUID()}`;
  await db.batch([
    db.prepare(`INSERT INTO contractors (id, contact_name, business_name, email, phone, zip, service_radius_miles, rating, review_count, source, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, 'signup', ?)`).bind(id, c.contact_name, c.business_name, c.email, c.phone, c.zip, c.service_radius_miles, new Date().toISOString()),
    ...c.categories.map((cat) => db.prepare("INSERT INTO contractor_categories (contractor_id, category) VALUES (?, ?)").bind(id, cat)),
  ]);
  return { ok: true };
}

export function adminDenied(): Response {
  return messagePage(
    "Sign in required",
    "This owner page uses Grok Build sign-in. Open it while you are signed in. Homeowners and contractors do not need an account.",
    401,
    "err",
  );
}
