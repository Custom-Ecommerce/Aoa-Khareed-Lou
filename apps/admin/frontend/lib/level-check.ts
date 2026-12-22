/**
 * When the console re-reads who the operator is after a refused (403) read (S12-B5, S12-B8).
 *
 * At once, but at most once per `gapMs`, so a page that is refused for good cannot loop. A refusal inside the gap is not forgotten: ONE check
 * runs when the gap ends. So a level changed twice in a row is still noticed within `gapMs` of the refused read, without another click.
 * `wait: false` is for a screen that already asked: its next refusal is most likely the echo of the check itself, so it is not queued again.
 */
export const LEVEL_CHECK_GAP_MS = 30_000;

export function createLevelCheck(
  gapMs: number = LEVEL_CHECK_GAP_MS,
  now: () => number = Date.now,
  later: (run: () => void, ms: number) => void = (run, ms) => void setTimeout(run, ms),
): (check: () => void, options?: { wait?: boolean }) => void {
  let last: number | null = null;
  let waiting = false;
  let latest: () => void = () => {};
  return (check, options = {}) => {
    latest = check;
    const wait = last === null ? 0 : last + gapMs - now();
    if (wait <= 0) {
      last = now();
      check();
    } else if (!waiting && options.wait !== false) {
      waiting = true;
      later(() => {
        waiting = false;
        // Another refused read may have run the check meanwhile (a late timer): then this one has nothing to add.
        if (last !== null && now() - last < gapMs) return;
        last = now();
        latest();
      }, wait);
    }
  };
}
