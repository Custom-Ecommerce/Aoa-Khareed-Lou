/*
 * BUG-S16-086: a name made of only invisible characters (zero width spaces, direction marks, joiners) passes a length check but shows as nothing. Inside a real
 * text those characters are normal (Urdu, emoji), so they are never removed: a text only has to hold something a person can see.
 */
const VISIBLE = /[^\p{Z}\p{Cc}\p{Cf}]/u;

export function hasVisibleText(value: string): boolean {
  return VISIBLE.test(value);
}
