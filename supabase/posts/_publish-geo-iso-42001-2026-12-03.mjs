#!/usr/bin/env node
/** GEO ISO 42001: hub + certificação anti-canibal / Answer First */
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
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))
        v = v.slice(1, -1);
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

const H = {
  apikey: KEY,
  Authorization: `Bearer ${KEY}`,
  "Content-Type": "application/json",
};
const AGORA = new Date().toISOString();

const KEYWORDS = {
  "iso-42001": [
    "ISO 42001",
    "o que é ISO 42001",
    "ISO/IEC 42001",
    "SGIA",
    "sistema de gestão de inteligência artificial",
    "ABNT NBR ISO/IEC 42001",
  ],
  "certificacao-iso-42001": [
    "certificação iso 42001",
    "como certificar iso 42001",
    "quanto custa iso 42001",
    "auditoria iso 42001",
    "certificação ISO 42001 etapas",
  ],
};

function words(html) {
  return html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
}

async function publishSlug(slug) {
  const html = readFileSync(path.join(AQUI, `${slug}.html`), "utf8");
  const meta = JSON.parse(readFileSync(path.join(AQUI, `${slug}.meta.json`), "utf8"));
  const n = words(html);
  const rows = await fetch(
    `${SB}/rest/v1/blog_templum_posts?slug=eq.${encodeURIComponent(slug)}&select=id`,
    { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } },
  ).then((r) => r.json());
  if (!rows?.[0]?.id) throw new Error(`${slug} nao existe`);
  const body = {
    content: html,
    title: meta.title,
    tldr: meta.tldr,
    excerpt: String(meta.excerpt || meta.tldr || "").slice(0, 280),
    faq: meta.faq,
    seo_title: meta.seo_title,
    seo_description: meta.seo_description,
    seo_keywords: KEYWORDS[slug],
    revised_at: AGORA,
    updated_at: AGORA,
    reading_time_min: Math.max(1, Math.round(n / 230)),
  };
  const res = await fetch(`${SB}/rest/v1/blog_templum_posts?id=eq.${rows[0].id}`, {
    method: "PATCH",
    headers: H,
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`PATCH ${slug}: ${res.status} ${text}`);
  console.log("ok", slug, "palavras", n);
}

for (const slug of Object.keys(KEYWORDS)) await publishSlug(slug);
