#!/usr/bin/env node
/**
 * Tira os anos dos três relatos do artigo de software (pedido da Raquel, 22/12/2026).
 *   BLOG_ENV=<.env> node supabase/posts/_publish-software-9001-sem-anos-2026-12-22.mjs [--publicar]
 * Grava só content. Se algum trecho não aparecer exatamente uma vez, nada é gravado.
 */
import { readFileSync } from "node:fs";
for (const l of readFileSync(process.env.BLOG_ENV || ".env", "utf8").split(/\r?\n/)) {
  const m = l.match(/^\s*([A-Z_]+)\s*=\s*["']?(.*?)["']?\s*$/);
  if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
}
const SLUG = "empresas-de-softwares-lucram-com-iso-9001";
const TROCAS = [
  [/de Rondônia\s–\scertificada em agosto de 2013, surgiu/g, "de Rondônia, certificada com a Templum, surgiu"],
  [/A empresa, certificada em agosto de 2011,/g, "A empresa, certificada com a Templum,"],
  [/Certificada em 2013, com recertificação a acontecer no primeiro semestre de 2014, a IT Mobile/g, "Certificada com a Templum, a IT Mobile"],
];
const T = `${process.env.SUPABASE_URL || "https://yfpdrckyuxltvznqfqgh.supabase.co"}/rest/v1/blog_templum_posts`;
const K = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const H = { apikey: K, Authorization: `Bearer ${K}`, "Content-Type": "application/json" };
const ler = async () => (await (await fetch(`${T}?slug=eq.${SLUG}&select=id,status,content`, { headers: H })).json())[0];
const p = await ler();
let content = p.content;
for (const [de, para] of TROCAS) {
  const n = (content.match(de) || []).length;
  if (n !== 1) { console.error("Parado:", n, de.source); process.exit(1); }
  content = content.replace(de, para);
}
const texto = content.replace(/<[^>]+>/g, " ");
console.log("anos que sobram no texto:", texto.match(/\b(19|20)\d\d\b/g));
for (const m of texto.matchAll(/ertificada com a Templum/g)) console.log("::", texto.slice(m.index - 60, m.index + 70).replace(/\s+/g, " "));
if (process.argv.includes("--publicar")) {
  const agora = new Date().toISOString();
  const r = await fetch(`${T}?id=eq.${p.id}`, { method: "PATCH", headers: { ...H, Prefer: "return=minimal" }, body: JSON.stringify({ content, revised_at: agora, updated_at: agora }) });
  if (!r.ok) { console.error("ERRO", r.status, await r.text()); process.exit(1); }
  console.log("gravado e relido:", (await ler()).content === content);
}
