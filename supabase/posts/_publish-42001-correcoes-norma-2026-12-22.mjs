#!/usr/bin/env node
/**
 * ISO 42001 (22/12/2026): corrige risco x impacto, declaração de aplicabilidade e situação do PL 2338 em 3 páginas.
 *   node supabase/posts/_publish-42001-correcoes-norma-2026-12-22.mjs <pasta-da-foto>              # confere
 *   node supabase/posts/_publish-42001-correcoes-norma-2026-12-22.mjs <pasta-da-foto> --publicar   # grava
 * Grava só content, tldr e faq. Se o Supabase mudou desde a foto, nada é gravado.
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
if (!KEY || !FOTO || !existsSync(FOTO)) { console.error("Falta a chave ou a pasta da foto"); process.exit(1); }

const PAGINAS = ["iso-42001", "requisitos-iso-42001", "anexo-a-iso-42001"];
const T = `${SB}/rest/v1/blog_templum_posts`;
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };
const ler = (dir, f) => readFileSync(path.join(dir, f), "utf8").replace(/\r\n/g, "\n");
const norm = (s) => String(s ?? "").replace(/\r\n/g, "\n").trim();

let problemas = 0;
const ids = {};
for (const s of PAGINAS) {
  const r = await fetch(`${T}?slug=eq.${s}&select=id,status,content,tldr,faq`, { headers: H });
  if (!r.ok) throw new Error(`GET ${s}: ${r.status}`);
  const row = (await r.json())[0];
  const f = JSON.parse(ler(FOTO, `${s}.meta.json`));
  const ok = row?.status === "published" && norm(row.content) === norm(ler(FOTO, `${s}.html`)) &&
    norm(row.tldr) === norm(f.tldr) && JSON.stringify(row.faq) === JSON.stringify(f.faq);
  console.log(s, ok ? "Supabase = foto" : "MUDOU desde a foto");
  if (!ok) problemas++;
  ids[s] = row?.id;
}
if (problemas) { console.error("Parado: nada foi gravado."); process.exit(1); }
const lote = process.argv.includes("--publicar") ? PAGINAS : [];

const agora = new Date().toISOString();
for (const s of lote) {
  const m = JSON.parse(ler(AQUI, `${s}.meta.json`));
  const r = await fetch(`${T}?id=eq.${ids[s]}`, {
    method: "PATCH", headers: { ...H, Prefer: "return=minimal" },
    body: JSON.stringify({ content: ler(AQUI, `${s}.html`), tldr: m.tldr, faq: m.faq, revised_at: agora, updated_at: agora }),
  });
  if (!r.ok) { console.error("ERRO no PATCH", s, r.status, await r.text()); process.exitCode = 1; } else console.log("gravado", s);
}
