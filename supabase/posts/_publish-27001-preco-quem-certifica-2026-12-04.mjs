#!/usr/bin/env node
/**
 * ISO 27001 (04/12/2026): título com "como certificar", faixa de preço de referência
 * (R$ 40 mil, sempre variável por porte e escopo), "Quem certifica no Brasil" e norma em português.
 *
 * Sem argumento: só confere se o conteúdo no Supabase é igual ao do último commit (nada é gravado).
 * Com --publicar: grava no Supabase.
 */
import { execSync } from "node:child_process";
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
const PUBLICAR = process.argv.includes("--publicar");
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };
const AGORA = new Date().toISOString();

const KEYWORDS = {
  "iso-27001": null,
  "quanto-custa-iso-27001": [
    "certificação iso 27001 preço",
    "quanto custa iso 27001",
    "custo iso 27001",
    "preço certificação iso 27001",
  ],
};

const norm = (s) => String(s || "").replace(/\r\n/g, "\n").trim();
const words = (html) => html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;

async function atual(slug) {
  const rows = await fetch(
    `${SB}/rest/v1/blog_templum_posts?slug=eq.${encodeURIComponent(slug)}&select=id,content,seo_title`,
    { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } },
  ).then((r) => r.json());
  if (!rows?.[0]?.id) throw new Error(`${slug} nao existe`);
  return rows[0];
}

async function conferir(slug) {
  const row = await atual(slug);
  const head = execSync(`git show HEAD:supabase/posts/${slug}.html`, { cwd: ROOT, encoding: "utf8" });
  const igual = norm(row.content) === norm(head);
  console.log(slug, igual ? "Supabase = último commit (ok para publicar)" : "ATENÇÃO: Supabase difere do último commit", "| seo_title no ar:", row.seo_title);
  return igual;
}

async function publicar(slug) {
  const row = await atual(slug);
  const html = readFileSync(path.join(AQUI, `${slug}.html`), "utf8");
  const meta = JSON.parse(readFileSync(path.join(AQUI, `${slug}.meta.json`), "utf8"));
  const n = words(html);
  const body = {
    content: html,
    title: meta.title,
    tldr: meta.tldr,
    excerpt: String(meta.tldr || "").slice(0, 280),
    faq: meta.faq,
    seo_title: meta.seo_title,
    seo_description: meta.seo_description,
    revised_at: AGORA,
    updated_at: AGORA,
    reading_time_min: Math.max(1, Math.round(n / 230)),
  };
  if (KEYWORDS[slug]) body.seo_keywords = KEYWORDS[slug];
  const res = await fetch(`${SB}/rest/v1/blog_templum_posts?id=eq.${row.id}`, {
    method: "PATCH",
    headers: H,
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`PATCH ${slug}: ${res.status} ${text}`);
  console.log("ok", slug, "palavras", n);
}

for (const slug of Object.keys(KEYWORDS)) {
  if (PUBLICAR) await publicar(slug);
  else await conferir(slug);
}
