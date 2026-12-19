/*
 * S15 phase 10: each storefront theme's OWN two faces, for the "Theme default" card of the Online store page's Fonts section only. The same faces the
 * storefront loads through next/font (apps/storefront/lib/theme-fonts*.ts); Next downloads them once while building and serves them from the portal itself.
 * preload is off: a face is fetched only when that card is on screen for that theme. The other pairings' faces are the self-hosted /store-fonts/v1/ files.
 */
import { Bebas_Neue, Bodoni_Moda, Bricolage_Grotesque, Figtree, Hanken_Grotesk, Manrope, Marcellus, Space_Mono } from "next/font/google";

const stilettoHeading = Bebas_Neue({ weight: "400", subsets: ["latin"], variable: "--own-stiletto-heading", display: "swap", preload: false });
const stilettoText = Space_Mono({ weight: ["400", "700"], subsets: ["latin"], variable: "--own-stiletto-text", display: "swap", preload: false });
const milliHeading = Marcellus({ weight: "400", subsets: ["latin", "latin-ext"], variable: "--own-milli-heading", display: "swap", preload: false });
const milliText = Manrope({ subsets: ["latin", "latin-ext"], variable: "--own-milli-text", display: "swap", preload: false });
const rangHeading = Bricolage_Grotesque({ subsets: ["latin", "latin-ext"], variable: "--own-rang-heading", display: "swap", preload: false });
const rangText = Figtree({ subsets: ["latin", "latin-ext"], variable: "--own-rang-text", display: "swap", preload: false });
const noorHeading = Bodoni_Moda({ subsets: ["latin", "latin-ext"], variable: "--own-noor-heading", display: "swap", preload: false });
const noorText = Hanken_Grotesk({ subsets: ["latin", "latin-ext"], variable: "--own-noor-text", display: "swap", preload: false });

/** The variable classes of one theme's own faces (put on the Fonts section), and the stacks its "Theme default" card draws with. */
export const STORE_OWN_FONTS: Readonly<Record<string, { className: string; heading: string; text: string }>> = {
  stiletto: { className: stilettoHeading.variable + " " + stilettoText.variable, heading: "var(--own-stiletto-heading), Impact, sans-serif", text: "var(--own-stiletto-text), ui-monospace, monospace" },
  milli: { className: milliHeading.variable + " " + milliText.variable, heading: "var(--own-milli-heading), serif", text: "var(--own-milli-text), sans-serif" },
  rang: { className: rangHeading.variable + " " + rangText.variable, heading: "var(--own-rang-heading), sans-serif", text: "var(--own-rang-text), sans-serif" },
  noor: { className: noorHeading.variable + " " + noorText.variable, heading: "var(--own-noor-heading), Georgia, serif", text: "var(--own-noor-text), sans-serif" },
};
