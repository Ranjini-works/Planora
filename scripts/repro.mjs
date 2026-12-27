// Diagnostic: creates a temporary confirmed test user, signs in, and requests pages with its session cookie.
// Also stores the service role key into .env.local (git-ignored) so server features work.
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("..", import.meta.url);
const token = readFileSync(new URL("keys.txt", root), "utf8").split(/\r?\n/)[0].trim();
const ref = "tjqqblzdrgumbvdkkmlm";
const url = `https://${ref}.supabase.co`;
const out = [];
const log = (...a) => out.push(a.join(" "));

const keys = await (await fetch(`https://api.supabase.com/v1/projects/${ref}/api-keys?reveal=true`, { headers: { Authorization: `Bearer ${token}` } })).json();
const service = keys.find((k) => k.name === "service_role")?.api_key ?? keys.find((k) => k.type === "secret")?.api_key;
const anon = keys.find((k) => k.type === "publishable")?.api_key ?? keys.find((k) => k.name === "anon")?.api_key;
log("keys found:", !!service, !!anon);

const envPath = new URL(".env.local", root);
let env = readFileSync(envPath, "utf8");
if (service && /SUPABASE_SERVICE_ROLE_KEY=\s*$/m.test(env)) {
  env = env.replace(/SUPABASE_SERVICE_ROLE_KEY=.*$/m, `SUPABASE_SERVICE_ROLE_KEY=${service}`);
  writeFileSync(envPath, env);
  log("service key saved to .env.local");
}

let email, password, created;
const savedPath = new URL("scripts/.test-user.json", root);
if (process.env.REUSE) {
  ({ email, password } = JSON.parse(readFileSync(savedPath, "utf8")));
  created = { id: JSON.parse(readFileSync(savedPath, "utf8")).id };
} else {
  email = `bloom.test+${Date.now()}@example.com`;
  password = "Test-" + Math.random().toString(36).slice(2) + "A1!";
  created = await (await fetch(`${url}/auth/v1/admin/users`, {
    method: "POST",
    headers: { apikey: service, Authorization: `Bearer ${service}`, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, email_confirm: true }),
  })).json();
}
if (process.env.ONBOARD) {
  await fetch(`${url}/rest/v1/profiles?id=eq.${created.id}`, {
    method: "PATCH",
    headers: { apikey: service, Authorization: `Bearer ${service}`, "Content-Type": "application/json" },
    body: JSON.stringify({ onboarded_at: new Date().toISOString(), display_name: "Test" }),
  });
}
log("created test user:", created.id ?? JSON.stringify(created));

const session = await (await fetch(`${url}/auth/v1/token?grant_type=password`, {
  method: "POST",
  headers: { apikey: anon, "Content-Type": "application/json" },
  body: JSON.stringify({ email, password }),
})).json();
log("signed in:", !!session.access_token);

const cookieVal = "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url");
const chunks = [];
for (let i = 0; i < cookieVal.length; i += 3180) chunks.push(cookieVal.slice(i, i + 3180));
const name = `sb-${ref}-auth-token`;
const cookie = chunks.length === 1 ? `${name}=${chunks[0]}` : chunks.map((c, i) => `${name}.${i}=${c}`).join("; ");

for (const p of process.argv.slice(2).length ? process.argv.slice(2) : ["/today", "/onboarding"]) {
  const res = await fetch(`http://localhost:3000${p}`, { headers: { cookie }, redirect: "manual" });
  const body = await res.text();
  log(p, res.status, res.headers.get("location") ?? "", body.includes("server error") || res.status >= 500 ? "ERROR PAGE" : "");
}

if (process.env.API) {
  const h = { apikey: anon, Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json", Prefer: "return=representation" };
  const ins = await fetch(`${url}/rest/v1/tasks`, { method: "POST", headers: h, body: JSON.stringify({ title: "API check task" }) });
  log("insert task:", ins.status, (await ins.text()).slice(0, 120));
  const sel = await fetch(`${url}/rest/v1/tasks?select=id,title,user_id`, { headers: h });
  log("select tasks:", sel.status, (await sel.text()).slice(0, 160));
  const cats = await fetch(`${url}/rest/v1/calendar_categories?select=name`, { headers: h });
  log("seeded categories:", cats.status, (await cats.text()).slice(0, 160));
  const rpc = await fetch(`${url}/rest/v1/rpc/generate_due_notifications`, { method: "POST", headers: h, body: "{}" });
  log("reminder rpc:", rpc.status, await rpc.text());
  await fetch(`${url}/rest/v1/tasks?title=eq.API%20check%20task`, { method: "DELETE", headers: h });
}
writeFileSync(new URL("scripts/.test-user.json", root), JSON.stringify({ id: created.id, email, password }));
writeFileSync(process.env.TEMP + "/repro.txt", out.join("\n"));
