import { Archivo, Inter, JetBrains_Mono } from "next/font/google";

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
