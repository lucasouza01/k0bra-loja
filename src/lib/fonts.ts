import { Anton, Inter, JetBrains_Mono } from "next/font/google";

/**
 * Brand typefaces, self-hosted at build time by `next/font`.
 * - Anton: oversized condensed display headlines.
 * - Inter: body / UI text.
 * - JetBrains Mono: prices, labels and other "technical" details.
 */
export const anton = Anton({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-display",
  display: "swap",
});

export const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});
