#!/usr/bin/env node
/**
 * Ajustes de 22/12/2026, decididos pela Raquel: prazo da ISO 27701 em 4 artigos, ressalva dos
 * indicadores no SASSMAQ e números do artigo do Templum OS. Também desliga o áudio de 2 artigos
 * (audio_url = null). Os MP3 e os roteiros continuam no Supabase; URLs para religar em AUDIOS.
 *
 * Uso: node _publish-ajustes-prazos-audios-2026-12-22.mjs <pasta-da-foto-do-supabase> [--publicar]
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
  "certificacao-iso-27701-etapas-e-requisitos",
  "como-implementar-a-iso-27701",
  "consultoria-iso-27701",
  "quanto-custa-iso-27701",
  "o-que-e-sassmaq",
  "a-jornada-de-transformacao-da-gestao-com-o-sistema-orbit-e-a-inteligencia-artificial",
];
const AUDIOS = {
  "iso-9001": "https://yfpdrckyuxltvznqfqgh.supabase.co/storage/v1/object/public/blog-audio/iso-9001.mp3?v=ee8ad728",
  "principais-duvidas-sobre-o-geric": "https://yfpdrckyuxltvznqfqgh.supabase.co/storage/v1/object/public/blog-audio/principais-duvidas-sobre-o-geric.mp3?v=f04aa11d"
};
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
if (PUBLICAR && !problemas) {
  for (const slug of Object.keys(AUDIOS)) {
    const res = await fetch(`${SB}/rest/v1/blog_templum_posts?slug=eq.${slug}`, { method: "PATCH", headers: H, body: JSON.stringify({ audio_url: null, updated_at: AGORA }) });
    console.log(slug, res.ok ? "-> áudio desligado" : `ERRO ${res.status}`);
    if (!res.ok) problemas++;
  }
}
process.exit(problemas ? 1 : 0);
