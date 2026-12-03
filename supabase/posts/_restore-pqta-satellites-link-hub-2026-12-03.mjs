#!/usr/bin/env node
/**
 * Política SEO: 301 só em pqta-2020 (muito antigo).
 * Satélites passo-a-passo e programa voltam published com bridge para o hub 2026.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(AQUI, "..", "..");
{
  const envPath = path.join(ROOT, ".env");
  if (existsSync(envPath)) {
    for (const linha of readFileSync(envPath, "utf8").split(/\r?\n/)) {
      const t = linha.trim();
      if (!t || t.startsWith("#")) continue;
      const i = t.indexOf("=");
      if (i < 1) continue;
      const k = t.slice(0, i).trim();
      let v = t.slice(i + 1).trim();
      if (
        (v.startsWith('"') && v.endsWith('"')) ||
        (v.startsWith("'") && v.endsWith("'"))
      )
        v = v.slice(1, -1);
      if (k && process.env[k] === undefined) process.env[k] = v;
    }
  }
}

const SB = process.env.SUPABASE_URL || "https://yfpdrckyuxltvznqfqgh.supabase.co";
const KEY = process.env.SUPABASE_SERVICE_KEY || "";
if (!KEY) {
  console.error("Falta SUPABASE_SERVICE_KEY");
  process.exit(1);
}

const H = {
  apikey: KEY,
  Authorization: `Bearer ${KEY}`,
  "Content-Type": "application/json",
  Accept: "application/json",
};
const AGORA = new Date().toISOString();
const HUB = "/ranking-pqta-2026-atualizacao-pontos-iso-cartorios/";
const HUB_URL = `https://certificacaoiso.com.br${HUB}`;

const BRIDGE =
  `<div class="post-aviso post-aviso-atualizacao"><p><strong>Atualização 2026:</strong> critérios, Ranking e níveis do <strong>PQTA</strong> estão no hub <a href="${HUB}">PQTA: o que é, Ranking e critérios 2026</a>. Este artigo permanece como guia complementar (passo a passo / visão do programa).</p></div>\n`;

const KEEP_DRAFT_REDIRECT = ["pqta-2020"];

const RESTORE = [
  {
    slug: "pqta-saiba-o-passo-a-passo-para-a-conquista-lo",
    role: "passo a passo",
  },
  {
    slug: "pqta-programa-de-qualidade-em-cartorios",
    role: "programa",
  },
];

async function getPost(slug) {
  const res = await fetch(
    `${SB}/rest/v1/blog_templum_posts?slug=eq.${encodeURIComponent(slug)}&select=id,status,content,title,seo_title,seo_description,tldr,faq,canonical_url`,
    { headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, Accept: "application/json" } },
  );
  const text = await res.text();
  if (!res.ok) throw new Error(`GET ${slug}: ${res.status} ${text.slice(0, 200)}`);
  let rows;
  try {
    rows = JSON.parse(text);
  } catch {
    throw new Error(`GET ${slug}: nao-json ${text.slice(0, 200)}`);
  }
  if (!rows?.[0]?.id) throw new Error(`sumiu: ${slug}`);
  return rows[0];
}

async function patch(id, body) {
  const res = await fetch(`${SB}/rest/v1/blog_templum_posts?id=eq.${id}`, {
    method: "PATCH",
    headers: H,
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`PATCH ${id}: ${res.status} ${text}`);
  return text;
}

for (const slug of KEEP_DRAFT_REDIRECT) {
  const p = await getPost(slug);
  await patch(p.id, {
    status: "draft",
    canonical_url: HUB_URL,
    revised_at: AGORA,
    updated_at: AGORA,
  });
  console.log("mantem draft+301", slug, "antes=", p.status);
}

for (const { slug } of RESTORE) {
  const p = await getPost(slug);
  let html = p.content || "";
  html = html.replace(/\u2014/g, ",").replace(/\u2013/g, "-");
  if (!html.includes(HUB)) {
    html = BRIDGE + html;
  }
  await patch(p.id, {
    content: html,
    status: "published",
    canonical_url: `https://certificacaoiso.com.br/${slug}/`,
    revised_at: AGORA,
    updated_at: AGORA,
  });
  console.log("restore published", slug, "antes=", p.status, "chars", html.length);
}

console.log("ok");
