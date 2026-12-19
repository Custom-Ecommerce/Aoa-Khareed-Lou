/** Sprint 15 phase 8: what the sticky save bar says. One place decides, so every form tells the same story (and a test can check it). */
export type SaveBarState = "saving" | "blocked" | "unsaved" | "saved" | "idle";

export function saveBarState(input: { dirty: boolean; saving: boolean; disabledReason?: string | null; savedAt?: boolean }): SaveBarState {
  if (input.saving) return "saving";
  if (input.disabledReason) return "blocked";
  if (input.dirty) return "unsaved";
  if (input.savedAt) return "saved";
  return "idle";
}

/** The Save button is on only when something changed, nothing blocks it and nothing is already being saved. */
export function canSave(input: { dirty: boolean; saving: boolean; disabledReason?: string | null }): boolean {
  return input.dirty && !input.saving && !input.disabledReason;
}
