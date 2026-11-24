import type { LegalDoc } from "@/components/legal/LegalArticle";

/** K0bra returns & refunds policy (PT). 30-day window (exceeds the EU 14-day
 *  minimum); personalised shirts are excluded, matching the store's name/number
 *  personalisation. Refunds go back to the original payment method (Revolut). */
export const RETURNS_DOC: LegalDoc = {
  title: "Devoluções e Reembolsos",
  updated: "Última atualização: 24 de novembro de 2026",
  blocks: [
    {
      p: [
        "Temos uma política de devoluções de 30 dias — ou seja, tens 30 dias após receberes o artigo para solicitar a devolução.",
      ],
    },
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
      p: [
        "Esta política não afeta os teus direitos legais enquanto consumidor, incluindo o direito de livre resolução previsto na lei aplicável.",
      ],
    },
  ],
};
