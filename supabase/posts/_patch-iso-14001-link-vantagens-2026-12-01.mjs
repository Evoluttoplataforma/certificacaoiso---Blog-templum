#!/usr/bin/env node
/** Patch iso-14001: link Aprofunde → vantagens-iso-14001 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(AQUI, "..", "..");
{
  const envPath = path.join(ROOT, ".env");
  if (existsSync(envPath)) {
    for (const linha of readFileSync(envPath, "utf8").split(/\r?\n/)) {
      const t = linha.trim();
      if (!t || t.startsWith("#")) continue;
      const i = t.indexOf("=");
      if (i < 1) continue;
      const k = t.slice(0, i).trim();
      let v = t.slice(i + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
      if (k && process.env[k] === undefined) process.env[k] = v;
    }
  }
}

const SB = process.env.SUPABASE_URL || "https://yfpdrckyuxltvznqfqgh.supabase.co";
const KEY = process.env.SUPABASE_SERVICE_KEY || "";
if (!KEY) {
  console.error("Falta SUPABASE_SERVICE_KEY");
  process.exit(1);
}

const html = readFileSync(path.join(AQUI, "iso-14001.html"), "utf8");
const H = {
  apikey: KEY,
  Authorization: `Bearer ${KEY}`,
  "Content-Type": "application/json",
};
const rows = await fetch(`${SB}/rest/v1/blog_templum_posts?slug=eq.iso-14001&select=id`, {
  headers: H,
}).then((r) => r.json());
if (!rows?.[0]?.id) {
  console.error("iso-14001 nao encontrado");
  process.exit(1);
}
const agora = new Date().toISOString();
const res = await fetch(`${SB}/rest/v1/blog_templum_posts?id=eq.${rows[0].id}`, {
  method: "PATCH",
  headers: H,
  body: JSON.stringify({ content: html, revised_at: agora, updated_at: agora }),
});
const text = await res.text();
if (!res.ok) throw new Error(`${res.status} ${text}`);
console.log("atualizado iso-14001");
