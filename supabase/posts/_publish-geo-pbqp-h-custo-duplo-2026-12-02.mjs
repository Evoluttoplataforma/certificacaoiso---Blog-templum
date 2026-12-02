#!/usr/bin/env node
/** Diferencia custo certificação × custo implementação PBQP-H + hub */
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

const H = {
  apikey: KEY,
  Authorization: `Bearer ${KEY}`,
  "Content-Type": "application/json",
};
const AGORA = new Date().toISOString();
const CAT = "51a809b7-c11d-4e22-a1c0-1ed084acb7eb";
const CAT_NAME = "Construção Civil";

const items = [
  {
    slug: "quanto-realmente-custa-implementar-a-certificacao-pbqp-h-e-por-que-vale-a-pena",
    seo_keywords: [
      "quanto custa implementar pbqp-h",
      "custo implementação pbqp-h",
      "vale a pena pbqp-h",
      "quanto realmente custa implementar a certificação pbqp-h",
    ],
    tags: ["PBQP-H", "Construção Civil", "Custo", "Implementação"],
    full: true,
  },
  {
    slug: "pbqp-h-qual-o-custo-para-certificacao",
    seo_keywords: null,
    tags: null,
    full: false,
  },
  {
    slug: "pbqp-h",
    seo_keywords: null,
    tags: null,
    full: false,
  },
];

function words(html) {
  return html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
}

async function patch(item) {
  const html = readFileSync(path.join(AQUI, `${item.slug}.html`), "utf8");
  const meta = JSON.parse(readFileSync(path.join(AQUI, `${item.slug}.meta.json`), "utf8"));
  const rows = await fetch(
    `${SB}/rest/v1/blog_templum_posts?slug=eq.${encodeURIComponent(item.slug)}&select=id`,
    { headers: H },
  ).then((r) => r.json());
  if (!rows?.[0]?.id) throw new Error(`${item.slug} nao existe`);

  const body = {
    content: html,
    title: meta.title,
    tldr: meta.tldr,
    excerpt: meta.tldr.slice(0, 280),
    faq: meta.faq,
    seo_title: meta.seo_title,
    seo_description: meta.seo_description,
    revised_at: AGORA,
    updated_at: AGORA,
    reading_time_min: Math.max(1, Math.round(words(html) / 230)),
  };
  if (item.full) {
    body.category_id = CAT;
    body.category_name = CAT_NAME;
    body.tags = item.tags;
    body.seo_keywords = item.seo_keywords;
    body.canonical_url = `https://certificacaoiso.com.br/${item.slug}/`;
    body.status = "published";
  }

  const res = await fetch(`${SB}/rest/v1/blog_templum_posts?id=eq.${rows[0].id}`, {
    method: "PATCH",
    headers: H,
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`PATCH ${item.slug}: ${res.status} ${text}`);
  console.log("atualizado", item.slug, "palavras", words(html));
}

for (const item of items) await patch(item);
