#!/usr/bin/env node
/**
 * Preços unificados, frase-modelo e prazos no blog (22/12/2026). 31 artigos, com aprovação da Raquel.
 * Também tira do ar /duvidas-frequentes-para-implementacao-iso-90012008/ (status draft), que tem 301 em public/_redirects.
 *
 * Uso: node _publish-precos-frase-modelo-2026-12-22.mjs <pasta-da-foto-do-supabase> [--publicar]
 * O .env pode vir de outra pasta: BLOG_ENV=<caminho>.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(AQUI, "..", "..");
for (const linha of readFileSync(process.env.BLOG_ENV || path.join(ROOT, ".env"), "utf8").split(/\r?\n/)) {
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

const SLUGS = [
  "quanto-custa-iso-9001",
  "iso-9001",
  "consultoria-iso-9001",
  "quanto-custa-iso-27001",
  "consultoria-iso-27001",
  "iso-27001",
  "iso-27001-para-pequenas-empresas",
  "certificacao-iso-27001-etapas-prazo-custo",
  "a-jornada-de-transformacao-da-gestao-com-o-sistema-orbit-e-a-inteligencia-artificial",
  "consultoria-pbqp-h",
  "pbqp-h-qual-o-custo-para-certificacao",
  "quanto-realmente-custa-implementar-a-certificacao-pbqp-h-e-por-que-vale-a-pena",
  "pbqp-h-e-geric-como-conseguir-em-2024",
  "o-que-e-sassmaq",
  "consultoria-iso-14001",
  "iso-14001",
  "consultoria-iso-45001",
  "quanto-custa-iso-45001",
  "consultoria-iso-37001",
  "certificacao-iso-37001-etapas-prazo-custo",
  "certificacao-fssc-22000",
  "iso-22000",
  "consultoria-iso-27701",
  "quanto-custa-iso-27701",
  "consultoria-iso-sistema-integrado-9001-14001-45001",
  "como-escolher-consultoria-iso",
  "iso-45001",
  "passo-a-passo-certificacao-iso-45001",
  "iso-45001-cliente-edital-exige-certificado",
  "consultoria-iso-sistema-integrado-9001-14001",
  "principais-duvidas-sobre-o-geric",
];
const CAMPOS = ["title", "excerpt", "seo_title", "seo_description", "tldr", "faq"];
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };
const norm = (s) => String(s ?? "").replace(/\r\n/g, "\n").trim();
const words = (html) => html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
const AGORA = new Date().toISOString();

let problemas = 0;
for (const slug of SLUGS) {
  const row = (await fetch(`${SB}/rest/v1/blog_templum_posts?slug=eq.${slug}&select=id,content,${CAMPOS.join(",")}`,
    { headers: H }).then((r) => r.json()))?.[0];
  if (!row) { console.log(slug, "NÃO EXISTE"); problemas++; continue; }
  const foto = readFileSync(path.join(FOTO, `${slug}.html`), "utf8");
  const fotoMeta = JSON.parse(readFileSync(path.join(FOTO, `${slug}.meta.json`), "utf8"));
  const intacto = norm(row.content) === norm(foto) && CAMPOS.every((c) => JSON.stringify(row[c] ?? null) === JSON.stringify(fotoMeta[c] ?? null));
  const html = readFileSync(path.join(AQUI, `${slug}.html`), "utf8");
  const meta = JSON.parse(readFileSync(path.join(AQUI, `${slug}.meta.json`), "utf8"));
  const body = {};
  if (norm(html) !== norm(foto)) { body.content = html; body.reading_time_min = Math.max(1, Math.round(words(html) / 230)); }
  for (const c of CAMPOS) if (JSON.stringify(meta[c] ?? null) !== JSON.stringify(fotoMeta[c] ?? null)) body[c] = meta[c];
  const mudou = Object.keys(body).filter((k) => k !== "reading_time_min");
  if (!PUBLICAR) {
    console.log(`${slug} | ${intacto ? "Supabase = foto (ok)" : "ATENÇÃO: mudou desde a foto"} | vai gravar: ${mudou.join(", ") || "nada"}`);
    if (!intacto) problemas++;
    continue;
  }
  if (!intacto) { console.log(slug, "PULADO: Supabase mudou desde a foto"); problemas++; continue; }
  if (!mudou.length) { console.log(slug, "sem mudança"); continue; }
  body.revised_at = AGORA; body.updated_at = AGORA;
  const res = await fetch(`${SB}/rest/v1/blog_templum_posts?id=eq.${row.id}`, { method: "PATCH", headers: H, body: JSON.stringify(body) });
  if (!res.ok) { console.log(slug, "ERRO", res.status, await res.text()); problemas++; continue; }
  console.log("ok", slug, "->", mudou.join(", "));
}
const ANTIGO = "duvidas-frequentes-para-implementacao-iso-90012008";
if (PUBLICAR && !problemas) {
  const res = await fetch(`${SB}/rest/v1/blog_templum_posts?slug=eq.${ANTIGO}`, { method: "PATCH", headers: H, body: JSON.stringify({ status: "draft", updated_at: AGORA }) });
  console.log(ANTIGO, res.ok ? "-> draft (301 no _redirects)" : `ERRO ${res.status}`);
  if (!res.ok) problemas++;
}
process.exit(problemas ? 1 : 0);
