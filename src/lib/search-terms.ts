// Store search matching: accent-insensitive, with nicknames and the club /
// country names people type in Portuguese, Spanish or French. Each typed word
// must match the product (title, team, collection, league) directly OR through
// one of its aliases — so "barca" finds Barcelona and "alemanha" Germany.

/** Lowercase, strip accents (ç → c, é → e), collapse spaces. */
export function fold(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

// Keys and values are already folded. A value is a substring of the catalogue
// text (titles are in English, e.g. "Bayern Munich", "PSG", "Germany").
const ALIASES: Record<string, string[]> = {
  // Clubs — nicknames / local spellings
  barca: ["barcelona"],
  blaugrana: ["barcelona"],
  atleti: ["atletico"],
  merengue: ["real madrid"],
  merengues: ["real madrid"],
  utd: ["manchester united", "united"],
  manutd: ["manchester united"],
  mufc: ["manchester united"],
  mancity: ["manchester city"],
  spurs: ["tottenham"],
  gunners: ["arsenal"],
  reds: ["liverpool"],
  toffees: ["everton"],
  magpies: ["newcastle"],
  hammers: ["west ham"],
  psg: ["psg"],
  paris: ["psg"],
  germain: ["psg"],
  juve: ["juventus"],
  internazionale: ["inter"],
  rossoneri: ["ac milan"],
  nerazzurri: ["inter"],
  bvb: ["dortmund"],
  borussia: ["dortmund"],
  munique: ["bayern"],
  munchen: ["bayern"],
  munich: ["bayern"],
  napoles: ["napoli"],
  naples: ["napoli"],
  sevilha: ["sevilla"],
  seville: ["sevilla"],
  marselha: ["marseille"],
  lyon: ["lyon"],
  lion: ["lyon"],
  villarreal: ["villarreal", "villareal"],
  wolfsburg: ["wolfsburg"],
  hamburg: ["hamburg"],
  hamburgo: ["hamburg"],
  roma: ["roma", "rome"],
  athletic: ["athletic", "athetic"],
  bilbau: ["bilbao"],

  // Countries — PT / ES / FR names → English titles
  brasil: ["brazil"],
  bresil: ["brazil"],
  selecao: ["brazil", "portugal"],
  alemanha: ["germany"],
  alemania: ["germany"],
  allemagne: ["germany"],
  espanha: ["spain"],
  espana: ["spain"],
  espagne: ["spain"],
  franca: ["france"],
  francia: ["france"],
  inglaterra: ["england"],
  angleterre: ["england"],
  italia: ["italy"],
  italie: ["italy"],
  holanda: ["netherlands"],
  holland: ["netherlands"],
  paises: ["netherlands"],
  baixos: ["netherlands"],
  bajos: ["netherlands"],
  "pays-bas": ["netherlands"],
  marrocos: ["morocco"],
  marruecos: ["morocco"],
  maroc: ["morocco"],
  japao: ["japan"],
  japon: ["japan"],
  eua: ["usa"],
  eeuu: ["usa"],
  "etats-unis": ["usa"],
  colombie: ["colombia"],
  argentine: ["argentina"],
  mexique: ["mexico"],
  nigeria: ["nigeria"],

  // Kinds of shirt
  camisola: [""],
  camiseta: [""],
  maillot: [""],
  jersey: [""],
  shirt: [""],
  equipamento: [""],
  guarda: ["gk", "goalkeeper"],
  redes: ["gk", "goalkeeper"],
  portero: ["gk", "goalkeeper"],
  gardien: ["gk", "goalkeeper"],
  corta: ["windbreaker", "jacket"],
  vento: ["windbreaker", "jacket"],
  casaco: ["jacket", "windbreaker"],
  chaqueta: ["jacket", "windbreaker"],
  veste: ["jacket", "windbreaker"],
  edicao: ["special"],
  especial: ["special"],
  edicion: ["special"],
  speciale: ["special"],
  alternativa: ["away"],
  fora: ["away"],
  principal: ["home"],
  casa: ["home"],
};

/** Words of a query, folded (max 6). */
export function queryTerms(query: string): string[] {
  return fold(query).split(" ").filter(Boolean).slice(0, 6);
}

/** True when every term is found in `haystack` (folded) directly or via an alias. */
export function matchesTerms(haystack: string, terms: string[]): boolean {
  return terms.every((t) => {
    if (haystack.includes(t)) return true;
    const alts = ALIASES[t];
    return !!alts && alts.some((a) => haystack.includes(a));
  });
}
