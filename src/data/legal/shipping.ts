import type { LegalDoc, LegalDocByLocale } from "@/components/legal/LegalArticle";

/** K0bra shipping information, per locale. Matches the real shipping options
 *  (standard €4,90 / express €7,90, free over €90; worldwide, import duties
 *  outside the EU paid by the recipient). ES/FR fall back to EN. */
const en: LegalDoc = {
  title: "Shipping Information",
  updated: "Last updated: 25 November 2026",
  blocks: [
    { p: ["At K0bra, we aim to provide a smooth and reliable shipping experience for football fans worldwide."] },
    {
      h: "Processing time",
      p: [
        "Orders are usually processed within 1 to 3 business days after purchase.",
        "With priority (Express) shipping, the processing time drops to 0 days — your order is prepared and dispatched the same business day.",
      ],
    },
    {
      h: "Delivery time",
      p: ["Estimated delivery time is typically 2 to 4 weeks, depending on your location and local shipping conditions."],
    },
    {
      h: "Shipping costs",
      ul: ["Standard — €4.90", "Express (priority) — €7.90", "Free shipping on orders over €90"],
    },
    {
      h: "Customs, duties and taxes",
      p: [
        "We ship worldwide. Orders delivered outside the European Union may be subject to import duties, taxes and customs fees charged by the destination country. These are not included in the price or shipping cost, are set by your local customs authority, and are payable by the recipient on delivery.",
      ],
    },
    {
      h: "Order tracking",
      p: ["All orders include tracking. Once your order has been shipped, you will receive a tracking number by email."],
    },
    {
      h: "Important information",
      p: [
        "During busy periods, holidays or product launches, shipping times may occasionally be slightly longer.",
        "If you have any questions about your order, contact us any time on WhatsApp: +351 923 539 458.",
      ],
    },
  ],
};

const pt: LegalDoc = {
  title: "Informação de Envio",
  updated: "Última atualização: 25 de novembro de 2026",
  blocks: [
    { p: ["Na K0bra, queremos proporcionar uma experiência de envio simples e fiável a adeptos de futebol em todo o mundo."] },
    {
      h: "Tempo de processamento",
      p: [
        "As encomendas são normalmente processadas em 1 a 3 dias úteis após a compra.",
        "Com o envio prioritário (Express), o tempo de processamento desce para 0 dias — a tua encomenda é preparada e expedida no próprio dia útil.",
      ],
    },
    {
      h: "Tempo de entrega",
      p: ["O tempo de entrega estimado é normalmente de 2 a 4 semanas, consoante a tua localização e as condições de envio locais."],
    },
    {
      h: "Custos de envio",
      ul: ["Standard — €4,90", "Express (prioritário) — €7,90", "Envio grátis em encomendas acima de €90"],
    },
    {
      h: "Alfândega, impostos e taxas",
      p: [
        "Enviamos para todo o mundo. Encomendas entregues fora da União Europeia podem estar sujeitas a direitos de importação, impostos e taxas alfandegárias cobrados pelo país de destino. Não estão incluídos no preço nem nos portes, são definidos pela alfândega local e são pagos pelo destinatário na entrega.",
      ],
    },
    {
      h: "Seguimento da encomenda",
      p: ["Todas as encomendas incluem seguimento. Assim que a tua encomenda for expedida, recebes o número de seguimento por email."],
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

export const SHIPPING_DOC: LegalDocByLocale = { en, pt };
