/**
 * Sprint 15 phase 7 part D: the product film of the home page. The film is made ONLY from real screens of the seller portal and of the example storefronts (the
 * throwaway example data of Sprint 15 phase 5D): a scripted screenshot sequence with camera moves and cross-fades, encoded by a browser (no ffmpeg on the build PC).
 * Nothing is drawn, generated or invented, there is no sound, and every scene carries the label "Example store". The words below are the captions (WebVTT in
 * public/website/film/film.en.vtt carries the same text and times; a test keeps the three in step) and are NEW copy: APPROVAL needed, like NEW_COPY.
 */
import { lookFile, type Look } from "./looks";

export const FILM_BASE = "/website/film";

/**
 * Phase 7B part C: the film, its poster and its step pictures exist in every look (accent x light/dark, kit/looks.ts), each taken from the real portal in that look:
 * film-claude-light.webm, poster-claude-light.webp, storyboard-claude-light-1.webp, and so on. Only the files of the look on screen are ever fetched. The captions
 * file is the same for all of them.
 */
export const FILM_FILES = {
  /** Without the look and the extension: lookFile(FILM_FILES.video, look, "webm"). */
  video: `${FILM_BASE}/film`,
  poster: `${FILM_BASE}/poster`,
  captions: `${FILM_BASE}/film.en.vtt`,
} as const;

export const FILM_SIZE = { width: 1280, height: 720 } as const;
export const FILM_BOARD_SIZE = { width: 640, height: 360 } as const;

/** The file-size budget of the film assets, in bytes (checked by a test). */
export const FILM_BUDGET = { video: 2_500_000, poster: 60_000, storyboardFrame: 30_000 } as const;

export const FILM_SCENES = [
  { start: 0, end: 8, title: "Start the day", caption: "Start the day on your dashboard. What needs your attention is listed first." },
  { start: 8, end: 16, title: "Orders arrive", caption: "Orders arrive in one list, each with its status." },
  { start: 16, end: 24, title: "Confirm the order", caption: "A new Cash on Delivery order waits for you to confirm it." },
  { start: 24, end: 32, title: "Message on WhatsApp", caption: "AoaKhareedLou prepares the WhatsApp message in English and Urdu. You open it in WhatsApp and send it yourself." },
  { start: 32, end: 40, title: "Print the label", caption: "Print the shipping label with the Cash on Delivery amount on it." },
  { start: 40, end: 47, title: "Track the parcel", caption: "Add the courier and tracking number to the order, so you and your customer can follow it." },
  { start: 47, end: 54, title: "Handle a return", caption: "When a customer asks for a return, approve it, record what came back, and record the refund you paid." },
  { start: 54, end: 62, title: "Sell at the counter", caption: "Ring up a counter sale on the same screen. It takes stock from the same counts your store shows." },
  { start: 62, end: 72, title: "Your store, on phones", caption: "Your store is live on phones. These are our four example stores, one in each store theme." },
] as const;

export const FILM_DURATION_SECONDS = 72;

export const FILM_COPY = {
  label: "Example store",
  title: "A day in the portal, in about a minute",
  lead: "Real screens of the product, filled with an example store we set up for this page. No sound; the words are on screen.",
  play: "Play film",
  pause: "Pause film",
  captionsOn: "Hide captions",
  captionsOff: "Show captions",
  board: "The film as steps",
  boardNote: "Example store. The names, phone numbers and orders are invented for the example.",
  videoLabel: "Product film: a day in the AoaKhareedLou seller portal, with captions",
} as const;

export const filmStoryboardPath = (index: number, look: Look): string => `${FILM_BASE}/storyboard-${look}-${index + 1}.webp`;

/** The film file of a look (the video, the poster). */
export const filmVideoPath = (look: Look): string => lookFile(FILM_FILES.video, look, "webm");
export const filmPosterPath = (look: Look): string => lookFile(FILM_FILES.poster, look, "webp");
