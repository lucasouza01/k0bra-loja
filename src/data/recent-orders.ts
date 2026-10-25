// Snapshot of recent store orders (imported from the shop's order export).
// PRIVACY: customer emails/names are intentionally NOT included — only the
// order number, date, status, items and total. Items are matched to catalogue
// products at render time (see src/lib/recent.ts) so they can be added to the
// cart; unmatched names are shown without a buy button (nothing is invented).
export type RecentOrder = {
  number: string;
  date: string; // YYYY-MM-DD
  status: string; // delivered | shipped | processing | pending | cancelled
  items: string[]; // product names as sold
  totalEur: number;
};

export const RECENT_ORDERS: RecentOrder[] = [
  {"number": "K0-1390", "date": "2026-10-20", "status": "shipped", "items": ["Betis 00/01", "Napoli 98/99", "Real Madrid 12/13"], "totalEur": 135},
  {"number": "K0-1369", "date": "2026-10-17", "status": "pending", "items": ["Liverpool 95/96"], "totalEur": 45},
  {"number": "K0-1379", "date": "2026-10-16", "status": "delivered", "items": ["Athletic Bilbao 11/12", "Barcelona 15/16"], "totalEur": 90},
  {"number": "K0-1368", "date": "2026-10-15", "status": "delivered", "items": ["Manchester United 04/06"], "totalEur": 45},
  {"number": "K0-1385", "date": "2026-10-13", "status": "delivered", "items": ["Napoli 88/89", "Fiorentina 99/00", "Bayern Munich 98/99"], "totalEur": 135},
  {"number": "K0-1381", "date": "2026-10-11", "status": "cancelled", "items": ["Juventus 02/03"], "totalEur": 45},
  {"number": "K0-1382", "date": "2026-10-11", "status": "delivered", "items": ["Brazil 10/11"], "totalEur": 45},
  {"number": "K0-1391", "date": "2026-10-11", "status": "shipped", "items": ["Betis 91/92", "Portugal 97/98", "AC Milan 97/98"], "totalEur": 135},
  {"number": "K0-1371", "date": "2026-10-09", "status": "delivered", "items": ["Mallorca 25/26", "Ajax 94/95"], "totalEur": 90},
  {"number": "K0-1372", "date": "2026-10-05", "status": "delivered", "items": ["Tottenham 06/07", "Dortmund 97/98"], "totalEur": 90},
  {"number": "K0-1386", "date": "2026-10-03", "status": "delivered", "items": ["Athetic Bilbao 01/03"], "totalEur": 45},
  {"number": "K0-1387", "date": "2026-10-03", "status": "processing", "items": ["Manchester United 96/98", "Argentina 98/99", "Chelsea 06/08"], "totalEur": 135},
  {"number": "K0-1388", "date": "2026-10-03", "status": "cancelled", "items": ["Elche 25/26"], "totalEur": 45},
  {"number": "K0-1370", "date": "2026-10-01", "status": "shipped", "items": ["Arsenal 99/00", "Newcastle 95/96", "Inter Milan 07/08"], "totalEur": 135},
  {"number": "K0-1377", "date": "2026-09-29", "status": "delivered", "items": ["Sevilla 03/04"], "totalEur": 45},
  {"number": "K0-1383", "date": "2026-09-25", "status": "delivered", "items": ["Arsenal 99/00", "England 82/83"], "totalEur": 90},
  {"number": "K0-1384", "date": "2026-09-25", "status": "shipped", "items": ["Inter Milan 93/94"], "totalEur": 45},
  {"number": "K0-1375", "date": "2026-09-24", "status": "delivered", "items": ["Olympique Lyon 00/01", "Juventus 12/13"], "totalEur": 90},
  {"number": "K0-1378", "date": "2026-09-23", "status": "cancelled", "items": ["Palmeiras 99/00"], "totalEur": 45},
  {"number": "K0-1389", "date": "2026-09-21", "status": "delivered", "items": ["AC Milan 06/07"], "totalEur": 45},
  {"number": "K0-1376", "date": "2026-09-19", "status": "delivered", "items": ["Colombia 90/91", "Juventus 02/03"], "totalEur": 90},
  {"number": "K0-1373", "date": "2026-09-12", "status": "delivered", "items": ["USA 14/15", "Juventus 98/99"], "totalEur": 90},
  {"number": "K0-1374", "date": "2026-09-05", "status": "delivered", "items": ["Real Madrid 15/16"], "totalEur": 45},
  {"number": "K0-1367", "date": "2026-09-03", "status": "delivered", "items": ["Germany 96/97"], "totalEur": 45},
  {"number": "K0-1380", "date": "2026-09-02", "status": "cancelled", "items": ["Juventus 04/05", "Real Madrid 09/10"], "totalEur": 90},
];

