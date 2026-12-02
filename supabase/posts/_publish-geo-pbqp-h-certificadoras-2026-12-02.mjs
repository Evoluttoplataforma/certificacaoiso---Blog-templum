#!/usr/bin/env node
/** GEO: certificadoras-pbqp-h (prompt Semrush certificadoras/OAC) + patch hub */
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

const AUTHOR = "Igor Furniel";
const AGORA = new Date().toISOString();
const H = {
  apikey: KEY,
  Authorization: `Bearer ${KEY}`,
  "Content-Type": "application/json",
  Prefer: "return=representation",
};

function words(html) {
  return html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
}

async function upsertNew() {
  const slug = "certificadoras-pbqp-h";
  const html = readFileSync(path.join(AQUI, `${slug}.html`), "utf8");
  const meta = JSON.parse(readFileSync(path.join(AQUI, `${slug}.meta.json`), "utf8"));
  const n = words(html);
  const row = {
    title: meta.title,
    slug,
    content: html,
    excerpt: meta.tldr.slice(0, 280),
    tldr: meta.tldr,
    faq: meta.faq,
    author_name: AUTHOR,
    category_id: "51a809b7-c11d-4e22-a1c0-1ed084acb7eb",
    category_name: "Construção Civil",
    tags: ["PBQP-H", "certificadoras", "OAC", "SiAC", "organismo certificador"],
    status: "published",
    published_at: AGORA,
    revised_at: AGORA,
    seo_title: meta.seo_title,
    seo_description: meta.seo_description,
    seo_keywords: [
      "certificadoras PBQP-H",
      "certificadoras pbqp h",
      "OAC PBQP-H",
      "organismos certificadores PBQP-H",
      "lista OAC SiAC",
    ],
    canonical_url: `https://certificacaoiso.com.br/${slug}/`,
    reading_time_min: Math.max(1, Math.round(n / 230)),
  };

  const check = await fetch(
    `${SB}/rest/v1/blog_templum_posts?slug=eq.${encodeURIComponent(slug)}&select=id,slug`,
    { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } },
  );
  const existing = await check.json();
  if (existing?.[0]?.id) {
    const { slug: _s, published_at, ...body } = row;
    const res = await fetch(`${SB}/rest/v1/blog_templum_posts?id=eq.${existing[0].id}`, {
      method: "PATCH",
      headers: H,
      body: JSON.stringify({ ...body, updated_at: AGORA }),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`PATCH ${slug}: ${res.status} ${text}`);
    console.log("atualizado", slug, "palavras", n);
    return;
  }
  const res = await fetch(`${SB}/rest/v1/blog_templum_posts`, {
    method: "POST",
    headers: H,
    body: JSON.stringify(row),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`INSERT ${slug}: ${res.status} ${text}`);
  console.log("criado", slug, "palavras", n);
}

async function patchExisting(slug, seoKeywords) {
  const html = readFileSync(path.join(AQUI, `${slug}.html`), "utf8");
  const metaPath = path.join(AQUI, `${slug}.meta.json`);
  const meta = existsSync(metaPath) ? JSON.parse(readFileSync(metaPath, "utf8")) : null;
  const n = words(html);
  const rows = await fetch(
    `${SB}/rest/v1/blog_templum_posts?slug=eq.${encodeURIComponent(slug)}&select=id`,
    { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } },
  ).then((r) => r.json());
  if (!rows?.[0]?.id) throw new Error(`slug nao existe: ${slug}`);
  const body = {
    content: html,
    revised_at: AGORA,
    updated_at: AGORA,
    reading_time_min: Math.max(1, Math.round(n / 230)),
  };
  if (meta) {
    body.title = meta.title;
    body.tldr = meta.tldr;
    body.excerpt = meta.tldr.slice(0, 280);
    body.faq = meta.faq;
    body.seo_title = meta.seo_title;
    body.seo_description = meta.seo_description;
  }
  if (seoKeywords) body.seo_keywords = seoKeywords;
  const res = await fetch(`${SB}/rest/v1/blog_templum_posts?id=eq.${rows[0].id}`, {
    method: "PATCH",
    headers: H,
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`PATCH ${slug}: ${res.status} ${text}`);
  console.log("atualizado", slug, "palavras", n);
}

await upsertNew();
await patchExisting("pbqp-h");
await patchExisting("como-verificar-certificacao-pbqp-h");
await patchExisting("perguntas-frequentes-sobre-o-pbqp-h");
