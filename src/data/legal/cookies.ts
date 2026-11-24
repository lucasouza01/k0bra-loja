import type { LegalDoc } from "@/components/legal/LegalArticle";

/** K0bra cookie policy (PT). Describes what the store actually uses: essential
 *  session/cart/theme storage, first-party analytics, and consent-gated
 *  marketing pixels (when enabled). */
export const COOKIES_DOC: LegalDoc = {
  title: "Política de Cookies",
  updated: "Última atualização: 24 de novembro de 2026",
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
        "Medição (analítica própria) — usamos uma medição de audiência first-party, com um identificador aleatório por navegador, para contar visitas e perceber o percurso pelas páginas, sem te identificar pessoalmente. Estimamos também o país a partir do endereço IP.",
        "Marketing e anúncios — quando utilizarmos ferramentas de publicidade (por exemplo Meta, Google ou TikTok), estas poderão colocar cookies ou pixels para medir e personalizar anúncios. Estes só são carregados com o teu consentimento.",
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
      p: [
        "Para qualquer questão sobre a utilização de cookies, contacta-nos por WhatsApp: +351 923 539 458.",
      ],
    },
  ],
};
