#!/usr/bin/env node
/** GEO PQTA: hub ranking + draft canibais + patch requisitos link */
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
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))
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
};
const AGORA = new Date().toISOString();
const HUB = "ranking-pqta-2026-atualizacao-pontos-iso-cartorios";
const DRAFTS = [
  "pqta-saiba-o-passo-a-passo-para-a-conquista-lo",
  "pqta-programa-de-qualidade-em-cartorios",
  "pqta-2020",
];

function words(html) {
  return html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
}

async function patchBySlug(slug, body) {
  const rows = await fetch(
    `${SB}/rest/v1/blog_templum_posts?slug=eq.${encodeURIComponent(slug)}&select=id,status`,
    { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } },
  ).then((r) => r.json());
  if (!rows?.[0]?.id) throw new Error(`${slug} nao existe`);
  const res = await fetch(`${SB}/rest/v1/blog_templum_posts?id=eq.${rows[0].id}`, {
    method: "PATCH",
    headers: H,
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`PATCH ${slug}: ${res.status} ${text}`);
  return rows[0].status;
}

async function publishHub() {
  const html = readFileSync(path.join(AQUI, `${HUB}.html`), "utf8");
  const meta = JSON.parse(readFileSync(path.join(AQUI, `${HUB}.meta.json`), "utf8"));
  const n = words(html);
  await patchBySlug(HUB, {
    content: html,
    title: meta.title,
    tldr: meta.tldr,
    excerpt: String(meta.tldr || "").slice(0, 280),
    faq: meta.faq,
    seo_title: meta.seo_title,
    seo_description: meta.seo_description,
    seo_keywords: [
      "PQTA",
      "o que é PQTA",
      "PQTA Anoreg",
      "Ranking PQTA",
      "PQTA 2026",
      "critérios PQTA",
      "níveis PQTA",
      "Diamante PQTA",
    ],
    revised_at: AGORA,
    updated_at: AGORA,
    reading_time_min: Math.max(1, Math.round(n / 230)),
    canonical_url: `https://certificacaoiso.com.br/${HUB}/`,
    status: "published",
  });
  console.log("hub ok", HUB, "palavras", n);
}

async function draftCanibais() {
  for (const slug of DRAFTS) {
    const antes = await patchBySlug(slug, {
      status: "draft",
      revised_at: AGORA,
      updated_at: AGORA,
      canonical_url: `https://certificacaoiso.com.br/${HUB}/`,
    });
    console.log("draft", slug, "antes=", antes);
  }
}

async function touchRequisitos() {
  const slug = "pqta-2026-requisitos-erros-e-por-onde-comecar";
  const rows = await fetch(
    `${SB}/rest/v1/blog_templum_posts?slug=eq.${slug}&select=id,content,seo_title,seo_description,tldr,faq,title`,
    { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } },
  ).then((r) => r.json());
  if (!rows?.[0]) throw new Error("requisitos ausente");
  let html = rows[0].content || "";
  html = html.replace(/\u2014/g, ":").replace(/\u2013/g, "-");
  const bridge =
    '<p><strong>Hub atualizado:</strong> critérios, Ranking e níveis do <strong>PQTA 2026</strong> estão em <a href="/ranking-pqta-2026-atualizacao-pontos-iso-cartorios/">PQTA: o que é, Ranking e critérios</a>. Este texto foca checklist, erros de auditoria e por onde começar.</p>\n';
  if (!html.includes("/ranking-pqta-2026-atualizacao-pontos-iso-cartorios/")) {
    html = bridge + html;
  }
  await patchBySlug(slug, {
    content: html,
    revised_at: AGORA,
    updated_at: AGORA,
    seo_title: "PQTA 2026: requisitos, erros e por onde começar",
    seo_description:
      "PQTA 2026: o que o checklist cobra, erros na auditoria, PGR no lugar do PPRA e por onde o cartório começa. Hub Ranking e critérios no link do guia.",
    seo_keywords: [
      "PQTA 2026",
      "requisitos PQTA",
      "checklist PQTA",
      "erros auditoria PQTA",
      "por onde começar PQTA",
    ],
  });
  console.log("requisitos ok bridge+travessao");
}

await publishHub();
await draftCanibais();
await touchRequisitos();
