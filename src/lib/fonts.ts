import { Archivo, Inter, JetBrains_Mono, Playfair_Display, Dancing_Script } from "next/font/google";

/**
 * Brand typefaces, self-hosted at build time by `next/font`.
 * - Archivo: heavy grotesque display headlines (Nike-style bold, uppercase).
 * - Inter: body / UI text.
 * - JetBrains Mono: prices, labels and other "technical" details.
 */
export const archivo = Archivo({
  subsets: ["latin"],
  weight: ["600", "700", "800", "900"],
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

/** Elegant editorial display (italic serif) for stylised headlines. */
export const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  style: ["italic", "normal"],
  variable: "--font-fancy",
  display: "swap",
});

/** Handwritten cursive script for the hero headline over the image. */
export const handwriting = Dancing_Script({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-hand",
  display: "swap",
});
