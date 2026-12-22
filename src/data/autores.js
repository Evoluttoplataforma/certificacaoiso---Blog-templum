// Autores com página própria em /autor/<slug>/. A chave é o author_name gravado no post.
export const AUTORES = {
  "Daniela Albuquerque": {
    slug: "daniela-albuquerque",
    nome: "Daniela Albuquerque",
    cargo: "Diretora técnica e sócia da Templum",
    foto: "/assets/autores/daniela-albuquerque.webp",
    bio: [
      "Daniela Albuquerque trabalha há mais de 20 anos com sistemas de gestão. Na Templum, responde pela qualidade e pelo método de todas as implementações e supervisiona o trabalho das consultoras que conduzem os projetos.",
      "Também apresenta as lives da Templum sobre a ISO 9001:2026. No blog, escreve sobre a aplicação das normas na rotina das empresas.",
    ],
    credenciais: [
      "Auditora líder em ISO 9001, ISO 14001 e ISO 45001",
      "Implementadora líder em ISO 27001 e ISO 27701",
      "Integrante do ABNT/CB-25, o comitê brasileiro da qualidade",
      "Mais de 20 anos de atuação com sistemas de gestão",
    ],
    normas: ["ISO 9001", "ISO 14001", "ISO 45001", "ISO 27001", "ISO 27701"],
    linkedin: "https://www.linkedin.com/in/danialboliveira/",
  },
};

export const autorDe = (nome) => AUTORES[nome] || null;

const SITE = "https://certificacaoiso.com.br";
export const autorUrl = (a) => `/autor/${a.slug}/`;
export const autorSchema = (a) => ({
  "@type": "Person",
  "@id": `${SITE}${autorUrl(a)}#person`,
  name: a.nome,
  jobTitle: a.cargo,
  url: `${SITE}${autorUrl(a)}`,
  image: `${SITE}${a.foto}`,
  worksFor: { "@id": `${SITE}/#organization` },
  knowsAbout: a.normas,
  sameAs: [a.linkedin].filter(Boolean),
});
