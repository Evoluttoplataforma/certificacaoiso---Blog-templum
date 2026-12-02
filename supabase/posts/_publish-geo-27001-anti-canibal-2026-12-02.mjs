#!/usr/bin/env node
/** GEO 27001: anti-canibal hub → pillar certificação + página de preço */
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

const AGORA = new Date().toISOString();
const H = {
  apikey: KEY,
  Authorization: `Bearer ${KEY}`,
  "Content-Type": "application/json",
};

function words(html) {
  return html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
}

async function patch(slug, seoKeywords) {
  const htmlPath = path.join(AQUI, `${slug}.html`);
  const metaPath = path.join(AQUI, `${slug}.meta.json`);
  const hasHtml = existsSync(htmlPath);
  const meta = existsSync(metaPath) ? JSON.parse(readFileSync(metaPath, "utf8")) : null;
  const rows = await fetch(
    `${SB}/rest/v1/blog_templum_posts?slug=eq.${encodeURIComponent(slug)}&select=id`,
    { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } },
  ).then((r) => r.json());
  if (!rows?.[0]?.id) throw new Error(`slug nao existe: ${slug}`);

  const body = { revised_at: AGORA, updated_at: AGORA };
  if (hasHtml) {
    const html = readFileSync(htmlPath, "utf8");
    body.content = html;
    body.reading_time_min = Math.max(1, Math.round(words(html) / 230));
  }
  if (meta) {
    if (meta.title) body.title = meta.title;
    if (meta.tldr) {
      body.tldr = meta.tldr;
      body.excerpt = meta.tldr.slice(0, 280);
    }
    if (meta.faq) body.faq = meta.faq;
    if (meta.seo_title) body.seo_title = meta.seo_title;
    if (meta.seo_description) body.seo_description = meta.seo_description;
  }
  if (seoKeywords) body.seo_keywords = seoKeywords;

  const res = await fetch(`${SB}/rest/v1/blog_templum_posts?id=eq.${rows[0].id}`, {
    method: "PATCH",
    headers: H,
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`PATCH ${slug}: ${res.status} ${text}`);
  console.log("atualizado", slug);
}

await patch("iso-27001", [
  "ISO 27001",
  "o que é ISO 27001",
  "SGSI",
  "ISO 27001:2022",
  "Anexo A",
]);
await patch("quanto-custa-iso-27001", [
  "certificação ISO 27001 preço",
  "custo certificação ISO 27001",
  "quanto custa ISO 27001",
  "preço ISO 27001 Brasil",
]);
await patch("certificacao-iso-27001-etapas-prazo-custo", [
  "certificação ISO 27001",
  "certificação iso 27001",
  "etapas certificação ISO 27001",
  "prazo certificação ISO 27001",
  "estágios 1 e 2 ISO 27001",
]);
