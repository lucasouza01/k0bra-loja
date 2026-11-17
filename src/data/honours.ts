/**
 * Football honours used to offer an accurate, year-gated "patch" on a shirt.
 * Keyed by lowercased club / nation name (matching the taxonomy). Everything
 * here is real, verifiable fact — a patch is only ever offered for a title the
 * team actually won, and only on shirts from the season of that win onward, so
 * e.g. a Manchester City shirt from before 2022/23 can't carry the Champions
 * League patch. A club/nation absent from these maps simply gets no trophy
 * patch (never a fabricated one).
 */

/**
 * Top continental trophy a CLUB can wear, with `since` = the START year of the
 * season of its FIRST win (so a shirt is eligible when its year >= `since`).
 */
export const CLUB_CONTINENTAL: Record<string, { trophy: string; since: number }> = {
  // Champions League / European Cup
  "real madrid": { trophy: "Champions League", since: 1955 },
  barcelona: { trophy: "Champions League", since: 1991 },
  "fc barcelona": { trophy: "Champions League", since: 1991 },
  "bayern munich": { trophy: "Champions League", since: 1973 },
  bayern: { trophy: "Champions League", since: 1973 },
  "ac milan": { trophy: "Champions League", since: 1962 },
  milan: { trophy: "Champions League", since: 1962 },
  "inter milan": { trophy: "Champions League", since: 1963 },
  inter: { trophy: "Champions League", since: 1963 },
  liverpool: { trophy: "Champions League", since: 1976 },
  "manchester united": { trophy: "Champions League", since: 1967 },
  "man united": { trophy: "Champions League", since: 1967 },
  juventus: { trophy: "Champions League", since: 1984 },
  ajax: { trophy: "Champions League", since: 1970 },
  benfica: { trophy: "Champions League", since: 1960 },
  porto: { trophy: "Champions League", since: 1986 },
  "fc porto": { trophy: "Champions League", since: 1986 },
  chelsea: { trophy: "Champions League", since: 2011 },
  "manchester city": { trophy: "Champions League", since: 2022 },
  "man city": { trophy: "Champions League", since: 2022 },
  "borussia dortmund": { trophy: "Champions League", since: 1996 },
  dortmund: { trophy: "Champions League", since: 1996 },
  psv: { trophy: "Champions League", since: 1987 },
  celtic: { trophy: "Champions League", since: 1966 },
  feyenoord: { trophy: "Champions League", since: 1969 },
  marseille: { trophy: "Champions League", since: 1992 },
  "aston villa": { trophy: "Champions League", since: 1981 },
  psg: { trophy: "Champions League", since: 2024 },
  "paris saint-germain": { trophy: "Champions League", since: 2024 },
  "paris saint germain": { trophy: "Champions League", since: 2024 },
  // Europa League (incl. the former UEFA Cup) for sides whose top European title is this
  sevilla: { trophy: "Europa League", since: 2005 },
  "atletico madrid": { trophy: "Europa League", since: 2009 },
  "atlético madrid": { trophy: "Europa League", since: 2009 },
  napoli: { trophy: "Europa League", since: 1988 },
  // Copa Libertadores (South America)
  "boca juniors": { trophy: "Copa Libertadores", since: 1977 },
  "river plate": { trophy: "Copa Libertadores", since: 1986 },
  flamengo: { trophy: "Copa Libertadores", since: 1981 },
  palmeiras: { trophy: "Copa Libertadores", since: 1999 },
  santos: { trophy: "Copa Libertadores", since: 1962 },
  corinthians: { trophy: "Copa Libertadores", since: 2012 },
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
