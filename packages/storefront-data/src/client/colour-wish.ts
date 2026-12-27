/*
 * BUG-S16-049: the "Special Color Preferences" box of the product page. The cart has no place for a shopper's words, so they were lost. They are kept on this
 * device beside the cart, by variant, and the checkout writes them into the order notes, where the shopper can still change them and the store reads them.
 */
export type ColourWishes = Readonly<Record<string, string>>;

export const COLOUR_WISH_MAX = 100;
const KEY = "stiletto-colour-wishes";

/** The wishes with one set, or taken away when the box is empty. */
export function withColourWish(wishes: ColourWishes, variantId: string, text: string): ColourWishes {
  const { [variantId]: _old, ...rest } = wishes;
  const wish = text.trim().slice(0, COLOUR_WISH_MAX);
  return wish === "" ? rest : { ...rest, [variantId]: wish };
}

/** The lines for the order notes: only what is in the cart now. */
export function colourWishNotes(lines: ReadonlyArray<{ variantId?: string; title: string }>, wishes: ColourWishes): string {
  return lines.flatMap((line) => (line.variantId && wishes[line.variantId] ? [`Colour for ${line.title}: ${wishes[line.variantId]}`] : [])).join("\n");
}

/** A browser that keeps nothing (private mode) simply has no wishes: buying never depends on them. */
export function readColourWishes(): ColourWishes {
  try {
    const kept: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "{}");
    return typeof kept === "object" && kept !== null && !Array.isArray(kept) ? (Object.fromEntries(Object.entries(kept).filter(([, text]) => typeof text === "string")) as ColourWishes) : {};
  } catch {
    return {};
  }
}

export function rememberColourWish(variantId: string, text: string): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(withColourWish(readColourWishes(), variantId, text)));
  } catch {
    // Nothing kept: see readColourWishes.
  }
}
