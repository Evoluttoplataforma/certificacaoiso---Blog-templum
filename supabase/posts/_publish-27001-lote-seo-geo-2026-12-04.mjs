#!/usr/bin/env node
/**
 * Lote ISO 27001 (04/12/2026): jargão interno fora do texto, lacunas de busca, preço de referência
 * coerente (a partir de R$ 40 mil, sempre variável), case BB Tecnologia, post 27000 x 27001 em português.
 *
 * Uso: node _publish-27001-lote-seo-geo-2026-12-04.mjs <pasta-da-foto-do-supabase> [--publicar]
 * Sem --publicar: só confere se o Supabase ainda está igual à foto tirada antes das edições.
 * Com --publicar: grava somente os campos que mudaram em relação à foto.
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

const SLUGS = [
  "iso-27001", "certificacao-iso-27001-etapas-prazo-custo", "consultoria-iso-27001", "iso-27000-vs-iso-27001",
  "7-beneficios-da-iso-27001-para-o-seu-negocio", "como-implementar-a-iso-27001",
  "como-implementar-a-iso-27001-para-garantir-principal-beneficio", "treinamento-iso-27001", "requisitos-da-iso-27001",
  "iso-27001-e-iso-27002", "iso-27701-2025-o-que-muda-independencia-da-iso-27001",
  "iso-iec-27005-gestao-riscos-seguranca-informacao", "iso-27001-para-pequenas-empresas",
  "qual-a-relacao-da-iso-27001-com-a-iso-27701", "relacao-do-lgpd-com-a-iso-27001", "ransomware-e-iso-27001",
];
const CAMPOS = ["title", "seo_title", "seo_description", "tldr", "faq"];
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
  if (body.tldr) body.excerpt = String(body.tldr).slice(0, 280);
  const mudou = Object.keys(body).filter((k) => !["reading_time_min", "excerpt"].includes(k));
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
process.exit(problemas ? 1 : 0);
