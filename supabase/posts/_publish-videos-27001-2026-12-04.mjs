#!/usr/bin/env node
// Vídeos da Jennifer em 3 artigos da ISO 27001 (benefícios, ransomware, 27002).
// Uso: node _publish-videos-27001-2026-12-04.mjs <pasta-antes> [--publicar]. A pasta tem <slug>-antes-video.html; só grava se o Supabase ainda for igual ao "antes".
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const AQUI = path.dirname(fileURLToPath(import.meta.url));
for (const l of readFileSync(path.join(AQUI, "..", "..", ".env"), "utf8").split(/\r?\n/)) {
  const i = l.indexOf("="); if (i < 1 || l.trim().startsWith("#")) continue;
  const k = l.slice(0, i).trim(); let v = l.slice(i + 1).trim().replace(/^["']|["']$/g, "");
  if (process.env[k] === undefined) process.env[k] = v;
}
const SB = process.env.SUPABASE_URL || "https://yfpdrckyuxltvznqfqgh.supabase.co", KEY = process.env.SUPABASE_SERVICE_KEY;
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };
const SLUGS = ["7-beneficios-da-iso-27001-para-o-seu-negocio", "ransomware-e-iso-27001", "iso-27001-e-iso-27002"];
const norm = (s) => String(s ?? "").replace(/\r\n/g, "\n").trim(), publicar = process.argv.includes("--publicar");
const linhas = [];
for (const slug of SLUGS) {
  const row = (await fetch(`${SB}/rest/v1/blog_templum_posts?slug=eq.${slug}&select=id,content`, { headers: H }).then((r) => r.json()))[0];
  const antes = readFileSync(path.join(process.argv[2], `${slug}-antes-video.html`), "utf8");
  if (!row || norm(row.content) !== norm(antes)) { console.log(`${slug}: Supabase mudou desde a versão anterior; nada gravado`); process.exitCode = 1; continue; }
  linhas.push({ slug, id: row.id });
}
if (process.exitCode) console.log("abortado: nenhum artigo gravado");
else if (!publicar) console.log("ok: os 3 iguais à versão anterior; prontos para gravar");
else for (const { slug, id } of linhas) {
  const agora = new Date().toISOString(), novo = readFileSync(path.join(AQUI, `${slug}.html`), "utf8");
  const r = await fetch(`${SB}/rest/v1/blog_templum_posts?id=eq.${id}`, { method: "PATCH", headers: H, body: JSON.stringify({ content: novo, updated_at: agora, revised_at: agora }) });
  console.log(slug, r.ok ? "ok gravado" : `ERRO ${r.status} ${await r.text()}`); if (!r.ok) process.exitCode = 1;
}
