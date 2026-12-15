/**
 * Sprint 15 phase 7: the persisted "last good" copy of the platform look (step 3 of the chain in lib/platform-appearance-chain.ts). One tiny JSON file next to
 * the Site content's copy (same folder, same rules: lib/site-content-store.ts). Written atomically, skipped when nothing changed, and every failure is swallowed:
 * a disk that cannot be written never breaks a page.
 */
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { PlatformAppearance } from "./platform-appearance-chain";

export const APPEARANCE_FILE = "platform-appearance.json";
/** A copy bigger than this is not read back (a corrupt or hostile file). */
const MAX_BYTES = 4096;

export interface AppearanceStore {
  read(): Promise<unknown | null>;
  write(appearance: PlatformAppearance): Promise<void>;
}

export function createAppearanceStore(dir: string): AppearanceStore {
  const file = join(dir, APPEARANCE_FILE);
  let last = "";
  return {
    async read() {
      try {
        const text = await readFile(file, "utf8");
        if (text.length > MAX_BYTES) return null;
        const parsed = JSON.parse(text) as { data?: unknown };
        return typeof parsed === "object" && parsed !== null && "data" in parsed ? parsed.data : null;
      } catch {
        return null;
      }
    },
    async write(appearance) {
      try {
        const key = JSON.stringify([appearance.theme, appearance.font, appearance.website, appearance.name]);
        if (key === last) return;
        await mkdir(dir, { recursive: true });
        const temporary = file + "." + process.pid + ".tmp";
        await writeFile(temporary, JSON.stringify({ savedAt: new Date().toISOString(), data: appearance }), "utf8");
        await rename(temporary, file);
        last = key;
      } catch {
        /* the copy is a safety net: a failed write is not a failed page */
      }
    },
  };
}
