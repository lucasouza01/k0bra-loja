import { Archivo, Inter, JetBrains_Mono, Playfair_Display, Dancing_Script } from "next/font/google";
import localFont from "next/font/local";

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

/** Propaganda — soviet-poster display face (self-hosted, free/commercial OK). */
export const propaganda = localFont({
  src: "../assets/fonts/propaganda.ttf",
  variable: "--font-propaganda",
  display: "swap",
});

/** Engravier Initials — ornamental engraved capitals (self-hosted). */
export const engravier = localFont({
  src: "../assets/fonts/engravier.ttf",
  variable: "--font-engravier",
  display: "swap",
});

/** Universal Serif — display serif (self-hosted). */
export const universalSerif = localFont({
  src: "../assets/fonts/universal-serif.ttf",
  variable: "--font-universal",
  display: "swap",
});
