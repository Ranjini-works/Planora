// Deletes the diagnostic test users created by scripts/repro.mjs (emails bloom.test+...@example.com only).
import { readFileSync, writeFileSync } from "node:fs";
const env = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
const service = /SUPABASE_SERVICE_ROLE_KEY=(.*)/.exec(env)[1].trim();
const url = "https://tjqqblzdrgumbvdkkmlm.supabase.co";
const h = { apikey: service, Authorization: `Bearer ${service}` };
const { users } = await (await fetch(`${url}/auth/v1/admin/users?per_page=200`, { headers: h })).json();
const out = [];
for (const u of users) {
  if (!/^bloom\.test\+\d+@example\.com$/.test(u.email ?? "")) continue;
  const r = await fetch(`${url}/auth/v1/admin/users/${u.id}`, { method: "DELETE", headers: h });
  out.push(`deleted ${u.email}: ${r.status}`);
}
out.push(`remaining users: ${users.length - out.length}`);
writeFileSync(process.env.TEMP + "/cleanup.txt", out.join("\n"));
