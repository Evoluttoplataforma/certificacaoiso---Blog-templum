#!/usr/bin/env node
/**
 * Link do artigo de software para a página templum.com.br/consultoria/iso-9001-software/ (22/12/2026).
 *   BLOG_ENV=<.env> node supabase/posts/_publish-link-software-9001-2026-12-22.mjs              # confere
 *   BLOG_ENV=<.env> node supabase/posts/_publish-link-software-9001-2026-12-22.mjs --publicar   # grava
 * Grava só content. Se o trecho não aparecer exatamente uma vez, ou o link já existir, nada é gravado.
 */
import { readFileSync } from "node:fs";
for (const l of readFileSync(process.env.BLOG_ENV || ".env", "utf8").split(/\r?\n/)) {
  const m = l.match(/^\s*([A-Z_]+)\s*=\s*["']?(.*?)["']?\s*$/);
  if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
}
const SLUG = "empresas-de-softwares-lucram-com-iso-9001";
const URL_PAGINA = "https://templum.com.br/consultoria/iso-9001-software/";
const ANCORA = "ISO 9001 para empresas de software é sucesso garantido.</p>";
const NOVO = `${ANCORA}\n<p>Se a sua empresa desenvolve, mantém ou dá suporte a software, veja como funciona a <a href="${URL_PAGINA}">consultoria ISO 9001 para empresas de software</a>, com investimento, prazo e exemplos da norma na rotina do time.</p>`;
const T = `${process.env.SUPABASE_URL || "https://yfpdrckyuxltvznqfqgh.supabase.co"}/rest/v1/blog_templum_posts`;
const K = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const H = { apikey: K, Authorization: `Bearer ${K}`, "Content-Type": "application/json" };
const ler = async () => (await (await fetch(`${T}?slug=eq.${SLUG}&select=id,status,content`, { headers: H })).json())[0];
const p = await ler();
const partes = p.content.split(ANCORA);
if (p.status !== "published" || partes.length !== 2 || p.content.includes(URL_PAGINA)) { console.error("Parado:", p.status, partes.length - 1, p.content.includes(URL_PAGINA)); process.exit(1); }
const content = partes.join(NOVO);
console.log("ok para gravar;", p.content.length, "->", content.length);
if (process.argv.includes("--publicar")) {
  const agora = new Date().toISOString();
  const r = await fetch(`${T}?id=eq.${p.id}`, { method: "PATCH", headers: { ...H, Prefer: "return=minimal" }, body: JSON.stringify({ content, revised_at: agora, updated_at: agora }) });
  if (!r.ok) { console.error("ERRO", r.status, await r.text()); process.exit(1); }
  console.log("gravado e relido:", (await ler()).content === content);
}
