#!/usr/bin/env node
/** GEO 14001: hub significado + draft satélites canibal */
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

async function patchHub() {
  const slug = "iso-14001";
  const html = readFileSync(path.join(AQUI, `${slug}.html`), "utf8");
  const meta = JSON.parse(readFileSync(path.join(AQUI, `${slug}.meta.json`), "utf8"));
  const n = words(html);
  const rows = await fetch(
    `${SB}/rest/v1/blog_templum_posts?slug=eq.${encodeURIComponent(slug)}&select=id`,
    { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } },
  ).then((r) => r.json());
  if (!rows?.[0]?.id) throw new Error("hub nao existe");
  const body = {
    content: html,
    title: meta.title,
    tldr: meta.tldr,
    excerpt: meta.tldr.slice(0, 280),
    faq: meta.faq,
    seo_title: meta.seo_title,
    seo_description: meta.seo_description,
    seo_keywords: [
      "ISO 14001",
      "ISO 14001 significado",
      "o que é ISO 14001",
      "significado ISO 14001",
      "certificação ISO 14001",
      "ABNT NBR ISO 14001",
    ],
    revised_at: AGORA,
    updated_at: AGORA,
    reading_time_min: Math.max(1, Math.round(n / 230)),
    canonical_url: "https://certificacaoiso.com.br/iso-14001/",
  };
  const res = await fetch(`${SB}/rest/v1/blog_templum_posts?id=eq.${rows[0].id}`, {
    method: "PATCH",
    headers: H,
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`PATCH hub: ${res.status} ${text}`);
  console.log("atualizado", slug, "palavras", n);
}

async function draftCannibals() {
  const slugs = [
    "iso-14001-2",
    "iso-14001-os-7-beneficios-da-norma-para-o-seu-negocio",
    "iso-14001-gestao-ambiental-que-abre-portas-para-novos-negocios",
    "iso-14001-os-maiores-beneficios-de-se-ter-um-processo-padronizado",
  ];
  for (const slug of slugs) {
    const rows = await fetch(
      `${SB}/rest/v1/blog_templum_posts?slug=eq.${encodeURIComponent(slug)}&select=id,status`,
      { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } },
    ).then((r) => r.json());
    if (!rows?.[0]?.id) {
      console.log("skip", slug, "nao existe");
      continue;
    }
    const res = await fetch(`${SB}/rest/v1/blog_templum_posts?id=eq.${rows[0].id}`, {
      method: "PATCH",
      headers: H,
      body: JSON.stringify({
        status: "draft",
        canonical_url: slug.includes("beneficio") || slug.includes("maiores")
          ? "https://certificacaoiso.com.br/vantagens-iso-14001/"
          : "https://certificacaoiso.com.br/iso-14001/",
        updated_at: AGORA,
        revised_at: AGORA,
      }),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`draft ${slug}: ${res.status} ${text}`);
    console.log("draft", slug, "antes=", rows[0].status);
  }
}

await patchHub();
await draftCannibals();
