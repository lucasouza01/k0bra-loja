import type { LegalDoc, LegalDocByLocale } from "@/components/legal/LegalArticle";

/**
 * K0bra privacy policy, per locale. Adapted to the store's real stack — a custom
 * Next.js shop (not Shopify): hosting on Vercel, database on Neon (PostgreSQL),
 * payments via Revolut, transactional email via Resend, and first-party
 * analytics. Not legal advice; have it reviewed. ES/FR fall back to EN.
 */
const en: LegalDoc = {
  title: "Privacy Policy",
  updated: "Last updated: 18 December 2026",
  blocks: [
    {
      p: [
        "This Privacy Policy describes how K0bra (the \"Site\", \"we\" or \"our\") collects, uses and discloses your personal information when you visit the store, use our services, make a purchase or communicate with us (together, the \"Services\"). For the purposes of this policy, \"you\" means the person using the Services, whether a customer, visitor or other individual whose data we process.",
        "Please read this Privacy Policy carefully.",
      ],
    },
    {
      h: "Changes to this policy",
      p: [
        "We may update this Privacy Policy from time to time to reflect changes in our practices or for operational, legal or regulatory reasons. We will post the revised version on this page and update the \"Last updated\" date.",
      ],
    },
    { h: "Information we collect", p: ["The information we collect depends on how you interact with us."] },
    {
      h: "Information you give us directly",
      p: ["This may include:"],
      ul: [
        "Contact details — name, address, phone number and email.",
        "Order information — name, billing and shipping address, email, phone and payment confirmation.",
        "Account information — username, password (stored encrypted) and information used for account security.",
        "Customer support — the information you choose to include in messages you send us.",
      ],
    },
    {
      h: "Information we collect about your usage",
      p: [
        "We automatically collect some information about your interaction with the Services (\"Usage Data\") using cookies and similar technologies. Usage Data may include device and browser information, your IP address and how you navigate the store. We use a first-party audience measurement, with a random per-browser identifier, to understand how many people visit and which pages they view — without identifying you personally — and we estimate the country from the IP address.",
      ],
    },
    {
      h: "Information from third parties",
      p: ["We may receive information about you from providers that work on our behalf, namely:"],
      ul: [
        "Revolut — our payment processor, which collects payment data (e.g. card and billing address) to process your purchase. Card data is handled by Revolut; we do not store full card details.",
        "Vercel — store hosting.",
        "Neon — the database where orders and accounts are stored.",
        "Resend — delivery of transactional emails (confirmation, shipping, etc.).",
      ],
    },
    {
      h: "How we use your information",
      ul: [
        "Providing products and services — processing payments and orders, managing your account, arranging shipping, handling returns and exchanges, and sending notifications about your account and purchases (to perform our contract with you).",
        "Marketing and advertising — sending promotional emails and showing you relevant content. For EEA residents, the legal basis is our legitimate interest in selling our products — Art. 6(1)(f) GDPR.",
        "Security and fraud prevention — detecting and investigating fraudulent, illegal or malicious activity. Legal basis: legitimate interest in keeping the store secure — Art. 6(1)(f) GDPR.",
        "Communication and improvement — providing customer support and improving the Services. Legal basis: legitimate interest in being responsive and maintaining our relationship with you — Art. 6(1)(f) GDPR.",
      ],
    },
    {
      h: "Cookies",
      p: ["K0bra uses cookies and similar technologies (including your browser's local storage) for three purposes:"],
      ul: [
        "Essential — keeping you signed in, saving your cart and remembering your theme (light/dark). The store doesn't work properly without these, so they don't depend on consent.",
        "Measurement (first-party analytics) — a random per-browser identifier to count visits and understand the journey across pages, without identifying you; plus country estimation from the IP.",
        "Marketing and advertising — if we use advertising tools (for example Meta, Google or TikTok), these may set cookies or pixels to measure and personalise ads. They are only loaded with your consent.",
      ],
    },
    {
      h: "How we disclose your information",
      p: ["We may disclose personal information to third parties, for example:"],
      ul: [
        "To providers that perform services on our behalf (hosting, payment processing, shipping, customer support, data analytics).",
        "To business and marketing partners, who will use the information under their own privacy notices, with your consent where applicable.",
        "When you ask or allow us to share certain information with third parties (for example to ship you products).",
        "In connection with a corporate transaction (merger, insolvency), to comply with legal obligations, enforce applicable terms, and protect our rights and those of others.",
      ],
    },
    {
      h: "YouTube API Services",
      p: [
        "K0bra uses YouTube API Services. Our store's private admin panel uses them only to upload our own short videos to our own YouTube channel and to read that channel's name. Customers and visitors never sign in with Google or YouTube on our store, and we do not access, collect, store or share any YouTube or Google data about you.",
        "For the store owner's own account we keep only the channel's name and ID, an encrypted access token used solely to upload our videos, and the IDs of the videos we upload (to show their status in our admin panel). They are deleted, and the access is revoked at Google, when the account is disconnected in our admin panel. Access can also be revoked at any time on the Google security settings page: https://myaccount.google.com/permissions",
        "By watching or interacting with our videos on YouTube you are bound by the YouTube Terms of Service (https://www.youtube.com/t/terms). Google's handling of data is described in the Google Privacy Policy: https://policies.google.com/privacy",
      ],
    },
    {
      h: "Third-party sites and links",
      p: [
        "The store may link to third-party websites. If you follow those links, you should review their privacy policies and terms. We are not responsible for the privacy or content of sites we don't control.",
      ],
    },
    {
      h: "Children's data",
      p: [
        "The Services are not intended for children and we do not knowingly collect children's personal data. If you are a parent or guardian of a child who has given us data, contact us to have it deleted. We have no knowledge of \"selling\" or \"sharing\" the data of anyone under 16.",
      ],
    },
    {
      h: "Security and retention",
      p: [
        "No security measure is perfect and we cannot guarantee absolute security. Passwords are stored encrypted and payments go through an external processor (Revolut). We keep your data for as long as needed to manage your account, provide the Services, comply with legal obligations (e.g. tax and accounting) and resolve disputes.",
      ],
    },
    {
      h: "Your rights",
      p: ["Depending on where you live, you may have some or all of the following rights:"],
      ul: [
        "Access — request access to the data we hold about you.",
        "Deletion — request that we delete your data.",
        "Correction — request that we correct inaccurate data.",
        "Portability — receive a copy of your data and ask us to transfer it to a third party, in certain cases.",
        "Objection to marketing / targeted advertising — ask us not to use your data for direct marketing or targeted advertising.",
        "Restriction and withdrawal of consent — ask us to limit processing, or withdraw consent where processing relies on it.",
        "Managing communications — unsubscribe from promotional emails at any time via the \"unsubscribe\" link in our emails.",
      ],
    },
    {
      p: [
        "To exercise any of these rights, contact us using the details below. We will not discriminate against you for exercising your rights. We may need to confirm your identity before responding.",
      ],
    },
    {
      h: "Complaints",
      p: [
        "If you have a complaint about how we handle your data, contact us. If you are not satisfied with our response, you may lodge a complaint with the data protection authority in your country — in Portugal, the CNPD (cnpd.pt). In the EEA, the list of authorities is at edpb.europa.eu/about-edpb/about-edpb/members.",
      ],
    },
    {
      h: "International users",
      p: [
        "Your data may be transferred, stored and processed outside the country where you live, including by service providers. When we transfer data outside the EEA, we rely on recognised mechanisms such as the European Commission's Standard Contractual Clauses, unless the transfer is to a country with an adequate level of protection.",
      ],
    },
    {
      h: "Contact and data controller",
      p: [
        "K0bra (NIF 506686582), based in Lisbon, 1170-300, Portugal, is the controller of your personal data. For questions about this policy or to exercise your rights, contact us on WhatsApp: +351 923 539 458.",
      ],
    },
  ],
};

const pt: LegalDoc = {
  title: "Política de Privacidade",
  updated: "Última atualização: 18 de dezembro de 2026",
  blocks: [
    {
      p: [
        "Esta Política de Privacidade descreve como a K0bra (o \"Site\", \"nós\" ou \"nosso\") recolhe, usa e divulga os teus dados pessoais quando visitas a loja, usas os nossos serviços, fazes uma compra ou comunicas connosco (em conjunto, os \"Serviços\"). Para efeitos desta política, \"tu\" significa a pessoa que usa os Serviços, seja cliente, visitante do site ou outra pessoa cujos dados tratamos.",
        "Lê esta Política de Privacidade com atenção.",
      ],
    },
    {
      h: "Alterações a esta política",
      p: [
        "Podemos atualizar esta Política de Privacidade periodicamente, para refletir mudanças nas nossas práticas ou por motivos operacionais, legais ou regulatórios. Publicaremos a versão revista nesta página e atualizaremos a data de \"Última atualização\".",
      ],
    },
    { h: "Dados que recolhemos", p: ["Os dados que recolhemos variam consoante a forma como interages connosco."] },
    {
      h: "Dados que nos forneces diretamente",
      p: ["Podem incluir:"],
      ul: [
        "Dados de contacto — nome, morada, telefone e email.",
        "Dados de encomenda — nome, morada de faturação e de envio, email, telefone e confirmação de pagamento.",
        "Dados de conta — nome de utilizador, palavra-passe (guardada de forma cifrada) e informação usada para segurança da conta.",
        "Apoio ao cliente — a informação que escolhes incluir nas mensagens que nos envias.",
      ],
    },
    {
      h: "Dados que recolhemos sobre a tua utilização",
      p: [
        "Recolhemos automaticamente alguma informação sobre a tua interação com os Serviços (\"Dados de Utilização\"), usando cookies e tecnologias semelhantes. Os Dados de Utilização podem incluir informação sobre o dispositivo e o navegador, o endereço IP e a forma como navegas na loja. Usamos uma medição de audiência própria (first-party), com um identificador aleatório por navegador, para perceber quantas pessoas visitam a loja e em que páginas — sem te identificar pessoalmente — e estimamos o país a partir do endereço IP.",
      ],
    },
    {
      h: "Dados obtidos de terceiros",
      p: ["Podemos receber dados sobre ti de fornecedores que nos prestam serviços, nomeadamente:"],
      ul: [
        "Revolut — o nosso processador de pagamentos, que recolhe os dados de pagamento (por ex. cartão e morada de faturação) para processar a tua compra. Os dados do cartão são tratados pela Revolut; nós não guardamos os dados completos do cartão.",
        "Vercel — alojamento da loja.",
        "Neon — base de dados onde ficam guardadas as encomendas e contas.",
        "Resend — envio dos emails transacionais (confirmação, envio, etc.).",
      ],
    },
    {
      h: "Como usamos os teus dados",
      ul: [
        "Fornecer produtos e serviços — processar pagamentos e encomendas, gerir a tua conta, organizar o envio, tratar trocas e devoluções e enviar notificações relacionadas com a tua conta e compras (execução do contrato contigo).",
        "Marketing e publicidade — enviar comunicações promocionais por email e mostrar conteúdos relevantes. Para residentes no EEE, a base legal é o nosso interesse legítimo em vender os nossos produtos — Art. 6.º (1) (f) do RGPD.",
        "Segurança e prevenção de fraude — detetar e investigar atividade fraudulenta, ilegal ou maliciosa. Base legal: interesse legítimo em manter a loja segura — Art. 6.º (1) (f) do RGPD.",
        "Comunicação e melhoria — dar-te apoio ao cliente e melhorar os Serviços. Base legal: interesse legítimo em sermos úteis e manter a relação contigo — Art. 6.º (1) (f) do RGPD.",
      ],
    },
    {
      h: "Cookies",
      p: ["A K0bra usa cookies e tecnologias semelhantes (incluindo armazenamento local no teu navegador) para três finalidades:"],
      ul: [
        "Essenciais — manter a tua sessão de conta iniciada, guardar o conteúdo do cesto e a tua preferência de tema (claro/escuro). Sem estes a loja não funciona corretamente; não dependem de consentimento.",
        "Medição (analítica própria) — um identificador aleatório por navegador para contar visitas e perceber o percurso nas páginas, sem te identificar; e a estimativa de país a partir do IP.",
        "Marketing e anúncios — quando utilizarmos ferramentas de publicidade (por exemplo Meta, Google ou TikTok), estas poderão colocar cookies ou pixels para medir e personalizar anúncios. Só são carregadas com o teu consentimento.",
      ],
    },
    {
      h: "Como divulgamos os teus dados",
      p: ["Podemos divulgar dados pessoais a terceiros, por exemplo:"],
      ul: [
        "A fornecedores que prestam serviços por nossa conta (alojamento, processamento de pagamentos, envio, apoio ao cliente, análise de dados).",
        "A parceiros de negócio e de marketing, que usarão os dados de acordo com as suas próprias políticas de privacidade, com o teu consentimento quando aplicável.",
        "Quando nos pedes ou autorizas a partilhar certa informação com terceiros (por exemplo para te enviar os produtos).",
        "No âmbito de uma operação societária (fusão, insolvência), para cumprir obrigações legais, fazer cumprir termos aplicáveis e proteger os nossos direitos e os de terceiros.",
      ],
    },
    {
      h: "Serviços de API do YouTube",
      p: [
        "A K0bra usa os Serviços de API do YouTube. O painel de administração privado da loja usa-os apenas para enviar os nossos próprios vídeos curtos para o nosso próprio canal do YouTube e para ler o nome desse canal. Clientes e visitantes nunca entram com Google ou YouTube na nossa loja, e não acedemos, recolhemos, guardamos nem partilhamos dados do YouTube ou da Google sobre ti.",
        "Da conta do próprio dono da loja guardamos apenas o nome e o ID do canal, um token de acesso encriptado usado só para enviar os nossos vídeos e os IDs dos vídeos que enviamos (para mostrar o seu estado no painel de administração). São apagados, e o acesso é revogado na Google, quando a conta é desligada no painel de administração. O acesso também pode ser revogado a qualquer momento na página de segurança da Google: https://myaccount.google.com/permissions",
        "Ao veres ou interagires com os nossos vídeos no YouTube ficas sujeito aos Termos de Serviço do YouTube (https://www.youtube.com/t/terms). O tratamento de dados pela Google está descrito na Política de Privacidade da Google: https://policies.google.com/privacy",
      ],
    },
    {
      h: "Sites e links de terceiros",
      p: [
        "A loja pode ter links para sites de terceiros. Se seguires esses links, deves rever as políticas de privacidade e os termos desses sites. Não somos responsáveis pela privacidade nem pelos conteúdos de sites que não controlamos.",
      ],
    },
    {
      h: "Dados de crianças",
      p: [
        "Os Serviços não se destinam a crianças e não recolhemos intencionalmente dados pessoais de crianças. Se fores pai/mãe ou tutor de uma criança que nos tenha fornecido dados, contacta-nos para que sejam eliminados. Não temos conhecimento de \"vender\" ou \"partilhar\" dados de menores de 16 anos.",
      ],
    },
    {
      h: "Segurança e conservação",
      p: [
        "Nenhuma medida de segurança é perfeita e não podemos garantir segurança absoluta. As palavras-passe são guardadas de forma cifrada e os pagamentos passam por um processador externo (Revolut). Conservamos os teus dados pelo tempo necessário para gerir a tua conta, prestar os Serviços, cumprir obrigações legais (por ex. fiscais e contabilísticas) e resolver litígios.",
      ],
    },
    {
      h: "Os teus direitos",
      p: ["Dependendo do local onde vives, podes ter alguns ou todos os seguintes direitos:"],
      ul: [
        "Acesso — pedir acesso aos dados que temos sobre ti.",
        "Eliminação — pedir que eliminemos os teus dados.",
        "Retificação — pedir que corrijamos dados incorretos.",
        "Portabilidade — receber uma cópia dos teus dados e pedir a sua transferência para um terceiro, em certos casos.",
        "Oposição a marketing/publicidade personalizada — pedir que não usemos os teus dados para marketing direto ou publicidade segmentada.",
        "Restrição e retirada de consentimento — pedir que limitemos o tratamento ou retirar o consentimento quando o tratamento se baseia nele.",
        "Gestão de comunicações — cancelar a subscrição de emails promocionais a qualquer momento através do link \"anular subscrição\" nos nossos emails.",
      ],
    },
    {
      p: [
        "Para exercer qualquer destes direitos, contacta-nos pelos dados abaixo. Não te discriminaremos por exerceres os teus direitos. Podemos precisar de confirmar a tua identidade antes de responder.",
      ],
    },
    {
      h: "Reclamações",
      p: [
        "Se tiveres uma reclamação sobre a forma como tratamos os teus dados, contacta-nos. Se não ficares satisfeito com a resposta, podes apresentar reclamação junto da autoridade de proteção de dados do teu país — em Portugal, a CNPD (cnpd.pt). No EEE, a lista de autoridades está em edpb.europa.eu/about-edpb/about-edpb/members.",
      ],
    },
    {
      h: "Utilizadores internacionais",
      p: [
        "Os teus dados podem ser transferidos, armazenados e tratados fora do país onde vives, incluindo por fornecedores de serviços. Quando transferimos dados para fora do EEE, usamos mecanismos reconhecidos, como as Cláusulas Contratuais-Tipo da Comissão Europeia, salvo quando a transferência é para um país com nível de proteção adequado.",
      ],
    },
    {
      h: "Contacto e responsável pelo tratamento",
      p: [
        "A K0bra (NIF 506686582), com sede em Lisboa, 1170-300, Portugal, é a responsável pelo tratamento dos teus dados pessoais. Para questões sobre esta política ou para exercer os teus direitos, contacta-nos por WhatsApp: +351 923 539 458.",
      ],
    },
  ],
};

export const PRIVACY: LegalDocByLocale = { en, pt };
