/**
 * Football honours used to offer an accurate, year-gated "patch" on a shirt.
 * Keyed by the lowercased collection name as it appears in the catalogue
 * (including the spellings/typos the real product export uses, e.g. "betis",
 * "athetic bilbao", "villareal", "hamburgo", "olympique lyon"). Everything here
 * is real, verifiable fact — a trophy patch is only ever offered for a title the
 * team actually won, and only on shirts from the season of that win onward (so a
 * Manchester City shirt from before 2022/23 can't carry the Champions League
 * patch). A club absent from CONTINENTAL simply gets no trophy patch.
 */

/** Domestic league of every club in the catalogue (so each gets its league patch). */
export const CLUB_LEAGUE_FULL: Record<string, string> = {
  // La Liga (Spain)
  barcelona: "La Liga", "fc barcelona": "La Liga", "real madrid": "La Liga",
  "atletico madrid": "La Liga", "atlético madrid": "La Liga", sevilla: "La Liga",
  valencia: "La Liga", villarreal: "La Liga", villareal: "La Liga", "real betis": "La Liga",
  betis: "La Liga", "athletic bilbao": "La Liga", "athetic bilbao": "La Liga",
  "real sociedad": "La Liga", osasuna: "La Liga", "rayo vallecano": "La Liga",
  malaga: "La Liga", "málaga": "La Liga", valladolid: "La Liga", "real valladolid": "La Liga",
  "las palmas": "La Liga", "sporting gijon": "La Liga", "sporting gijón": "La Liga",
  espanyol: "La Liga", celta: "La Liga", "celta vigo": "La Liga", elche: "La Liga",
  getafe: "La Liga", girona: "La Liga", mallorca: "La Liga",
  // Premier League (England)
  "manchester united": "Premier League", "man united": "Premier League",
  "manchester city": "Premier League", "man city": "Premier League",
  liverpool: "Premier League", arsenal: "Premier League", chelsea: "Premier League",
  tottenham: "Premier League", newcastle: "Premier League", "aston villa": "Premier League",
  "west ham": "Premier League", everton: "Premier League", "nottingham forest": "Premier League",
  "crystal palace": "Premier League", leeds: "Premier League", leicester: "Premier League",
  // Serie A (Italy)
  "ac milan": "Serie A", milan: "Serie A", inter: "Serie A", "inter milan": "Serie A",
  juventus: "Serie A", napoli: "Serie A", roma: "Serie A", "as roma": "Serie A", rome: "Serie A",
  lazio: "Serie A", fiorentina: "Serie A", atalanta: "Serie A", bologna: "Serie A", parma: "Serie A",
  // Bundesliga (Germany)
  "bayern munich": "Bundesliga", bayern: "Bundesliga", "borussia dortmund": "Bundesliga",
  dortmund: "Bundesliga", "bayer leverkusen": "Bundesliga", "rb leipzig": "Bundesliga",
  schalke: "Bundesliga", "schalke 04": "Bundesliga", hamburgo: "Bundesliga", hamburg: "Bundesliga",
  wolfsburgo: "Bundesliga", wolfsburg: "Bundesliga", "eintracht frankfurt": "Bundesliga",
  "union berlin": "Bundesliga",
  // Ligue 1 (France)
  psg: "Ligue 1", "paris saint-germain": "Ligue 1", "paris saint germain": "Ligue 1",
  marseille: "Ligue 1", "olympique marseille": "Ligue 1", monaco: "Ligue 1",
  lyon: "Ligue 1", "olympique lyon": "Ligue 1", lille: "Ligue 1",
  // Eredivisie (Netherlands)
  ajax: "Eredivisie", psv: "Eredivisie", feyenoord: "Eredivisie",
  // Primeira Liga (Portugal)
  benfica: "Primeira Liga", porto: "Primeira Liga", "fc porto": "Primeira Liga",
  sporting: "Primeira Liga", "sporting cp": "Primeira Liga",
  // Others
  celtic: "Scottish Premiership", rangers: "Scottish Premiership",
  galatasaray: "Süper Lig", fenerbahce: "Süper Lig", besiktas: "Süper Lig",
  "boca juniors": "Primera División", "river plate": "Primera División",
  flamengo: "Brasileirão", palmeiras: "Brasileirão", corinthians: "Brasileirão", santos: "Brasileirão",
};

export type Trophy = { trophy: string; since: number };

/** Relative prestige — the eligible trophy with the highest rank is shown. */
export const TROPHY_RANK: Record<string, number> = {
  "Champions League": 4,
  "Copa Libertadores": 3,
  "Europa League": 2,
  "Conference League": 1,
};

/**
 * Continental trophies a CLUB has won, each with `since` = the START year of
 * the season of that win (a shirt qualifies when its year >= `since`).
 */
export const CLUB_CONTINENTAL: Record<string, Trophy[]> = {
  "real madrid": [{ trophy: "Champions League", since: 1955 }],
  barcelona: [{ trophy: "Champions League", since: 1991 }],
  "fc barcelona": [{ trophy: "Champions League", since: 1991 }],
  "bayern munich": [{ trophy: "Champions League", since: 1973 }],
  bayern: [{ trophy: "Champions League", since: 1973 }],
  "ac milan": [{ trophy: "Champions League", since: 1962 }],
  milan: [{ trophy: "Champions League", since: 1962 }],
  "inter milan": [{ trophy: "Champions League", since: 1963 }],
  inter: [{ trophy: "Champions League", since: 1963 }],
  juventus: [{ trophy: "Champions League", since: 1984 }, { trophy: "Europa League", since: 1976 }],
  "manchester united": [{ trophy: "Champions League", since: 1967 }, { trophy: "Europa League", since: 2016 }],
  "man united": [{ trophy: "Champions League", since: 1967 }],
  liverpool: [{ trophy: "Champions League", since: 1976 }],
  chelsea: [{ trophy: "Champions League", since: 2011 }, { trophy: "Europa League", since: 2012 }],
  "manchester city": [{ trophy: "Champions League", since: 2022 }],
  "man city": [{ trophy: "Champions League", since: 2022 }],
  "borussia dortmund": [{ trophy: "Champions League", since: 1996 }],
  dortmund: [{ trophy: "Champions League", since: 1996 }],
  ajax: [{ trophy: "Champions League", since: 1970 }],
  psv: [{ trophy: "Champions League", since: 1987 }],
  benfica: [{ trophy: "Champions League", since: 1960 }],
  porto: [{ trophy: "Champions League", since: 1986 }, { trophy: "Europa League", since: 2002 }],
  "fc porto": [{ trophy: "Champions League", since: 1986 }],
  celtic: [{ trophy: "Champions League", since: 1966 }],
  feyenoord: [{ trophy: "Champions League", since: 1969 }],
  marseille: [{ trophy: "Champions League", since: 1992 }],
  "olympique marseille": [{ trophy: "Champions League", since: 1992 }],
  "aston villa": [{ trophy: "Champions League", since: 1981 }],
  "nottingham forest": [{ trophy: "Champions League", since: 1978 }],
  hamburgo: [{ trophy: "Champions League", since: 1982 }],
  hamburg: [{ trophy: "Champions League", since: 1982 }],
  psg: [{ trophy: "Champions League", since: 2024 }],
  "paris saint-germain": [{ trophy: "Champions League", since: 2024 }],
  "paris saint germain": [{ trophy: "Champions League", since: 2024 }],
  // Europa League / UEFA Cup as the club's top European title
  sevilla: [{ trophy: "Europa League", since: 2005 }],
  "atletico madrid": [{ trophy: "Europa League", since: 2009 }],
  "atlético madrid": [{ trophy: "Europa League", since: 2009 }],
  napoli: [{ trophy: "Europa League", since: 1988 }],
  tottenham: [{ trophy: "Europa League", since: 1971 }],
  valencia: [{ trophy: "Europa League", since: 2003 }],
  villarreal: [{ trophy: "Europa League", since: 2020 }],
  villareal: [{ trophy: "Europa League", since: 2020 }],
  "eintracht frankfurt": [{ trophy: "Europa League", since: 1979 }],
  parma: [{ trophy: "Europa League", since: 1994 }],
  galatasaray: [{ trophy: "Europa League", since: 1999 }],
  // Conference League
  roma: [{ trophy: "Conference League", since: 2021 }],
  rome: [{ trophy: "Conference League", since: 2021 }],
  // Copa Libertadores (South America)
  palmeiras: [{ trophy: "Copa Libertadores", since: 1999 }],
  santos: [{ trophy: "Copa Libertadores", since: 1962 }],
  flamengo: [{ trophy: "Copa Libertadores", since: 1981 }],
  corinthians: [{ trophy: "Copa Libertadores", since: 2012 }],
  "boca juniors": [{ trophy: "Copa Libertadores", since: 1977 }],
  "river plate": [{ trophy: "Copa Libertadores", since: 1986 }],
};

/** World Cup win years per NATION (lowercased, incl. common name variants). */
export const NATION_WORLDCUP: Record<string, number[]> = {
  brazil: [1958, 1962, 1970, 1994, 2002],
  brasil: [1958, 1962, 1970, 1994, 2002],
  germany: [1954, 1974, 1990, 2014],
  deutschland: [1954, 1974, 1990, 2014],
  italy: [1934, 1938, 1982, 2006],
  italia: [1934, 1938, 1982, 2006],
  argentina: [1978, 1986, 2022],
  france: [1998, 2018],
  england: [1966],
  spain: [2010],
  "españa": [2010],
  espanha: [2010],
  uruguay: [1930, 1950],
};

/** Men's World Cup tournament years (for the "edition" patch on nation shirts). */
export const WORLD_CUP_YEARS = [
  1930, 1934, 1938, 1950, 1954, 1958, 1962, 1966, 1970, 1974, 1978, 1982, 1986,
  1990, 1994, 1998, 2002, 2006, 2010, 2014, 2018, 2022, 2026,
];
