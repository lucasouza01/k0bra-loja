import type { LegalDoc, LegalDocByLocale } from "@/components/legal/LegalArticle";

/** K0bra returns & refunds policy, per locale. 30-day window; personalised
 *  shirts excluded; refunds to the original payment method. ES/FR fall back to EN. */
const en: LegalDoc = {
  title: "Returns & Refunds",
  updated: "Last updated: 25 November 2026",
  blocks: [
    { p: ["We have a 30-day return policy — you have 30 days after receiving your item to request a return."] },
    {
      h: "Conditions for a return",
      p: [
        "To be eligible for a return, your item must be in the same condition you received it: unworn or unused, with tags, and in its original packaging. You will also need the receipt or proof of purchase.",
      ],
    },
    {
      h: "How to start a return",
      p: [
        "To start a return, contact us on WhatsApp: +351 923 539 458.",
        "Items sent back to us without first requesting a return will not be accepted.",
      ],
    },
    {
      h: "Return costs",
      p: [
        "Customers are responsible for any costs incurred when returning an item, including shipping charges and any fees charged by customs or the shipping carrier.",
      ],
    },
    {
      h: "Personalised items",
      p: [
        "You can't return a jersey personalised with your own chosen name and number.",
        "You can always contact us with any return question on WhatsApp: +351 923 539 458.",
      ],
    },
    {
      h: "Damages and issues",
      p: [
        "Please inspect your order upon reception and contact us immediately if the item is defective, damaged, or if you receive the wrong item, so that we can evaluate the issue and make it right.",
      ],
    },
    {
      h: "Refunds",
      p: [
        "We will notify you once we've received and inspected your return, and let you know whether the refund was approved. If approved, you'll be automatically refunded to your original payment method within 10 business days. Remember it can take some time for your bank or card issuer to process and post the refund.",
        "If more than 15 business days have passed since your return was approved, contact us on WhatsApp: +351 923 539 458.",
      ],
    },
    {
      h: "Consumer rights",
      p: ["This policy does not affect your statutory consumer rights, including the right of withdrawal under applicable law."],
    },
  ],
};

const pt: LegalDoc = {
  title: "Devoluções e Reembolsos",
  updated: "Última atualização: 25 de novembro de 2026",
  blocks: [
    { p: ["Temos uma política de devoluções de 30 dias — ou seja, tens 30 dias após receberes o artigo para solicitar a devolução."] },
    {
      h: "Condições para devolver",
      p: [
        "Para ser elegível para devolução, o artigo tem de estar no mesmo estado em que o recebeste: não usado, com as etiquetas e na embalagem original. Precisas também do recibo ou comprovativo de compra.",
      ],
    },
    {
      h: "Como iniciar uma devolução",
      p: [
        "Para iniciar uma devolução, contacta-nos por WhatsApp: +351 923 539 458.",
        "Artigos enviados de volta sem terem sido solicitados previamente não serão aceites.",
      ],
    },
    {
      h: "Custos de devolução",
      p: [
        "O cliente é responsável por todos os custos associados à devolução de um artigo, incluindo portes de envio e eventuais taxas cobradas pela alfândega ou pela transportadora.",
      ],
    },
    {
      h: "Artigos personalizados",
      p: [
        "Não é possível devolver uma camisola personalizada com nome e número à tua escolha.",
        "Podes sempre contactar-nos para qualquer questão sobre devoluções por WhatsApp: +351 923 539 458.",
      ],
    },
    {
      h: "Danos e problemas",
      p: [
        "Inspeciona a tua encomenda assim que a receberes e contacta-nos imediatamente se o artigo estiver defeituoso, danificado, ou se receberes o artigo errado, para que possamos avaliar o problema e resolvê-lo.",
      ],
    },
    {
      h: "Reembolsos",
      p: [
        "Avisamos-te assim que recebermos e inspecionarmos a tua devolução, e informamos-te se o reembolso foi aprovado. Se for aprovado, serás reembolsado automaticamente no método de pagamento original no prazo de 10 dias úteis. Lembra-te que o teu banco ou emissor do cartão também pode demorar algum tempo a processar e lançar o reembolso.",
        "Se passarem mais de 15 dias úteis desde a aprovação da devolução, contacta-nos por WhatsApp: +351 923 539 458.",
      ],
    },
    {
      h: "Direitos do consumidor",
      p: ["Esta política não afeta os teus direitos legais enquanto consumidor, incluindo o direito de livre resolução previsto na lei aplicável."],
    },
  ],
};

export const RETURNS_DOC: LegalDocByLocale = { en, pt };
