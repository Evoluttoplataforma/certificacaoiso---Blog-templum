#!/usr/bin/env node
/**
 * PQTA e cartórios, leva 1 (10/12/2026): checklist e Diamante reescritos, páginas novas Provimento 213 e NBR 15906, 1 página para 301. Aprovado pela Raquel ("Sim, publicar").
 * Uso: node _publish-pqta-leva1-2026-12-10.mjs <pasta-da-foto> [--publicar]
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

// PQTA e cartórios, leva 1 (10/12/2026). Aprovado pela Raquel ("Sim, publicar").
const SLUGS = ["pqta-2026-requisitos-erros-e-por-onde-comecar", "pqta-saiba-o-passo-a-passo-para-a-conquista-lo"];
const NOVOS = ["provimento-213-cnj", "nbr-15906"];
const MODELO = "ranking-pqta-2026-atualizacao-pontos-iso-cartorios"; // autor e categoria das páginas novas
const LEGADOS = { "categoria-diamante-do-pqta-premia-55-cartorios-no-pais": "pqta-saiba-o-passo-a-passo-para-a-conquista-lo" };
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

// 2) páginas novas (autor e categoria copiados do artigo principal do PQTA)
const mod = (await fetch(`${SB}/rest/v1/blog_templum_posts?slug=eq.${MODELO}&select=author_name,category_id,category_name`, { headers: H }).then((r) => r.json()))?.[0];
if (!mod) { console.log("MODELO não encontrado"); problemas++; }
for (const NOVO of NOVOS) {
  const html = readFileSync(path.join(AQUI, `${NOVO}.html`), "utf8");
  const meta = JSON.parse(readFileSync(path.join(AQUI, `${NOVO}.meta.json`), "utf8"));
  const existe = await fetch(`${SB}/rest/v1/blog_templum_posts?slug=eq.${NOVO}&select=id`, { headers: H }).then((r) => r.json());
  if (existe.length) { console.log(NOVO, "JÁ EXISTE: não insere"); problemas++; continue; }
  if (!PUBLICAR) { console.log(NOVO, `| slug livre | vai inserir como published | autor ${mod?.author_name} | categoria ${mod?.category_name}`); continue; }
  const row = {
    title: meta.title, slug: NOVO, content: html, excerpt: String(meta.tldr).slice(0, 280), tldr: meta.tldr, faq: meta.faq,
    author_name: mod.author_name, category_id: mod.category_id, category_name: mod.category_name,
    tags: meta.tags, status: "published", published_at: AGORA, revised_at: AGORA,
    seo_title: meta.seo_title, seo_description: meta.seo_description, seo_keywords: meta.tags,
    canonical_url: `https://certificacaoiso.com.br/${NOVO}/`, reading_time_min: Math.max(1, Math.round(words(html) / 230)),
  };
  const r = await fetch(`${SB}/rest/v1/blog_templum_posts`, { method: "POST", headers: { ...H, Prefer: "return=representation" }, body: JSON.stringify(row) });
  if (!r.ok) { console.log(NOVO, "ERRO", r.status, await r.text()); problemas++; } else console.log("inserido", NOVO, (await r.json())[0]?.id);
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
