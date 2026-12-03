import fs from "node:fs";
import path from "node:path";
const SITE = "https://certificacaoiso.com.br";
const DIST = "dist";

// 1) Mapa slug → lastmod, lido do SUPABASE (mesma fonte do build).
// Antes isto lia o frontmatter de src/content/blog/*.md — 1.015 arquivos LEGADOS de antes da
// migração pro Supabase. O lastmod ficava congelado (o /iso-9001/ apontava jan/2025) e não
// refletia nada do conteúdo realmente servido.
// Usa revised_at (revisão curada) || published_at — NÃO updated_at, que o trigger toca em
// qualquer UPDATE e deixaria centenas de posts com o mesmo lastmod.
const SB_URL = process.env.SUPABASE_URL || "https://yfpdrckyuxltvznqfqgh.supabase.co";
const SB_ANON = process.env.SUPABASE_ANON_KEY || "sb_publishable_Yfg9Ts5WRqD4Gc3jeWAS2A_-YWZrtiQ";

const lastmod = {};
try {
  // Paginado com Range (mesmo padrão de src/lib/posts.js): o PostgREST corta em 1000 linhas
  // por default e já são 1.007 posts publicados — sem isto, os últimos ficam sem lastmod.
  const size = 1000;
  for (let from = 0; ; from += size) {
    const r = await fetch(
      `${SB_URL}/rest/v1/blog_templum_posts?status=eq.published&select=slug,published_at,revised_at`,
      { headers: { apikey: SB_ANON, Authorization: `Bearer ${SB_ANON}`, Range: `${from}-${from + size - 1}` } },
    );
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const batch = await r.json();
    for (const p of batch) {
      const d = p.revised_at || p.published_at;
      if (d) lastmod[`/${p.slug}/`] = new Date(d).toISOString().slice(0, 10);
    }
    if (batch.length < size) break;
  }
} catch (e) {
  // Sem lastmod o sitemap continua válido — melhor isso que quebrar o build ou publicar data errada.
  console.warn(`sitemap: falhou ao ler datas do Supabase (${e.message}) — segue sem lastmod`);
}

// 2) Varre o dist e monta o sitemap.
const urls = [];
// Página com meta robots noindex NÃO entra: sitemap é o que pedimos para indexar, e a
// contradição aparece no Search Console como "Enviada e marcada como noindex". Antes a
// regra era uma lista de exceções por caminho (404, admin) e ela já tinha furado —
// /buscar/ (noindex desde sempre) estava no sitemap, e /form/ entrou junto em 18/08/2026.
// Ler o próprio HTML mantém sitemap e robots coerentes sem lista para manter.
const excluidas = [];
function ehNoindex(arquivo) {
  // Só o <head> interessa; ler o post inteiro (até ~200 KB) seria desperdício.
  const fd = fs.openSync(arquivo, "r");
  try {
    const buf = Buffer.alloc(8192);
    const lidos = fs.readSync(fd, buf, 0, 8192, 0);
    const head = buf.toString("utf8", 0, lidos);
    const m = head.match(/<meta[^>]+name=["']robots["'][^>]*>/i);
    return !!m && /noindex/i.test(m[0]);
  } finally {
    fs.closeSync(fd);
  }
}

function walk(dir, base = "") {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) walk(path.join(dir, e.name), base + "/" + e.name);
    else if (e.name === "index.html") {
      let u = (base || "/") + "/";
      u = u.replace(/\/+/g, "/");
      u = u === "//" ? "/" : u;
      if (/\/(404|admin)\//.test(u)) continue;
      if (ehNoindex(path.join(dir, e.name))) { excluidas.push(u); continue; }
      urls.push(u);
    }
  }
}
walk(DIST);

// Slugs com 301 no worker (serpTo): não podem ficar no sitemap mesmo se o HTML
// legado ainda existir no dist. Ex.: /pesquisa-de-satisfacao-cliente/ → pillar.
const REDIRECT_ONLY = new Set([
  "/iso-14001-2/",
  "/iso-14001-os-7-beneficios-da-norma-para-o-seu-negocio/",
  "/iso-14001-gestao-ambiental-que-abre-portas-para-novos-negocios/",
  "/iso-14001-os-maiores-beneficios-de-se-ter-um-processo-padronizado/",
  "/pbqp-h-2018/",
  "/certificacao-iso-27001/",
  "/certificacao-iso-27701/",
  "/certificacao-pbqp-h/",
  "/pesquisa-de-satisfacao-cliente/",
  "/certificacao-iso-9001/",
  "/certificacao-iso-45001/",
  "/analise-de-causa-raiz/",
  "/a-qualificacao-de-fornecedores-segundo-a-iso-90012015/",
  "/migracao-iso-9001-2015-para-2026/",
  "/pqta-saiba-o-passo-a-passo-para-a-conquista-lo/",
  "/pqta-programa-de-qualidade-em-cartorios/",
  "/pqta-2020/",
  "/sassmaq/",
  "/o-que-e-a-certificacao-sassmaq/",
]);
const urlsFiltradas = urls.filter((u) => !REDIRECT_ONLY.has(u));
if (urlsFiltradas.length !== urls.length) {
  console.log(
    "sitemap: fora por redirect 301 →",
    urls.filter((u) => REDIRECT_ONLY.has(u)).sort().join(" "),
  );
}

const urlsFinais = [...new Set(urlsFiltradas)].sort();
const xml =
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  urlsFinais.map((u) => {
    const lm = lastmod[u];
    return `  <url><loc>${SITE}${u}</loc>${lm ? `<lastmod>${lm}</lastmod>` : ""}</url>`;
  }).join("\n") +
  `\n</urlset>\n`;
fs.writeFileSync(path.join(DIST, "sitemap.xml"), xml);
console.log("sitemap.xml:", urlsFinais.length, "URLs ·", Object.keys(lastmod).length, "com lastmod");
if (excluidas.length) console.log("sitemap: fora por noindex →", excluidas.sort().join(" "));
