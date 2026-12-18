import type { LegalDoc, LegalDocByLocale } from "@/components/legal/LegalArticle";

/** K0bra terms & conditions, per locale. Standard e-commerce terms for the
 *  store (original designs, no official licensing claims). Not legal advice;
 *  have it reviewed. ES/FR fall back to EN. */
const en: LegalDoc = {
  title: "Terms & Conditions",
  updated: "Last updated: 18 December 2026",
  blocks: [
    {
      p: [
        "These Terms & Conditions govern your use of the K0bra store and your purchases from us. By using the store or placing an order, you agree to these terms. If you do not agree, please do not use the store.",
      ],
    },
    {
      h: "About our products",
      p: [
        "K0bra designs and sells original football jerseys and related apparel. Our designs are our own; we make no claim of official licensing, endorsement or affiliation with any club, national team, federation, brand or player. Product photos and descriptions are provided in good faith; slight variations in colour or detail may occur.",
      ],
    },
    {
      h: "Orders and prices",
      p: [
        "All prices are shown in euros (€) and include applicable taxes unless stated otherwise. Shipping costs are shown at checkout before you pay. We may correct obvious pricing or description errors, and we may refuse or cancel an order (for example in cases of suspected fraud, stock issues or a pricing error), refunding any amount paid.",
      ],
    },
    {
      h: "Payment",
      p: [
        "Payments are processed securely by our payment provider, Revolut. Your order is confirmed once payment has been received; until then it remains pending and no goods are reserved beyond our normal stock handling.",
      ],
    },
    {
      h: "Personalisation",
      p: [
        "Some items can be personalised with a printed name and number. Personalised items are made to your specification and, for that reason, cannot be returned or exchanged except where they are defective or incorrect. You are responsible for the accuracy of the name and number you provide.",
      ],
    },
    {
      h: "Shipping, returns and refunds",
      p: [
        "Shipping times and costs are described in our Shipping Information page, and returns and refunds in our Returns & Refunds page. Those policies form part of these terms.",
      ],
    },
    {
      h: "Accounts",
      p: [
        "If you create an account, you are responsible for keeping your login details safe and for activity under your account. Tell us immediately if you believe your account has been compromised.",
      ],
    },
    {
      h: "Intellectual property",
      p: [
        "All content on the store — including our designs, graphics, text and the K0bra name — belongs to us or our licensors and may not be copied or used without our permission.",
      ],
    },
    {
      h: "YouTube",
      p: [
        "We publish videos of our products on our YouTube channel, uploaded from our store's admin panel through YouTube API Services. When you watch or interact with our videos on YouTube, you agree to be bound by the YouTube Terms of Service: https://www.youtube.com/t/terms. See our Privacy Policy and the Google Privacy Policy (https://policies.google.com/privacy) for how data is handled.",
      ],
    },
    {
      h: "Limitation of liability",
      p: [
        "To the extent permitted by law, we are not liable for indirect or consequential losses arising from your use of the store. Nothing in these terms limits your statutory consumer rights.",
      ],
    },
    {
      h: "Governing law",
      p: [
        "These terms are governed by the law of Portugal, without affecting mandatory consumer protection rules that may apply where you live.",
      ],
    },
    {
      h: "Changes and contact",
      p: [
        "We may update these terms from time to time; the version published on this page applies to your order at the time you place it. For any question, contact K0bra (NIF 506686582), Lisbon, 1170-300, Portugal, on WhatsApp: +351 923 539 458.",
      ],
    },
  ],
};

const pt: LegalDoc = {
  title: "Termos e Condições",
  updated: "Última atualização: 18 de dezembro de 2026",
  blocks: [
    {
      p: [
        "Estes Termos e Condições regem a utilização da loja K0bra e as tuas compras connosco. Ao usar a loja ou fazer uma encomenda, aceitas estes termos. Se não concordares, não utilizes a loja.",
      ],
    },
    {
      h: "Sobre os nossos produtos",
      p: [
        "A K0bra cria e vende camisolas de futebol originais e vestuário relacionado. Os nossos designs são próprios; não reivindicamos qualquer licenciamento oficial, patrocínio ou ligação a clubes, seleções, federações, marcas ou jogadores. As fotos e descrições são fornecidas de boa-fé; podem ocorrer ligeiras variações de cor ou pormenor.",
      ],
    },
    {
      h: "Encomendas e preços",
      p: [
        "Todos os preços são apresentados em euros (€) e incluem os impostos aplicáveis, salvo indicação em contrário. Os custos de envio são mostrados no checkout antes de pagares. Podemos corrigir erros evidentes de preço ou descrição e podemos recusar ou cancelar uma encomenda (por exemplo, em caso de suspeita de fraude, problemas de stock ou erro de preço), reembolsando qualquer valor pago.",
      ],
    },
    {
      h: "Pagamento",
      p: [
        "Os pagamentos são processados de forma segura pelo nosso fornecedor de pagamentos, a Revolut. A tua encomenda é confirmada assim que o pagamento for recebido; até lá fica pendente.",
      ],
    },
    {
      h: "Personalização",
      p: [
        "Alguns artigos podem ser personalizados com nome e número impressos. Os artigos personalizados são feitos à tua medida e, por esse motivo, não podem ser devolvidos ou trocados, exceto se estiverem defeituosos ou incorretos. És responsável pela exatidão do nome e número que indicas.",
      ],
    },
    {
      h: "Envios, devoluções e reembolsos",
      p: [
        "Os prazos e custos de envio estão descritos na página de Informação de Envio, e as devoluções e reembolsos na página de Devoluções e Reembolsos. Essas políticas fazem parte destes termos.",
      ],
    },
    {
      h: "Contas",
      p: [
        "Se criares uma conta, és responsável por manter os teus dados de acesso seguros e pela atividade na tua conta. Avisa-nos de imediato se achares que a tua conta foi comprometida.",
      ],
    },
    {
      h: "Propriedade intelectual",
      p: [
        "Todo o conteúdo da loja — incluindo os nossos designs, gráficos, textos e o nome K0bra — pertence-nos ou aos nossos licenciadores e não pode ser copiado ou usado sem a nossa autorização.",
      ],
    },
    {
      h: "YouTube",
      p: [
        "Publicamos vídeos dos nossos produtos no nosso canal do YouTube, enviados a partir do painel de administração da loja através dos Serviços de API do YouTube. Ao veres ou interagires com os nossos vídeos no YouTube, aceitas ficar sujeito aos Termos de Serviço do YouTube: https://www.youtube.com/t/terms. Vê a nossa Política de Privacidade e a Política de Privacidade da Google (https://policies.google.com/privacy) para saber como os dados são tratados.",
      ],
    },
    {
      h: "Limitação de responsabilidade",
      p: [
        "Na medida permitida por lei, não somos responsáveis por perdas indiretas ou consequentes decorrentes da utilização da loja. Nada nestes termos limita os teus direitos legais enquanto consumidor.",
      ],
    },
    {
      h: "Lei aplicável",
      p: [
        "Estes termos são regidos pela lei portuguesa, sem prejuízo das normas imperativas de proteção do consumidor aplicáveis no país onde vives.",
      ],
    },
    {
      h: "Alterações e contacto",
      p: [
        "Podemos atualizar estes termos periodicamente; a versão publicada nesta página aplica-se à tua encomenda no momento em que a fazes. Para qualquer questão, contacta a K0bra (NIF 506686582), Lisboa, 1170-300, Portugal, por WhatsApp: +351 923 539 458.",
      ],
    },
  ],
};

export const TERMS_DOC: LegalDocByLocale = { en, pt };
