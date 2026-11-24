import type { LegalDoc } from "@/components/legal/LegalArticle";

/** K0bra shipping information (PT). Matches the store's real shipping options
 *  (standard €4,90 / express €7,90, free over €90) and fulfilment process. */
export const SHIPPING_DOC: LegalDoc = {
  title: "Informação de Envio",
  updated: "Última atualização: 24 de novembro de 2026",
  blocks: [
    {
      p: [
        "Na K0bra, queremos proporcionar uma experiência de envio simples e fiável a adeptos de futebol em todo o mundo.",
      ],
    },
    {
      h: "Tempo de processamento",
      p: [
        "As encomendas são normalmente processadas em 1 a 3 dias úteis após a compra.",
        "Com o envio prioritário (Express), o tempo de processamento desce para 0 dias — a tua encomenda é preparada e expedida no próprio dia útil.",
      ],
    },
    {
      h: "Tempo de entrega",
      p: [
        "O tempo de entrega estimado é normalmente de 2 a 4 semanas, consoante a tua localização e as condições de envio locais.",
      ],
    },
    {
      h: "Custos de envio",
      ul: [
        "Standard — €4,90",
        "Express (prioritário) — €7,90",
        "Envio grátis em encomendas acima de €90",
      ],
    },
    {
      h: "Seguimento da encomenda",
      p: [
        "Todas as encomendas incluem seguimento. Assim que a tua encomenda for expedida, recebes o número de seguimento por email.",
      ],
    },
    {
      h: "Informação importante",
      p: [
        "Em períodos de maior procura, épocas festivas ou lançamentos de produtos, os prazos de envio podem ocasionalmente ser um pouco mais longos.",
        "Se tiveres alguma questão sobre a tua encomenda, contacta-nos a qualquer momento por WhatsApp: +351 923 539 458.",
      ],
    },
  ],
};
