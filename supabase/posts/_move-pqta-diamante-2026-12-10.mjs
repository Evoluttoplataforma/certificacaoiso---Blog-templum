#!/usr/bin/env node
/**
 * Troca o endereço do guia do Diamante (10/12/2026), aprovado pela Raquel ("sim, trocar para /pqta-diamante/").
 * Antigo: pqta-saiba-o-passo-a-passo-para-a-conquista-lo  ->  Novo: pqta-diamante
 * - cria a linha nova com o mesmo conteúdo (links internos já trocados)
 * - antigo vira draft com canonical para o novo (301 em public/_redirects)
 * - troca os links nos artigos publicados que apontam para o antigo
 * Uso: node _move-pqta-diamante-2026-12-10.mjs [--publicar]
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
for (const l of readFileSync(path.join(ROOT, ".env"), "utf8").split(/\r?\n/)) { const t = l.trim(); const i = t.indexOf("="); if (i > 0 && !t.startsWith("#")) process.env[t.slice(0, i).trim()] ??= t.slice(i + 1).trim().replace(/^["']|["']$/g, ""); }
const SB = process.env.SUPABASE_URL || "https://yfpdrckyuxltvznqfqgh.supabase.co", K = process.env.SUPABASE_SERVICE_KEY;
const H = { apikey: K, Authorization: `Bearer ${K}`, "Content-Type": "application/json" };
const PUBLICAR = process.argv.includes("--publicar");
const ANTIGO = "pqta-saiba-o-passo-a-passo-para-a-conquista-lo", NOVO = "pqta-diamante";
const troca = (s) => (s == null ? s : String(s).split(ANTIGO).join(NOVO));
const AGORA = new Date().toISOString();
let problemas = 0;

const old = (await fetch(`${SB}/rest/v1/blog_templum_posts?slug=eq.${ANTIGO}&select=*`, { headers: H }).then((r) => r.json()))[0];
const existe = await fetch(`${SB}/rest/v1/blog_templum_posts?slug=eq.${NOVO}&select=id`, { headers: H }).then((r) => r.json());
if (!old) { console.log("antigo não existe"); process.exit(1); }
if (existe.length) { console.log("novo JÁ EXISTE"); process.exit(1); }

const row = { ...old };
for (const k of ["id", "created_at", "updated_at"]) delete row[k];
Object.assign(row, { slug: NOVO, content: troca(old.content), faq: JSON.parse(troca(JSON.stringify(old.faq))), canonical_url: `https://certificacaoiso.com.br/${NOVO}/`, revised_at: AGORA, status: "published" });
const outros = (await fetch(`${SB}/rest/v1/blog_templum_posts?content=ilike.*${ANTIGO}*&status=eq.published&select=id,slug,content,faq`, { headers: H }).then((r) => r.json())).filter((r) => r.slug !== ANTIGO);

if (!PUBLICAR) {
  console.log("vai criar", NOVO, "| colunas:", Object.keys(row).length, "| ocorrências no próprio texto:", old.content.split(ANTIGO).length - 1);
  for (const o of outros) console.log("vai trocar links em", o.slug, (o.content.split(ANTIGO).length - 1), "ocorrência(s)");
  console.log("vai pôr", ANTIGO, "em draft com canonical para", NOVO);
  process.exit(0);
}
const r1 = await fetch(`${SB}/rest/v1/blog_templum_posts`, { method: "POST", headers: { ...H, Prefer: "return=representation" }, body: JSON.stringify(row) });
if (!r1.ok) { console.log("ERRO ao criar", r1.status, await r1.text()); process.exit(1); }
console.log("criado", NOVO, (await r1.json())[0]?.id);
for (const o of outros) {
  const r = await fetch(`${SB}/rest/v1/blog_templum_posts?id=eq.${o.id}`, { method: "PATCH", headers: H, body: JSON.stringify({ content: troca(o.content), faq: JSON.parse(troca(JSON.stringify(o.faq))), updated_at: AGORA }) });
  console.log(r.ok ? "ok links" : "ERRO", o.slug); if (!r.ok) problemas++;
}
const r2 = await fetch(`${SB}/rest/v1/blog_templum_posts?id=eq.${old.id}`, { method: "PATCH", headers: H, body: JSON.stringify({ status: "draft", canonical_url: `https://certificacaoiso.com.br/${NOVO}/`, updated_at: AGORA }) });
console.log(r2.ok ? "ok" : "ERRO", ANTIGO, "-> draft"); if (!r2.ok) problemas++;
process.exit(problemas ? 1 : 0);
