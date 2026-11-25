import "server-only";
import type { ReplyTemplate } from "@prisma/client";
import { prisma } from "./prisma";
import { ensureSchema } from "./db-bootstrap";
import { AFFILIATE } from "@/data/affiliate";

/*
 * Saved answers to the questions partner pages ask, in each store locale.
 * Seeded once with common questions (editable afterwards). Every answer stays
 * inside the programme's honesty rules: no "official/licensed" claims, no
 * promised delivery times, no free-shirt promises.
 */

export type Answers = { en: string; pt: string; es: string; fr: string };
export const REPLY_LOCALES = ["en", "pt", "es", "fr"] as const;

const A = AFFILIATE;

const DEFAULTS: { question: string; answers: Answers }[] = [
  {
    question: "How much do I earn?",
    answers: {
      en: `You earn €${A.commissionEur} for every paid order placed with your code. Your followers also get ${A.discountPct}% off, so it's easier for them to buy.`,
      pt: `Ganhas €${A.commissionEur} por cada encomenda paga feita com o teu código. Os teus seguidores ainda têm ${A.discountPct}% de desconto, por isso é mais fácil comprarem.`,
      es: `Ganas €${A.commissionEur} por cada pedido pagado con tu código. Además tus seguidores tienen un ${A.discountPct}% de descuento, así que les resulta más fácil comprar.`,
      fr: `Tu gagnes ${A.commissionEur} € pour chaque commande payée avec ton code. Tes abonnés ont en plus ${A.discountPct}% de réduction, donc c'est plus facile pour eux d'acheter.`,
    },
  },
  {
    question: "How and when do I get paid?",
    answers: {
      en: `You receive your payment on day ${A.payoutDay} of each month, once your confirmed balance reaches €${A.minPayoutEur}. Each sale is confirmed ${A.holdDays} days after the order is paid (in case of cancellations). You add your payment details (IBAN, etc.) on your private page whenever you like.`,
      pt: `Recebes o pagamento no dia ${A.payoutDay} de cada mês, quando o teu saldo confirmado chega a €${A.minPayoutEur}. Cada venda é confirmada ${A.holdDays} dias após a encomenda ser paga (por causa de cancelamentos). Os dados para receber (IBAN, etc.) pões na tua página privada, quando quiseres.`,
      es: `Recibes el pago el día ${A.payoutDay} de cada mes, cuando tu saldo confirmado llega a €${A.minPayoutEur}. Cada venta se confirma ${A.holdDays} días después de que se pague el pedido (por si hay cancelaciones). Los datos para cobrar (IBAN, etc.) los añades en tu página privada cuando quieras.`,
      fr: `Tu reçois ton paiement le ${A.payoutDay} de chaque mois, dès que ton solde confirmé atteint ${A.minPayoutEur} €. Chaque vente est confirmée ${A.holdDays} jours après le paiement de la commande (au cas où il y aurait des annulations). Tu ajoutes tes infos pour être payé (IBAN, etc.) sur ta page privée quand tu veux.`,
    },
  },
  {
    question: "Do I need to show my face or record videos?",
    answers: {
      en: "Not at all. Put your code in your bio and at the end of your edits' captions, and share a story with your link now and then. That's enough.",
      pt: "Nada disso. Põe o código na bio e no fim das legendas dos teus edits, e de vez em quando partilha um story com o teu link. Chega perfeitamente.",
      es: "Para nada. Pon tu código en la bio y al final de las descripciones de tus edits, y de vez en cuando comparte una story con tu enlace. Con eso basta.",
      fr: "Pas du tout. Mets ton code dans ta bio et à la fin des légendes de tes edits, et partage de temps en temps une story avec ton lien. Ça suffit.",
    },
  },
  {
    question: "Are the shirts official / original?",
    answers: {
      en: "We don't sell them as official or licensed products, so please don't describe them that way in your posts. You can show them, link them and talk about the designs — the store page has all the details.",
      pt: "Não as vendemos como produtos oficiais ou licenciados, por isso pedimos que não as descrevas assim. Podes mostrá-las, pôr o link e falar dos designs — a página da loja tem todos os detalhes.",
      es: "No las vendemos como productos oficiales ni licenciados, así que te pedimos que no las describas así. Puedes mostrarlas, enlazarlas y hablar de los diseños — la página de la tienda tiene todos los detalles.",
      fr: "On ne les vend pas comme des produits officiels ou sous licence, donc merci de ne pas les présenter comme ça. Tu peux les montrer, mettre le lien et parler des designs — la page de la boutique a tous les détails.",
    },
  },
  {
    question: "How does the code work?",
    answers: {
      en: `Your followers type your code at checkout and get ${A.discountPct}% off. If they open your link instead, the code is applied automatically for ${A.refDays} days. Every paid order with your code counts for you.`,
      pt: `Os teus seguidores escrevem o teu código no checkout e têm ${A.discountPct}% de desconto. Se abrirem o teu link, o código fica aplicado automaticamente durante ${A.refDays} dias. Todas as encomendas pagas com o teu código contam para ti.`,
      es: `Tus seguidores escriben tu código al pagar y tienen un ${A.discountPct}% de descuento. Si abren tu enlace, el código se aplica automáticamente durante ${A.refDays} días. Cada pedido pagado con tu código cuenta para ti.`,
      fr: `Tes abonnés tapent ton code au paiement et ont ${A.discountPct}% de réduction. S'ils ouvrent ton lien, le code est appliqué automatiquement pendant ${A.refDays} jours. Chaque commande payée avec ton code compte pour toi.`,
    },
  },
  {
    question: "Do I have to post a minimum amount?",
    answers: {
      en: "No minimum and no contract. Post when it fits your page — the more your followers see the code, the more you earn.",
      pt: "Não há mínimo nem contrato. Publica quando fizer sentido para a tua página — quanto mais os teus seguidores virem o código, mais ganhas.",
      es: "No hay mínimo ni contrato. Publica cuando encaje con tu página — cuanto más vean tus seguidores el código, más ganas.",
      fr: "Pas de minimum ni de contrat. Publie quand ça colle à ta page — plus tes abonnés voient le code, plus tu gagnes.",
    },
  },
  {
    question: "How do I track my sales?",
    answers: {
      en: "You get a private page with your link visits, conversion, paid orders and your next payment, by day, week and month. Keep the link to yourself.",
      pt: "Recebes uma página privada com os acessos ao teu link, a conversão, os pedidos pagos e o próximo pagamento, por dia, semana e mês. Guarda o link só para ti.",
      es: "Tienes una página privada con las visitas de tu enlace, la conversión, los pedidos pagados y tu próximo pago, por día, semana y mes. Guarda el enlace solo para ti.",
      fr: "Tu as une page privée avec les visites de ton lien, la conversion, les commandes payées et ton prochain paiement, par jour, semaine et mois. Garde le lien pour toi.",
    },
  },
  {
    question: "How long does shipping take?",
    answers: {
      en: "Shipping options and costs are on the store's Shipping page, and customers see them at checkout before paying.",
      pt: "As opções e custos de envio estão na página de Envios da loja, e o cliente vê-os no checkout antes de pagar.",
      es: "Las opciones y costes de envío están en la página de Envíos de la tienda, y el cliente los ve al pagar antes de confirmar.",
      fr: "Les options et frais de livraison sont sur la page Livraison de la boutique, et le client les voit au paiement avant de valider.",
    },
  },
  {
    question: "Do I get a free shirt?",
    answers: {
      en: "Not at the moment — the partnership is commission-based: €" + A.commissionEur + " for every paid order with your code. You can of course use your own code for the discount.",
      pt: "De momento não — a parceria é por comissão: €" + A.commissionEur + " por cada encomenda paga com o teu código. Podes, claro, usar o teu código para teres o desconto.",
      es: "Por ahora no — la colaboración es por comisión: €" + A.commissionEur + " por cada pedido pagado con tu código. Claro que puedes usar tu código para tener el descuento.",
      fr: "Pas pour le moment — le partenariat est à la commission : " + A.commissionEur + " € par commande payée avec ton code. Tu peux bien sûr utiliser ton code pour avoir la réduction.",
    },
  },
  {
    question: "Can I choose my code?",
    answers: {
      en: "Sure — tell me what you'd like (short and easy to remember works best) and I'll set it up if it's free.",
      pt: "Claro — diz-me qual preferes (curto e fácil de lembrar funciona melhor) e eu crio-o se estiver livre.",
      es: "Claro — dime cuál prefieres (corto y fácil de recordar funciona mejor) y lo creo si está libre.",
      fr: "Bien sûr — dis-moi lequel tu veux (court et facile à retenir, c'est le mieux) et je le crée s'il est libre.",
    },
  },
  {
    question: "What if an order is cancelled or returned?",
    answers: {
      en: `Cancelled or refunded orders don't earn commission. That's why each sale is confirmed ${A.holdDays} days after payment before it's paid out.`,
      pt: `Encomendas canceladas ou reembolsadas não dão comissão. É por isso que cada venda só é confirmada ${A.holdDays} dias após o pagamento.`,
      es: `Los pedidos cancelados o reembolsados no generan comisión. Por eso cada venta se confirma ${A.holdDays} días después del pago.`,
      fr: `Les commandes annulées ou remboursées ne donnent pas de commission. C'est pour ça que chaque vente est confirmée ${A.holdDays} jours après le paiement.`,
    },
  },
  {
    question: "Is there a contract? Can I stop anytime?",
    answers: {
      en: "No contract — you can stop whenever you want. There are a few simple rules on your private page (no spam, no 'official' claims) that you accept once.",
      pt: "Não há contrato — podes parar quando quiseres. Há só umas regras simples na tua página privada (sem spam, sem dizer que é 'oficial') que aceitas uma vez.",
      es: "No hay contrato — puedes parar cuando quieras. Hay unas reglas sencillas en tu página privada (sin spam, sin decir que es 'oficial') que aceptas una vez.",
      fr: "Pas de contrat — tu peux arrêter quand tu veux. Il y a quelques règles simples sur ta page privée (pas de spam, pas de « officiel ») que tu acceptes une fois.",
    },
  },
];

let seeded: Promise<void> | null = null;
async function ensureReplies() {
  if (!seeded) {
    seeded = (async () => {
      await ensureSchema();
      if ((await prisma.replyTemplate.count()) === 0) {
        await prisma.replyTemplate.createMany({ data: DEFAULTS.map((d, i) => ({ question: d.question, answers: d.answers, order: i })) });
      }
    })().catch((e) => {
      seeded = null;
      throw e;
    });
  }
  return seeded;
}

export function answersOf(r: Pick<ReplyTemplate, "answers">): Answers {
  const a = (r.answers ?? {}) as Partial<Answers>;
  return { en: a.en ?? "", pt: a.pt ?? "", es: a.es ?? "", fr: a.fr ?? "" };
}

export async function listReplies(): Promise<ReplyTemplate[]> {
  await ensureReplies();
  return prisma.replyTemplate.findMany({ orderBy: [{ order: "asc" }, { createdAt: "asc" }] });
}

export async function saveReply(id: string | null, question: string, answers: Answers) {
  await ensureReplies();
  const q = question.trim().slice(0, 300);
  if (!q) return;
  const clean = Object.fromEntries(REPLY_LOCALES.map((l) => [l, (answers[l] ?? "").trim().slice(0, 3000)])) as Answers;
  if (id) await prisma.replyTemplate.update({ where: { id }, data: { question: q, answers: clean } });
  else {
    const last = await prisma.replyTemplate.aggregate({ _max: { order: true } });
    await prisma.replyTemplate.create({ data: { question: q, answers: clean, order: (last._max.order ?? 0) + 1 } });
  }
}

export async function deleteReply(id: string) {
  await ensureReplies();
  await prisma.replyTemplate.delete({ where: { id } });
}
