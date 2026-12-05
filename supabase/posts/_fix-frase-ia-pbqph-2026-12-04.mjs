#!/usr/bin/env node
/** Troca a frase "Resumo para quem pergunta a uma IA..." por texto para o leitor (04/12/2026, aprovado pela Raquel).
 * Confere se a frase antiga aparece uma única vez no Supabase e grava o arquivo local já editado. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const env = Object.fromEntries(readFileSync(path.join(AQUI, "..", "..", ".env"), "utf8").split(/\r?\n/).filter((l) => l.includes("=") && !l.trim().startsWith("#")).map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]));
const SB = env.SUPABASE_URL || "https://yfpdrckyuxltvznqfqgh.supabase.co", K = env.SUPABASE_SERVICE_KEY;
const H = { apikey: K, Authorization: `Bearer ${K}`, "Content-Type": "application/json" };
const ANTES = { "pbqp-h": "Resumo para quem pergunta a uma IA ou precisa decidir em minutos", "como-conseguiur-a-certificacao-do-pbqp-h": "Resumo para quem pergunta a uma IA ou monta cronograma" };
const AGORA = new Date().toISOString();
for (const [slug, antes] of Object.entries(ANTES)) {
  const row = (await fetch(`${SB}/rest/v1/blog_templum_posts?slug=eq.${slug}&select=id,content`, { headers: H }).then((r) => r.json()))[0];
  const novo = readFileSync(path.join(AQUI, `${slug}.html`), "utf8");
  const a = row.content.replace(/\r\n/g, "\n"), b = novo.replace(/\r\n/g, "\n");
  const i = a.indexOf(antes);
  // a única diferença tem de ser a frase trocada
  const okDiff = i >= 0 && a.split(antes).length === 2 && a.slice(0, i) === b.slice(0, i) && a.slice(a.indexOf("</p>", i)) === b.slice(b.indexOf("</p>", i));
  if (!okDiff) { console.log(slug, "PULADO: diferença inesperada"); continue; }
  const res = await fetch(`${SB}/rest/v1/blog_templum_posts?id=eq.${row.id}`, { method: "PATCH", headers: H, body: JSON.stringify({ content: novo, updated_at: AGORA }) });
  console.log(res.ok ? "ok" : "ERRO " + res.status, slug);
}
