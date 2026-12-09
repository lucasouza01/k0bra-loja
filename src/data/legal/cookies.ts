import type { LegalDoc, LegalDocByLocale } from "@/components/legal/LegalArticle";

/** K0bra cookie policy, per locale. ES/FR fall back to EN. */
const en: LegalDoc = {
  title: "Cookie Policy",
  updated: "Last updated: 9 December 2026",
  blocks: [
    {
      p: [
        "This Cookie Policy explains what cookies are, how K0bra uses them and how you can manage them. Alongside cookies we also use similar technologies, such as your browser's local storage. In this document we refer to all of these as \"cookies\".",
      ],
    },
    {
      h: "What are cookies",
      p: [
        "Cookies are small text files stored on your device when you visit a website. They help the site work, remember your preferences and let us understand how the store is used.",
      ],
    },
    {
      h: "Cookies we use",
      p: ["We use cookies for three purposes:"],
      ul: [
        "Essential — needed for the store to work: keeping you signed in, saving your cart and remembering your theme (light/dark). Without these, parts of the store don't work, so they don't depend on consent.",
        "Measurement (first-party analytics) — a first-party audience measurement, with a random per-browser identifier, to count visits and understand the journey across pages, without identifying you personally. We also estimate the country from the IP address.",
        "Marketing and advertising — if we use advertising tools (for example Meta, Google or TikTok) or social-media analytics (Metricool), these may set cookies or pixels to measure visits and personalise ads. They are only loaded with your consent.",
      ],
    },
    {
      h: "How to manage cookies",
      p: [
        "You can accept or reject non-essential cookies in the store's consent banner, where available. You can also block or delete cookies at any time through your browser settings — note that if you block essential cookies, some features (like the cart or your account session) may stop working.",
        "Most browsers let you see which cookies are stored and delete them individually, or block cookies from specific sites or from all sites.",
      ],
    },
    {
      h: "Changes to this policy",
      p: [
        "We may update this Cookie Policy from time to time, to reflect changes in the technologies we use or for legal reasons. We will post the revised version on this page and update the \"Last updated\" date.",
      ],
    },
    {
      h: "Contact",
      p: ["For any question about our use of cookies, contact us on WhatsApp: +351 923 539 458."],
    },
  ],
};

const pt: LegalDoc = {
  title: "Política de Cookies",
  updated: "Última atualização: 9 de dezembro de 2026",
  blocks: [
    {
      p: [
        "Esta Política de Cookies explica o que são cookies, como a K0bra os utiliza e como podes geri-los. Em conjunto com cookies, usamos também tecnologias semelhantes, como o armazenamento local do teu navegador (local storage). Neste documento, chamamos \"cookies\" a todas estas tecnologias.",
      ],
    },
    {
      h: "O que são cookies",
      p: [
        "Cookies são pequenos ficheiros de texto guardados no teu dispositivo quando visitas um site. Servem para o site funcionar, para lembrar as tuas preferências e para percebermos como a loja é usada.",
      ],
    },
    {
      h: "Cookies que utilizamos",
      p: ["Usamos cookies para três finalidades:"],
      ul: [
        "Essenciais — necessários para a loja funcionar: manter a tua sessão de conta iniciada, guardar o conteúdo do cesto e lembrar a tua preferência de tema (claro/escuro). Sem estes, partes da loja não funcionam, por isso não dependem de consentimento.",
        "Medição (analítica própria) — uma medição de audiência first-party, com um identificador aleatório por navegador, para contar visitas e perceber o percurso pelas páginas, sem te identificar pessoalmente. Estimamos também o país a partir do endereço IP.",
        "Marketing e anúncios — quando utilizarmos ferramentas de publicidade (por exemplo Meta, Google ou TikTok) ou de análise de redes sociais (Metricool), estas poderão colocar cookies ou pixels para medir visitas e personalizar anúncios. Só são carregadas com o teu consentimento.",
      ],
    },
    {
      h: "Como gerir os cookies",
      p: [
        "Podes aceitar ou recusar os cookies não essenciais no painel de consentimento da loja, quando disponível. Podes também bloquear ou apagar cookies a qualquer momento através das definições do teu navegador — tem em conta que, se bloqueares cookies essenciais, algumas funcionalidades da loja (como o cesto ou a sessão da conta) podem deixar de funcionar.",
        "A maioria dos navegadores permite ver que cookies estão guardados e apagá-los individualmente, ou bloquear cookies de sites específicos ou de todos os sites.",
      ],
    },
    {
      h: "Alterações a esta política",
      p: [
        "Podemos atualizar esta Política de Cookies periodicamente, para refletir mudanças nas tecnologias que usamos ou por motivos legais. Publicaremos a versão revista nesta página e atualizaremos a data de \"Última atualização\".",
      ],
    },
    {
      h: "Contacto",
      p: ["Para qualquer questão sobre a utilização de cookies, contacta-nos por WhatsApp: +351 923 539 458."],
    },
  ],
};

export const COOKIES_DOC: LegalDocByLocale = { en, pt };
