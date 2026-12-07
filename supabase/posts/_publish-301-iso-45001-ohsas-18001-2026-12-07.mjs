#!/usr/bin/env node
/**
 * ISO 45001 (07/12/2026): /iso-45001-ohsas-18001/ vira rascunho (301 para /ohsas-18001-e-iso-45001/ em
 * public/_redirects) e os 2 links editoriais 'ISO 45001' passam a apontar para /iso-45001/. Aprovado pela Raquel.
 * Uso: node _publish-301-iso-45001-ohsas-18001-2026-12-07.mjs <pasta-da-foto> [--publicar]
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

const SLUGS = ["iso-45001-sistema-de-gestao-auxilia-no-combate-as-doencas-ocupacionais","iso-45001-o-que-podemos-esperar"];
const LEGADO = "iso-45001-ohsas-18001";
const CANONICA = "ohsas-18001-e-iso-45001";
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
  body.updated_at = AGORA; // só troca de link: não mexe no "Atualizado em"
  const res = await fetch(`${SB}/rest/v1/blog_templum_posts?id=eq.${row.id}`, { method: "PATCH", headers: H, body: JSON.stringify(body) });
  if (!res.ok) { console.log(slug, "ERRO", res.status, await res.text()); problemas++; continue; }
  console.log("ok", slug, "->", mudou.join(", "));
}

// Legado vira rascunho (sai do build e do sitemap); o 301 está em public/_redirects.
{
  const row = (await fetch(`${SB}/rest/v1/blog_templum_posts?slug=eq.${LEGADO}&select=id,status,content`, { headers: H }).then((r) => r.json()))?.[0];
  const foto = readFileSync(path.join(FOTO, `${LEGADO}.html`), "utf8");
  if (!row) { console.log(LEGADO, "NÃO EXISTE"); problemas++; }
  else if (norm(row.content) !== norm(foto)) { console.log(LEGADO, "ATENÇÃO: mudou desde a foto"); problemas++; }
  else if (!PUBLICAR) console.log(`${LEGADO} | Supabase = foto (ok) | status ${row.status} -> draft, canonical -> /${CANONICA}/`);
  else {
    const res = await fetch(`${SB}/rest/v1/blog_templum_posts?id=eq.${row.id}`, { method: "PATCH", headers: H,
      body: JSON.stringify({ status: "draft", canonical_url: `https://certificacaoiso.com.br/${CANONICA}/`, updated_at: AGORA }) });
    console.log(res.ok ? "ok" : "ERRO", LEGADO, "-> draft", res.ok ? "" : await res.text());
    if (!res.ok) problemas++;
  }
}
process.exit(problemas ? 1 : 0);
