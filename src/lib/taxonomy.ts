/**
 * Derive a product's collection (club/nation) and league from its title, so the
 * storefront can group jerseys automatically — no manual data entry required.
 * Pure functions (safe on client or server). An explicit `collection`/`league`
 * on the product always takes priority over these in `src/lib/collections.ts`.
 */

// National-team names (matched as whole words, case-insensitive).
export const COUNTRIES = [
  "portugal", "brazil", "brasil", "argentina", "spain", "españa", "espanha", "italy", "italia",
  "germany", "deutschland", "france", "england", "netherlands", "holland", "belgium", "croatia",
  "japan", "mexico", "méxico", "usa", "united states", "uruguay", "colombia", "poland", "switzerland",
  "sweden", "denmark", "morocco", "senegal", "nigeria", "ghana", "cameroon", "korea", "saudi arabia",
  "qatar", "australia", "canada", "wales", "scotland", "ireland", "austria", "serbia", "turkey",
  "türkiye", "greece", "russia", "ukraine", "czech", "norway", "chile", "peru", "ecuador", "paraguay",
  "costa rica", "ivory coast", "egypt", "algeria", "tunisia", "iran", "china", "slovenia", "slovakia",
  "hungary", "romania", "bulgaria", "finland", "iceland", "jamaica", "panama", "venezuela", "bolivia",
];

// Club → league (keyed by lowercased club / collection name).
export const CLUB_LEAGUE: Record<string, string> = {
  "ac milan": "Serie A", milan: "Serie A", inter: "Serie A", "inter milan": "Serie A", juventus: "Serie A",
  napoli: "Serie A", roma: "Serie A", "as roma": "Serie A", lazio: "Serie A", fiorentina: "Serie A", atalanta: "Serie A",
  barcelona: "La Liga", "fc barcelona": "La Liga", "real madrid": "La Liga", "atletico madrid": "La Liga",
  "atlético madrid": "La Liga", sevilla: "La Liga", valencia: "La Liga", villarreal: "La Liga", "real betis": "La Liga",
  "athletic bilbao": "La Liga", "real sociedad": "La Liga",
  "manchester united": "Premier League", "man united": "Premier League", "manchester city": "Premier League",
  "man city": "Premier League", liverpool: "Premier League", arsenal: "Premier League", chelsea: "Premier League",
  tottenham: "Premier League", newcastle: "Premier League", "aston villa": "Premier League", "west ham": "Premier League",
  everton: "Premier League", leeds: "Premier League", leicester: "Premier League",
  "bayern munich": "Bundesliga", bayern: "Bundesliga", "borussia dortmund": "Bundesliga", dortmund: "Bundesliga",
  "bayer leverkusen": "Bundesliga", "rb leipzig": "Bundesliga", schalke: "Bundesliga", hamburg: "Bundesliga", wolfsburg: "Bundesliga",
  psg: "Ligue 1", "paris saint-germain": "Ligue 1", "paris saint germain": "Ligue 1", marseille: "Ligue 1",
  monaco: "Ligue 1", lyon: "Ligue 1", lille: "Ligue 1",
  ajax: "Eredivisie", psv: "Eredivisie", feyenoord: "Eredivisie",
  benfica: "Primeira Liga", porto: "Primeira Liga", "fc porto": "Primeira Liga", sporting: "Primeira Liga",
  "sporting cp": "Primeira Liga",
  celtic: "Scottish Premiership", rangers: "Scottish Premiership",
  galatasaray: "Süper Lig", fenerbahce: "Süper Lig", besiktas: "Süper Lig",
  "boca juniors": "Primera División", "river plate": "Primera División",
  flamengo: "Brasileirão", palmeiras: "Brasileirão", corinthians: "Brasileirão", santos: "Brasileirão",
};

// Preferred display order for leagues; anything else falls after, alphabetically.
export const LEAGUE_ORDER = [
  "Premier League", "La Liga", "Bundesliga", "Serie A", "Eredivisie", "Brasileirão",
  "Ligue 1", "Primeira Liga", "Scottish Premiership", "Süper Lig", "Primera División", "National Teams",
];
export function leagueRank(name: string): number {
  const i = LEAGUE_ORDER.indexOf(name);
  return i < 0 ? 999 : i;
}

// Club fame order (earlier = more famous worldwide; from popularity research).
export const CLUB_ORDER = [
  "real madrid", "barcelona", "fc barcelona", "manchester united", "man united",
  "psg", "paris saint-germain", "paris saint germain", "manchester city", "man city",
  "liverpool", "chelsea", "juventus", "bayern munich", "bayern", "arsenal",
  "ac milan", "milan", "inter milan", "inter", "tottenham", "borussia dortmund", "dortmund",
  "atletico madrid", "atlético madrid", "ajax", "napoli", "roma", "as roma", "lazio",
  "benfica", "porto", "fc porto", "sporting", "sporting cp",
  "flamengo", "palmeiras", "corinthians", "santos",
  "marseille", "monaco", "lyon", "lille", "sevilla", "valencia", "villarreal",
  "bayer leverkusen", "rb leipzig", "psv", "feyenoord", "newcastle", "aston villa",
];
export function clubRank(name: string): number {
  const i = CLUB_ORDER.indexOf(name.toLowerCase().trim());
  return i < 0 ? 999 : i;
}

// National-team fame order (earlier = more prominent).
export const NATION_ORDER = [
  "brazil", "brasil", "argentina", "france", "germany", "deutschland", "spain", "españa", "espanha",
  "italy", "italia", "england", "portugal", "netherlands", "holland", "belgium", "uruguay", "croatia",
  "mexico", "méxico", "japan", "united states", "usa", "morocco", "colombia", "poland",
];
export function nationRank(name: string): number {
  const i = NATION_ORDER.indexOf(name.toLowerCase().trim());
  return i < 0 ? 999 : i;
}

// National-team "category": the continent/region a country belongs to, used to
// group nations in the browse funnel (keyed by lowercased country word).
export const NATION_REGION: Record<string, string> = {
  portugal: "Europe", spain: "Europe", "españa": "Europe", espanha: "Europe", italy: "Europe", italia: "Europe",
  germany: "Europe", deutschland: "Europe", france: "Europe", england: "Europe", netherlands: "Europe",
  holland: "Europe", belgium: "Europe", croatia: "Europe", poland: "Europe", switzerland: "Europe", sweden: "Europe",
  denmark: "Europe", wales: "Europe", scotland: "Europe", ireland: "Europe", austria: "Europe", serbia: "Europe",
  turkey: "Europe", "türkiye": "Europe", greece: "Europe", russia: "Europe", ukraine: "Europe", czech: "Europe",
  norway: "Europe", slovenia: "Europe", slovakia: "Europe", hungary: "Europe", romania: "Europe", bulgaria: "Europe",
  finland: "Europe", iceland: "Europe",
  brazil: "South America", brasil: "South America", argentina: "South America", uruguay: "South America",
  colombia: "South America", chile: "South America", peru: "South America", ecuador: "South America",
  paraguay: "South America", venezuela: "South America", bolivia: "South America",
  morocco: "Africa", senegal: "Africa", nigeria: "Africa", ghana: "Africa", cameroon: "Africa",
  "ivory coast": "Africa", egypt: "Africa", algeria: "Africa", tunisia: "Africa",
  japan: "Asia", korea: "Asia", "saudi arabia": "Asia", qatar: "Asia", iran: "Asia", china: "Asia", australia: "Asia",
  mexico: "North America", "méxico": "North America", usa: "North America", "united states": "North America",
  canada: "North America", "costa rica": "North America", panama: "North America", jamaica: "North America",
};

export const REGION_ORDER = ["Europe", "South America", "Africa", "North America", "Asia", "Oceania", "Other"];
export function regionRank(name: string): number {
  const i = REGION_ORDER.indexOf(name);
  return i < 0 ? 999 : i;
}

/** The continent/region category for a national team name (else "Other"). */
function regionOfRaw(name: string): string {
  const n = name.toLowerCase();
  for (const [country, region] of Object.entries(NATION_REGION)) {
    if (new RegExp(`(^|[^a-z])${escRe(country)}([^a-z]|$)`, "i").test(n)) return region;
  }
  return "Other";
}

function escRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isCountryRaw(name: string): boolean {
  const n = name.toLowerCase();
  return COUNTRIES.some((c) => new RegExp(`(^|[^a-z])${escRe(c)}([^a-z]|$)`, "i").test(n));
}

/** The club/nation a product belongs to, cleaned from its title. */
function deriveCollectionRaw(title: string): string {
  const s = (title || "")
    .replace(/\b(special|limited|edition|jacket|sweatshirt|hoodie|track top|tracksuit|retro|vintage|home|away|alternative|third|fourth|goalkeeper|kit|jersey|shirt|camisola)\b/gi, " ")
    .replace(/\b\d{4}\/\d{2,4}\b/g, " ")
    .replace(/\b\d{2}\/\d{2}\b/g, " ")
    .replace(/\b(19|20)\d{2}\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return s || (title || "").trim();
}

/** League/competition for a collection name ("" when unknown). */
function deriveLeagueRaw(name: string): string {
  const n = name.toLowerCase().trim();
  if (isCountry(n)) return "National Teams";
  return CLUB_LEAGUE[n] ?? "";
}

// ---- memoisation -----------------------------------------------------------
// These run thousands of times per page (sorting / grouping 400+ products) and
// some build dozens of RegExps per call. Results depend only on the input
// string, so cache them for the life of the server instance.
function memo<R>(fn: (s: string) => R): (s: string) => R {
  const m = new Map<string, R>();
  return (s: string) => {
    const hit = m.get(s);
    if (hit !== undefined || m.has(s)) return hit as R;
    const v = fn(s);
    if (m.size > 5000) m.clear(); // bounded
    m.set(s, v);
    return v;
  };
}

export const regionOf = memo(regionOfRaw);
export const isCountry = memo(isCountryRaw);
export const deriveCollection = memo(deriveCollectionRaw);
export const deriveLeague = memo(deriveLeagueRaw);
