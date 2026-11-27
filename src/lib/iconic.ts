/**
 * Shared list of legendary kits (pure data — safe on client or server). Used to
 * order the homepage "Featured now" tabs and as a signal in recommendations.
 */

/**
 * Legendary shirts, most famous first: [team (lowercase collection), season
 * start year]. Drives the order of the homepage "Featured now" tabs; a kit not
 * in the catalogue is simply skipped.
 */
export const ICONIC_KITS: [string, number][] = [
  ["brazil", 2002], // 2002 World Cup — Ronaldo
  ["argentina", 1986], // 1986 World Cup — Maradona
  ["manchester united", 1998], // 1999 treble
  ["ac milan", 2006], // 2007 Champions League — Kaká
  ["barcelona", 2008], // 2009 sextuple
  ["real madrid", 2001], // 2002 Champions League — Zidane volley
  ["france", 1998], // 1998 World Cup — Zidane
  ["italy", 2006], // 2006 World Cup
  ["netherlands", 1988], // Euro 88 — Van Basten
  ["napoli", 1987], // Maradona's Napoli
  ["inter milan", 2009], // 2010 treble
  ["juventus", 1997], // Del Piero / Zidane
  ["arsenal", 2005], // Highbury farewell — Henry
  ["liverpool", 2004], // Istanbul 2005
  ["portugal", 2004], // Euro 2004 — Figo / young Ronaldo
  ["germany", 1988], // Italia 90 champions
  ["spain", 2010], // 2010 World Cup
  ["chelsea", 2011], // 2012 Champions League
  ["bayern munich", 2000], // 2001 Champions League
  ["ajax", 1994], // 1995 Champions League
  ["england", 1996], // Euro 96
  ["nigeria", 1996], // 1996 Olympic gold
  ["japan", 1998], // first World Cup, 1998
  ["mexico", 1998], // France 98
  ["usa", 1994], // USA 94
  ["dortmund", 1997],
  ["psg", 1994],
  ["manchester city", 2013],
];

/** Index in ICONIC_KITS (0 = most famous), or -1 when the kit isn't listed. */
export function iconicIndex(team: string, year: number): number {
  const t = team.toLowerCase().trim();
  return ICONIC_KITS.findIndex(([n, y]) => n === t && y === year);
}
