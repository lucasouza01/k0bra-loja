// Example customer reviews shown in the media gallery on /recent.
//
// HONESTY: these are illustrative PLACEHOLDER reviews, not genuine customer
// testimonials — the UI labels the gallery as example content and never claims
// they are real. They exist so the owner can see the gallery populated and then
// replace them with real reviews. The photo shown for each is the store's OWN
// product image (or the generated graphic) — never a third-party or stock photo
// of a person. `productName` is matched to a live catalogue product at render
// time (see src/lib/reviews.ts); a review with no catalogue match is not shown.
export type Review = {
  id: string;
  productName: string; // matched (by normalised name) to a catalogue product
  author: string; // display name (example content)
  rating: number; // 1–5
  title?: string;
  text: string;
  date: string; // YYYY-MM-DD
};

export const REVIEWS: Review[] = [
  {
    id: "r1",
    productName: "Napoli 98/99",
    author: "M. R.",
    rating: 5,
    title: "Exactly as pictured",
    text: "The colours and crest detail match the photos perfectly. Heavy, quality fabric — my favourite in the collection.",
    date: "2026-10-18",
  },
  {
    id: "r2",
    productName: "Liverpool 95/96",
    author: "T. A.",
    rating: 5,
    title: "A proper classic",
    text: "Fit is true to size and the print is clean. Exactly the era I wanted on the shelf.",
    date: "2026-10-12",
  },
  {
    id: "r3",
    productName: "Real Madrid 12/13",
    author: "J. P.",
    rating: 4,
    title: "Great shirt",
    text: "Lovely material and stitching. Dropped a star only because I'd have liked one more size option.",
    date: "2026-10-09",
  },
  {
    id: "r4",
    productName: "AC Milan 06/07",
    author: "L. S.",
    rating: 5,
    title: "Stunning red & black",
    text: "The stripes are crisp and the weight feels premium. Looks superb framed.",
    date: "2026-10-05",
  },
  {
    id: "r5",
    productName: "Brazil 10/11",
    author: "C. F.",
    rating: 5,
    title: "Bright and bold",
    text: "The yellow is rich and the badge detailing is spot on. Really happy with it.",
    date: "2026-09-30",
  },
  {
    id: "r6",
    productName: "Arsenal 99/00",
    author: "D. K.",
    rating: 4,
    title: "Nice retro piece",
    text: "Comfortable and well made. Collar sits nicely. Would buy from here again.",
    date: "2026-09-26",
  },
  {
    id: "r7",
    productName: "Inter Milan 93/94",
    author: "A. V.",
    rating: 5,
    title: "Better than expected",
    text: "Fabric quality surprised me for the price. The blue and black is deep and even.",
    date: "2026-09-22",
  },
  {
    id: "r8",
    productName: "Portugal 97/98",
    author: "R. M.",
    rating: 5,
    title: "Perfect",
    text: "Clean print, true sizing, great feel. Exactly what I hoped for.",
    date: "2026-09-15",
  },
];
