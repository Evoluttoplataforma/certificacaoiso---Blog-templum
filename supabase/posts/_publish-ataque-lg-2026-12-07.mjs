#!/usr/bin/env node
/**
 * Post de notícia: ataque hacker à LG Energy Solution (07/12/2026). Aprovado pela Raquel.
 * INSERT do post novo + PATCH (só content) de 3 páginas que passam a linkar para ele.
 * Uso: node _publish-ataque-lg-2026-12-07.mjs <pasta-da-foto> [--publicar]
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(AQUI, "..", "..");
for (const linha of readFileSync(path.join(ROOT, ".env"), "utf8").split(/\r?\n/)) {
  const t = linha.trim();
  if (!t || t.startsWith("#")) continue;
  const i = t.indexOf("=");
  if (i < 1) continue;
  let v = t.slice(i + 1).trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
  if (process.env[t.slice(0, i).trim()] === undefined) process.env[t.slice(0, i).trim()] = v;
}
const SB = process.env.SUPABASE_URL || "https://yfpdrckyuxltvznqfqgh.supabase.co";
const KEY = process.env.SUPABASE_SERVICE_KEY;
if (!KEY) { console.error("Falta SUPABASE_SERVICE_KEY"); process.exit(1); }
const FOTO = process.argv[2];
const PUBLICAR = process.argv.includes("--publicar");
if (!FOTO || !existsSync(FOTO)) { console.error("Informe a pasta da foto do Supabase"); process.exit(1); }
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };
const norm = (s) => String(s ?? "").replace(/\r\n/g, "\n").trim();
const words = (html) => html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
const AGORA = new Date().toISOString();
let problemas = 0;

// 1) post novo
const NOVO = "ataque-hacker-lg-energy-solution";
const html = readFileSync(path.join(AQUI, `${NOVO}.html`), "utf8");
const meta = JSON.parse(readFileSync(path.join(AQUI, `${NOVO}.meta.json`), "utf8"));
const existe = await fetch(`${SB}/rest/v1/blog_templum_posts?slug=eq.${NOVO}&select=id`, { headers: H }).then((r) => r.json());
if (existe.length) { console.log(NOVO, "JÁ EXISTE: não insere"); problemas++; }
else if (!PUBLICAR) console.log(NOVO, "| slug livre | vai inserir como published");
else {
  const row = {
    title: meta.title, slug: NOVO, content: html, excerpt: String(meta.tldr).slice(0, 280), tldr: meta.tldr, faq: meta.faq,
    author_name: "Daniela Albuquerque", category_id: "73d8e99d-517b-41c2-8c2e-8f9229355ceb", category_name: "Segurança e Compliance",
    tags: meta.tags, status: "published", published_at: AGORA, revised_at: AGORA,
    seo_title: meta.seo_title, seo_description: meta.seo_description,
    seo_keywords: ["ataque hacker LG", "LG Energy Solution", "ataque ransomware o que fazer", "plano de resposta a incidentes", "ISO 27001"],
    canonical_url: `https://certificacaoiso.com.br/${NOVO}/`, reading_time_min: Math.max(1, Math.round(words(html) / 230)),
  };
  const r = await fetch(`${SB}/rest/v1/blog_templum_posts`, { method: "POST", headers: { ...H, Prefer: "return=representation" }, body: JSON.stringify(row) });
  if (!r.ok) { console.log(NOVO, "ERRO", r.status, await r.text()); problemas++; } else console.log("inserido", NOVO, (await r.json())[0]?.id);
}

// 2) links nas páginas existentes (só content)
for (const slug of ["ransomware-e-iso-27001", "os-maiores-ataques-hackers-da-historia", "iso-27001"]) {
  const row = (await fetch(`${SB}/rest/v1/blog_templum_posts?slug=eq.${slug}&select=id,content`, { headers: H }).then((r) => r.json()))?.[0];
  if (!row) { console.log(slug, "NÃO EXISTE"); problemas++; continue; }
  const foto = readFileSync(path.join(FOTO, `${slug}.html`), "utf8");
  const novo = readFileSync(path.join(AQUI, `${slug}.html`), "utf8");
  const intacto = norm(row.content) === norm(foto);
  if (!intacto) { console.log(slug, "ATENÇÃO: mudou desde a foto, PULADO"); problemas++; continue; }
  if (norm(novo) === norm(foto)) { console.log(slug, "sem mudança"); continue; }
  if (!PUBLICAR) { console.log(slug, "| Supabase = foto (ok) | vai gravar: content"); continue; }
  const r = await fetch(`${SB}/rest/v1/blog_templum_posts?id=eq.${row.id}`, { method: "PATCH", headers: H, body: JSON.stringify({ content: novo, updated_at: AGORA }) });
  if (!r.ok) { console.log(slug, "ERRO", r.status, await r.text()); problemas++; continue; }
  console.log("ok", slug, "-> content (link para o post da LG)");
}
process.exit(problemas ? 1 : 0);
