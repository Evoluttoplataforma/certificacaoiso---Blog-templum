#!/usr/bin/env node
// Vídeo da Jennifer (auditoria interna) no artigo de etapas da ISO 27001.
// Uso: node _publish-etapas-video-2026-12-04.mjs <html-antes> [--publicar]. Só grava se o Supabase ainda for igual ao "antes".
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
const slug = "certificacao-iso-27001-etapas-prazo-custo", norm = (s) => String(s ?? "").replace(/\r\n/g, "\n").trim();
const row = (await fetch(`${SB}/rest/v1/blog_templum_posts?slug=eq.${slug}&select=id,content`, { headers: H }).then((r) => r.json()))[0];
const antes = readFileSync(process.argv[2], "utf8"), novo = readFileSync(path.join(AQUI, `${slug}.html`), "utf8");
if (norm(row.content) !== norm(antes)) { console.log("Supabase mudou desde a versão anterior; nada gravado"); process.exit(1); }
if (!process.argv.includes("--publicar")) { console.log("ok: Supabase = versão anterior; pronto para gravar"); process.exit(0); }
const agora = new Date().toISOString();
const r = await fetch(`${SB}/rest/v1/blog_templum_posts?id=eq.${row.id}`, { method: "PATCH", headers: H, body: JSON.stringify({ content: novo, updated_at: agora, revised_at: agora }) });
console.log(r.ok ? "ok gravado" : `ERRO ${r.status} ${await r.text()}`); process.exitCode = r.ok ? 0 : 1;
