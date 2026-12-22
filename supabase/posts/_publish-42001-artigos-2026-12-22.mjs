#!/usr/bin/env node
/**
 * ISO 42001 (22/12/2026): cria os 4 artigos novos e grava os links internos em 4 páginas publicadas.
 *   node supabase/posts/_publish-42001-artigos-2026-12-22.mjs <pasta-da-foto>              # confere
 *   node supabase/posts/_publish-42001-artigos-2026-12-22.mjs <pasta-da-foto> --publicar   # grava
 * A foto traz o HTML das páginas publicadas antes da edição. Se o Supabase mudou desde então, nada é gravado.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const ENV = process.env.ENV_FILE || path.join(AQUI, "..", "..", ".env");
for (const linha of readFileSync(ENV, "utf8").split(/\r?\n/)) {
  const m = linha.match(/^\s*([A-Z_]+)\s*=\s*["']?(.*?)["']?\s*$/);
  if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
}
const SB = process.env.SUPABASE_URL || "https://yfpdrckyuxltvznqfqgh.supabase.co";
const KEY = process.env.SUPABASE_SERVICE_KEY;
const FOTO = process.argv[2];
const PUBLICAR = process.argv.includes("--publicar");
if (!KEY) { console.error("Falta SUPABASE_SERVICE_KEY"); process.exit(1); }
if (!FOTO || !existsSync(FOTO)) { console.error("Informe a pasta da foto"); process.exit(1); }

const NOVOS = ["como-implementar-iso-42001", "checklist-iso-42001", "politica-de-uso-de-ia-nas-empresas", "por-que-implementar-iso-42001"];
const LINKS = ["iso-42001", "requisitos-iso-42001", "anexo-a-iso-42001", "governanca-de-ia"];
const T = `${SB}/rest/v1/blog_templum_posts`;
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };
const norm = (s) => String(s ?? "").replace(/\r\n/g, "\n").trim();
const ler = (dir, f) => readFileSync(path.join(dir, f), "utf8").replace(/\r\n/g, "\n");
const minutos = (h) => Math.max(1, Math.round(h.replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length / 230));
const get = async (slug) => {
  const r = await fetch(`${T}?slug=eq.${slug}&select=id,slug,status,content`, { headers: H });
  if (!r.ok) throw new Error(`GET ${slug}: ${r.status}`);
  return (await r.json())[0] || null;
};
const agora = new Date().toISOString();

// 1) confere tudo antes de gravar qualquer coisa
let problemas = 0;
const linksRows = {};
for (const s of NOVOS) {
  const r = await get(s);
  console.log(s, r ? `JÁ EXISTE (${r.status})` : "livre para criar");
  if (r) problemas++;
}
for (const s of LINKS) {
  const r = await get(s);
  const ok = r && r.status === "published" && norm(r.content) === norm(ler(FOTO, `${s}.html`));
  console.log(s, ok ? "Supabase = foto" : "MUDOU desde a foto");
  if (!ok) problemas++;
  linksRows[s] = r;
}
if (problemas) { console.error("Parado: nada foi gravado."); process.exit(1); }
if (!PUBLICAR) process.exit(0);

// 2) os 4 novos entram em um único INSERT: ou entram todos, ou nenhum
const rows = NOVOS.map((slug) => {
  const m = JSON.parse(ler(AQUI, `${slug}.meta.json`));
  const content = ler(AQUI, `${slug}.html`);
  return {
    slug, content, title: m.title, seo_title: m.seo_title, seo_description: m.seo_description, excerpt: m.excerpt,
    tldr: m.tldr, faq: m.faq, tags: m.tags, seo_keywords: m.seo_keywords, reading_time_min: minutos(content),
    canonical_url: `https://certificacaoiso.com.br/${slug}/`, author_name: "Equipe Templum",
    category_id: "3746146b-b1a5-4300-95ca-f24501355415", category_name: "IA",
    status: "published", published_at: agora, revised_at: agora,
  };
});
const ins = await fetch(T, { method: "POST", headers: { ...H, Prefer: "return=representation" }, body: JSON.stringify(rows) });
if (!ins.ok) { console.error("ERRO no INSERT", ins.status, await ins.text()); process.exit(1); }
for (const r of await ins.json()) console.log("criado", r.slug, r.id);

// 3) links internos nas páginas já publicadas
for (const s of LINKS) {
  const r = await fetch(`${T}?id=eq.${linksRows[s].id}`, {
    method: "PATCH", headers: { ...H, Prefer: "return=minimal" },
    body: JSON.stringify({ content: ler(AQUI, `${s}.html`), revised_at: agora, updated_at: agora }),
  });
  if (!r.ok) { console.error("ERRO no PATCH", s, r.status, await r.text()); process.exitCode = 1; } else console.log("links gravados", s);
}
