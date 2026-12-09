#!/usr/bin/env node
/**
 * SASSMAQ, ISO 37001 e ISO 27001 (09/12/2026): 11 páginas ajustadas, página nova de dados 27001 e 3 páginas para 301 (public/_redirects). Aprovado pela Raquel.
 * Uso: node _publish-sassmaq-37001-27001-2026-12-09.mjs <pasta-da-foto> [--publicar]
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

// SASSMAQ, ISO 37001 e ISO 27001 (09/12/2026). Aprovado pela Raquel ("Incluir taxas e publicar").
const SLUGS = [
  "o-que-e-sassmaq", "sassmaq-4-edicao-2026-mudancas-prazo-transicao", "sassmaq-os-maiores-riscos-de-nao-ter-o-sistema-implementado",
  "certificacao-sassmaq-o-que-fazer-para-manter-o-sistema-de-gestao", "beneficios-sassmaq-para-transporte-de-produtos-quimicos",
  "o-que-e-a-iso-37001", "consultoria-iso-37001", "certificacao-iso-37001-etapas-prazo-custo", "iso-37001-ou-iso-37301-diferencas",
  "iso-27001", "consultoria-iso-27001",
];
const NOVO = "quantas-empresas-tem-iso-27001-no-brasil";
const LEGADOS = {
  "sassmaq-se-nao-e-obrigatorio-por-que-investir": "o-que-e-sassmaq",
  "quanto-dinheiro-minha-transportadora-pode-perder-por-nao-ter-o-sassmaq": "sassmaq-os-maiores-riscos-de-nao-ter-o-sistema-implementado",
  "iso-37001-conquiste-a-certificacao-com-a-maior-consultoria-digital-do-brasil": "consultoria-iso-37001",
};
const CAMPOS = ["title", "seo_title", "seo_description", "tldr", "faq"];
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };
const norm = (s) => String(s ?? "").replace(/\r\n/g, "\n").trim();
const words = (html) => html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
const AGORA = new Date().toISOString();
let problemas = 0;

// 1) páginas existentes: grava só o que mudou em relação à foto
for (const slug of SLUGS) {
  const row = (await fetch(`${SB}/rest/v1/blog_templum_posts?slug=eq.${slug}&select=id,content,${CAMPOS.join(",")}`, { headers: H }).then((r) => r.json()))?.[0];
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
  if (!PUBLICAR) { console.log(`${slug} | ${intacto ? "Supabase = foto (ok)" : "ATENÇÃO: mudou desde a foto"} | vai gravar: ${mudou.join(", ") || "nada"}`); if (!intacto) problemas++; continue; }
  if (!intacto) { console.log(slug, "PULADO: Supabase mudou desde a foto"); problemas++; continue; }
  if (!mudou.length) { console.log(slug, "sem mudança"); continue; }
  body.revised_at = AGORA; body.updated_at = AGORA;
  const res = await fetch(`${SB}/rest/v1/blog_templum_posts?id=eq.${row.id}`, { method: "PATCH", headers: H, body: JSON.stringify(body) });
  if (!res.ok) { console.log(slug, "ERRO", res.status, await res.text()); problemas++; continue; }
  console.log("ok", slug, "->", mudou.join(", "));
}

// 2) página nova
{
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
      seo_keywords: ["quantas empresas têm ISO 27001 no Brasil", "certificados ISO 27001 Brasil", "ISO Survey 2024", "ISO 27001"],
      canonical_url: `https://certificacaoiso.com.br/${NOVO}/`, reading_time_min: Math.max(1, Math.round(words(html) / 230)),
    };
    const r = await fetch(`${SB}/rest/v1/blog_templum_posts`, { method: "POST", headers: { ...H, Prefer: "return=representation" }, body: JSON.stringify(row) });
    if (!r.ok) { console.log(NOVO, "ERRO", r.status, await r.text()); problemas++; } else console.log("inserido", NOVO, (await r.json())[0]?.id);
  }
}

// 3) páginas que vão para 301: saem do ar (rascunho) e apontam canonical para o destino
for (const [legado, destino] of Object.entries(LEGADOS)) {
  const row = (await fetch(`${SB}/rest/v1/blog_templum_posts?slug=eq.${legado}&select=id,status`, { headers: H }).then((r) => r.json()))?.[0];
  if (!row) { console.log(legado, "NÃO EXISTE"); problemas++; continue; }
  if (!PUBLICAR) { console.log(`${legado} | status ${row.status} -> draft (301 para /${destino}/)`); continue; }
  const res = await fetch(`${SB}/rest/v1/blog_templum_posts?id=eq.${row.id}`, { method: "PATCH", headers: H,
    body: JSON.stringify({ status: "draft", canonical_url: `https://certificacaoiso.com.br/${destino}/`, updated_at: AGORA }) });
  console.log(res.ok ? "ok" : "ERRO", legado, "-> draft", res.ok ? "" : await res.text());
  if (!res.ok) problemas++;
}
process.exit(problemas ? 1 : 0);
