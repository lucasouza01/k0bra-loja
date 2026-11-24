import type { LegalDoc } from "@/components/legal/LegalArticle";

/**
 * K0bra privacy policy (PT). Adapted to the store's real stack — it is a custom
 * Next.js shop (not Shopify): hosting on Vercel, database on Neon (PostgreSQL),
 * payments via Revolut, transactional email via Resend, and first-party
 * analytics. Keep this in sync with what the app actually does. This is not
 * legal advice; have it reviewed and add the company's legal identification.
 */
export const PRIVACY: LegalDoc = {
  title: "Política de Privacidade",
  updated: "Última atualização: 24 de novembro de 2026",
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
    {
      h: "Dados que recolhemos",
      p: ["Os dados que recolhemos variam consoante a forma como interages connosco."],
    },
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
      p: [
        "Podemos receber dados sobre ti de fornecedores que nos prestam serviços, nomeadamente:",
      ],
      ul: [
        "Revolut — o nosso processador de pagamentos, que recolhe os dados de pagamento (por ex. cartão e morada de faturação) para processar a tua compra. Os dados do cartão são tratados pela Revolut; nós não guardamos os dados completos do cartão.",
        "Vercel — alojamento da loja.",
        "Neon — base de dados onde ficam guardadas as encomendas e contas.",
        "Resend — envio dos emails transacionais (confirmação, envio, etc.).",
      ],
      // The policy's data is treated per this policy; see Third-party links below.
    },
    {
      h: "Como usamos os teus dados",
      ul: [
        "Fornecer produtos e serviços — processar pagamentos e encomendas, gerir a tua conta, organizar o envio, tratar trocas e devoluções e enviar notificações relacionadas com a tua conta e compras (execução do contrato contigo).",
        "Marketing e publicidade — enviar comunicações promocionais por email e mostrar anúncios, incluindo personalizar a loja e os anúncios. Para residentes no EEE, a base legal é o nosso interesse legítimo em vender os nossos produtos — Art. 6.º (1) (f) do RGPD.",
        "Segurança e prevenção de fraude — detetar e investigar atividade fraudulenta, ilegal ou maliciosa. Base legal: interesse legítimo em manter a loja segura — Art. 6.º (1) (f) do RGPD.",
        "Comunicação e melhoria — dar-te apoio ao cliente e melhorar os Serviços. Base legal: interesse legítimo em sermos úteis e manter a relação contigo — Art. 6.º (1) (f) do RGPD.",
      ],
    },
    {
      h: "Cookies",
      p: [
        "A K0bra usa cookies e tecnologias semelhantes (incluindo armazenamento local no teu navegador) para três finalidades:",
      ],
      ul: [
        "Essenciais — manter a tua sessão de conta iniciada, guardar o conteúdo do cesto e a tua preferência de tema (claro/escuro). Sem estes a loja não funciona corretamente; não dependem de consentimento.",
        "Medição (analítica própria) — um identificador aleatório por navegador para contar visitas e perceber o percurso nas páginas, sem te identificar; e a estimativa de país a partir do IP.",
        "Marketing e anúncios — quando utilizarmos ferramentas de publicidade (por exemplo Meta, Google ou TikTok), estas poderão colocar cookies ou pixels para medir e personalizar anúncios. Estas só são carregadas com o teu consentimento.",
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
        "Os teus dados podem ser transferidos, armazenados e tratados fora do país onde vives, incluindo por fornecedores de serviços. Quando transferimos dados para fora do Espaço Económico Europeu, usamos mecanismos reconhecidos, como as Cláusulas Contratuais-Tipo da Comissão Europeia, salvo quando a transferência é para um país com nível de proteção adequado.",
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
