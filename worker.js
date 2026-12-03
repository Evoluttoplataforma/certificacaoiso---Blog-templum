// Worker do blog certificacaoiso.com.br
// Hoje: serve os arquivos estáticos (Astro build em ./dist).
// Futuro: /wp-content/* → R2 (imagens), /api/lead → Supabase + Mailchimp.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // redireciona www → apex
    if (url.hostname.startsWith("www.")) {
      url.hostname = url.hostname.replace(/^www\./, "");
      return Response.redirect(url.toString(), 301);
    }

    // normaliza paths com espaço/%20 (links quebrados de conteúdo migrado)
    const decoded = decodeURIComponent(url.pathname);
    if (/\s/.test(decoded)) {
      url.pathname = decoded.replace(/\s+/g, "").replace(/\/{2,}/g, "/");
      return Response.redirect(url.toString(), 301);
    }

    // /acesso* → proxy p/ o Worker do CMS (path-based, sem precisar de rota/subdomínio).
    // O CMS remove o prefixo /acesso e seus redirects voltam sem ele → re-adicionamos.
    if (url.pathname === "/acesso" || url.pathname.startsWith("/acesso/")) {
      const CMS = "https://cms-blog-templum-certificacaoiso.templum.workers.dev";
      const target = CMS + url.pathname + url.search;
      const resp = await fetch(new Request(target, request), { redirect: "manual" });
      if (resp.status >= 300 && resp.status < 400) {
        const loc = resp.headers.get("location");
        // O CMS responde com os dois formatos: relativo ("/login/") e ABSOLUTO pro
        // próprio workers.dev (é o caso de /acesso → /acesso/). O absoluto passava
        // batido e jogava quem entrava no CMS pra fora de certificacaoiso.com.br,
        // com o host interno exposto na barra. Normaliza os dois em path relativo.
        let path = null;
        if (loc && loc.startsWith("/")) {
          path = loc;
        } else if (loc) {
          try {
            const l = new URL(loc);
            // só reescreve o que aponta pro próprio CMS; redirect pra fora (ex.: auth
            // de terceiro) tem que continuar saindo daqui intacto.
            if (l.host === new URL(CMS).host) path = l.pathname + l.search + l.hash;
          } catch { /* Location malformada → devolve como veio */ }
        }
        if (path !== null) {
          const h = new Headers(resp.headers);
          h.set("location", path.startsWith("/acesso") ? path : "/acesso" + path);
          return new Response(resp.body, { status: resp.status, headers: h });
        }
      }
      return resp;
    }

    // Categorias antigas do WordPress: /category/<slug>/ → /categoria/<slug>/ quando a
    // categoria ainda existe; senão, home.
    //
    // Isto morava no _redirects como duas regras com curinga, e não funcionava: a regra
    // ampla (/category/*) vencia a específica (/category/construcao-civil/*) nas DUAS
    // ordens possíveis — testado em produção —, então toda categoria antiga caía na home.
    // Aqui a precedência é nossa, e vale pras 112 categorias, não só uma. De quebra tira
    // do _redirects as últimas regras com curinga, que são as que contam contra o limite
    // de 100 "dynamic" da Cloudflare (ver o cabeçalho do fim daquele arquivo).
    const cat = url.pathname.match(/^\/category\/([^/]+)(?:\/|$)/);
    if (cat) {
      const target = new URL(url.toString());
      target.pathname = `/categoria/${cat[1]}/`;
      target.search = "";
      const catResp = await env.ASSETS.fetch(new Request(target.toString(), request));
      if (catResp.status === 200) return Response.redirect(target.toString(), 301);
      return Response.redirect(new URL("/", url).toString(), 301);
    }
    if (/^\/category\/?$/.test(url.pathname)) {
      return Response.redirect(new URL("/", url).toString(), 301);
    }

    // Head terms SERP: URL curta ou slug legado → pillar de certificação (301).
    const serpPath = url.pathname.replace(/\/+$/, "") || "/";
    const serpTo = {
      "/iso-14001-2": "/iso-14001/",
      "/iso-14001-os-7-beneficios-da-norma-para-o-seu-negocio": "/vantagens-iso-14001/",
      "/iso-14001-gestao-ambiental-que-abre-portas-para-novos-negocios": "/iso-14001/",
      "/iso-14001-os-maiores-beneficios-de-se-ter-um-processo-padronizado": "/vantagens-iso-14001/",
      "/pbqp-h-2018": "/pbqp-h/",
      "/certificacao-iso-27001": "/certificacao-iso-27001-etapas-prazo-custo/",
      "/certificacao-iso-27701": "/certificacao-iso-27701-etapas-e-requisitos/",
      "/certificacao-pbqp-h": "/como-conseguiur-a-certificacao-do-pbqp-h/",
      "/pesquisa-de-satisfacao-cliente": "/pesquisa-de-satisfacao-do-cliente/",
      "/certificacao-iso-9001": "/passo-a-passo-certificacao-iso-9001/",
      "/certificacao-iso-45001": "/passo-a-passo-certificacao-iso-45001/",
      "/analise-de-causa-raiz": "/analise-de-causa-raiz-o-que-e-e-como-fazer/",
      "/a-qualificacao-de-fornecedores-segundo-a-iso-90012015":
        "/qualificacao-de-fornecedores-iso-9001-2026-requisito-8-4/",
      "/migracao-iso-9001-2015-para-2026":
        "/passo-a-passo-migracao-iso-9001-2015-para-2026/",
      "/pqta-saiba-o-passo-a-passo-para-a-conquista-lo":
        "/ranking-pqta-2026-atualizacao-pontos-iso-cartorios/",
      "/pqta-programa-de-qualidade-em-cartorios":
        "/ranking-pqta-2026-atualizacao-pontos-iso-cartorios/",
      "/pqta-2020": "/ranking-pqta-2026-atualizacao-pontos-iso-cartorios/",
      "/sassmaq": "/o-que-e-sassmaq/",
      "/o-que-e-a-certificacao-sassmaq": "/o-que-e-sassmaq/",
    }[serpPath];
    if (serpTo) {
      const dest = new URL(url.toString());
      dest.pathname = serpTo;
      return Response.redirect(dest.toString(), 301);
    }

    // --- (futuro) imagens dos artigos via R2 ---
    // if (url.pathname.startsWith("/wp-content/") && env.IMAGES) {
    //   const obj = await env.IMAGES.get(url.pathname.replace(/^\//, ""));
    //   if (obj) return new Response(obj.body, {
    //     headers: { "content-type": obj.httpMetadata?.contentType || "image/webp",
    //                "cache-control": "public, max-age=31536000, immutable" },
    //   });
    // }

    // --- (futuro) captura de lead → Supabase + Mailchimp ---
    // if (url.pathname === "/api/lead" && request.method === "POST") { ... }

    let resp = await env.ASSETS.fetch(request);

    // Fallback: imagens antigas do WordPress (/wp-content/uploads/*.jpg|.png|.jpeg|.gif)
    // foram convertidas pra .webp na migração, mas os posts antigos e o índice do
    // Google ainda apontam pra extensão velha, que não existe mais → 404.
    // Diagnóstico da queda de tráfego (ago/2026): isso sozinho respondia por ~14%
    // dos cliques perdidos. 301 pra versão .webp resolve o link quebrado e devolve
    // o sinal de SEO pro Google reindexar a URL certa.
    if (resp.status === 404 && /^\/wp-content\/uploads\/.+\.(jpe?g|png|gif)$/i.test(url.pathname)) {
      const webpUrl = new URL(url.toString());
      webpUrl.pathname = url.pathname.replace(/\.(jpe?g|png|gif)$/i, ".webp");
      const webpResp = await env.ASSETS.fetch(new Request(webpUrl.toString(), request));
      if (webpResp.status === 200) {
        return Response.redirect(webpUrl.toString(), 301);
      }
    }

    // Fallbacks de 404 que dependem de nº de página (não dá pra listar em
    // _redirects, que é 1:1). Mesma varredura de ago/2026 sobre as URLs do
    // Search Console: 19 URLs de comment-page e 6 de índice paginado, juntas
    // ~4.000 impressões/mês jogadas fora em 404.
    if (resp.status === 404) {
      // Paginação de comentários do WordPress: /um-post/comment-page-3/ → /um-post/
      // Só redireciona se o post pai existir, pra não trocar 404 por 404.
      const cp = url.pathname.match(/^(\/.+?)\/comment-page-\d+\/?$/);
      if (cp) {
        const parent = new URL(url.toString());
        parent.pathname = `${cp[1]}/`;
        parent.search = "";
        const parentResp = await env.ASSETS.fetch(new Request(parent.toString(), request));
        if (parentResp.status === 200) {
          return Response.redirect(parent.toString(), 301);
        }
      }

      // Índice paginado do blog no WordPress: /blog/ e /blog/page/12/ → raiz,
      // que hoje é o próprio índice do blog.
      if (/^\/blog(\/page\/\d+)?\/?$/.test(url.pathname)) {
        return Response.redirect(new URL("/", url).toString(), 301);
      }

      // Categoria antiga fora de /categoria/: /construcao-civil/ e /construcao-civil/page/4/
      if (/^\/construcao-civil(\/page\/\d+)?\/?$/.test(url.pathname)) {
        return Response.redirect(new URL("/categoria/construcao-civil/", url).toString(), 301);
      }

      // Iscas descontinuadas (19/08/2026). As 23 que existiam têm regra 1:1 no
      // _redirects, com a norma na querystring. Esta é a rede: isca criada no CMS
      // depois disso e depois removida cairia em 404 sem ninguém notar, e é
      // justamente uma URL que recebe tráfego de e-mail e link antigo.
      const isca = url.pathname.match(/^\/presentes\/([^/]*)\/?$/);
      if (isca) {
        const alvo = new URL("/form/", url);
        alvo.search = `utm_source=blog&utm_medium=isca-301&utm_campaign=${encodeURIComponent(isca[1] || "presentes")}`;
        return Response.redirect(alvo.toString(), 301);
      }
    }

    // tudo o mais = estático
    return resp;
  },
};
