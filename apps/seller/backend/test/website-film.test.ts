import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { FILM_BUDGET, FILM_DURATION_SECONDS, FILM_FILES, FILM_SCENES, filmPosterPath, filmStoryboardPath, filmVideoPath } from '../../../storefront/components/website/kit/film-data';
import { LOOKS } from '../../../storefront/components/website/kit/looks';

// Sprint 15 phase 7 part D: the product film. The film is real product footage with captions, no sound, and it must stay small and calm. These tests keep the
// captions file, the scene list, the picture files and the three themes' homepages in step.

const STOREFRONT = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', '..', 'storefront');
const read = (path: string) => readFile(join(STOREFRONT, path), 'utf8');
const publicPath = (url: string) => join('public', url);

function cues(vtt: string): Array<{ start: number; end: number; text: string }> {
  const seconds = (stamp: string) => {
    const [h, m, s] = stamp.split(':').map(Number);
    return h! * 3600 + m! * 60 + s!;
  };
  return vtt
    .split(/\n\s*\n/)
    .map((block) => block.trim().split('\n'))
    .filter((lines) => lines.some((line) => line.includes('-->')))
    .map((lines) => {
      const at = lines.findIndex((line) => line.includes('-->'));
      const [from, to] = lines[at]!.split('-->').map((part) => part.trim());
      return { start: seconds(from!), end: seconds(to!), text: lines.slice(at + 1).join(' ') };
    });
}

test('the English captions file has one cue per scene, with the scene\'s own times and words, and the scenes run without gaps for 45 to 75 seconds', async () => {
  const vtt = await read(publicPath(FILM_FILES.captions));
  assert.match(vtt, /^WEBVTT\n/);
  const list = cues(vtt);
  assert.equal(list.length, FILM_SCENES.length);
  list.forEach((cue, i) => {
    assert.equal(cue.start, FILM_SCENES[i]!.start, `cue ${i + 1} start`);
    assert.equal(cue.end, FILM_SCENES[i]!.end, `cue ${i + 1} end`);
    assert.equal(cue.text, FILM_SCENES[i]!.caption, `cue ${i + 1} words`);
  });
  FILM_SCENES.forEach((scene, i) => {
    if (i > 0) assert.equal(scene.start, FILM_SCENES[i - 1]!.end, 'no gap between scenes');
  });
  assert.equal(FILM_SCENES.at(-1)!.end, FILM_DURATION_SECONDS);
  assert.ok(FILM_DURATION_SECONDS >= 45 && FILM_DURATION_SECONDS <= 75);
});

test('the film files exist for all six looks (three accents x light and dark) and stay inside the file-size budget: the video, the poster and every step picture', async () => {
  assert.equal(LOOKS.length, 6);
  for (const look of LOOKS) {
    assert.ok((await stat(join(STOREFRONT, publicPath(filmVideoPath(look))))).size <= FILM_BUDGET.video, `film ${look}`);
    assert.ok((await stat(join(STOREFRONT, publicPath(filmPosterPath(look))))).size <= FILM_BUDGET.poster, `poster ${look}`);
    for (let i = 0; i < FILM_SCENES.length; i++) {
      const size = (await stat(join(STOREFRONT, publicPath(filmStoryboardPath(i, look))))).size;
      assert.ok(size > 0 && size <= FILM_BUDGET.storyboardFrame, `step picture ${i + 1} (${look}): ${size} bytes`);
    }
    // A WebM file starts with the EBML header.
    const head = await readFile(join(STOREFRONT, publicPath(filmVideoPath(look))));
    assert.equal(head.subarray(0, 4).toString('hex'), '1a45dfa3', look);
  }
});

test('phase 7B part C: the film, the poster and the step pictures are chosen by the look of the page, and only the matching file is fetched', async () => {
  const player = await read('components/website/kit/film-player.tsx');
  assert.match(player, /currentLook\(/);
  assert.match(player, /lookFile\(videoBase, look, "webm"\)/);
  assert.match(player, /attached && look !== null/, 'no file is fetched before the look is known');
  assert.match(player, /data-look=\{each\}/);
  const film = await read('components/website/kit/film.tsx');
  assert.match(film, /LOOKS\.map/);
  const css = await read('components/website/kit.css');
  assert.match(css, /\.cx-look \{ display: none; \}/);
  for (const look of LOOKS) assert.ok(css.includes(`.cx-look[data-look="${look}"]`), look);
});

test('the player is quiet and kind: muted, no sound track, loads only when seen, captions on, a pause button, reduced motion and data saving show pictures only', async () => {
  const player = await read('components/website/kit/film-player.tsx');
  assert.match(player, /\bmuted\b/);
  assert.match(player, /preload="none"/);
  assert.match(player, /<track kind="captions" srcLang="en"/);
  assert.match(player, /motionAllowed\(\)/);
  assert.match(player, /saveData/);
  assert.match(player, /IntersectionObserver/);
  assert.match(player, /heldByVisitor/);
  assert.doesNotMatch(player, /\bautoPlay\b|\bloop\b|muted=\{false\}|volume/);
  const film = await read('components/website/kit/film.tsx');
  assert.match(film, /alt=""/);
  assert.match(film, /loading="lazy"/);
  const css = await read('components/website/kit/film.css');
  assert.match(css, /prefers-reduced-motion: reduce\) \{ \.cx-film-board \{ display: grid; \}/);
  assert.match(css, /data-motion="reduced"/);
});

test('all three website themes show the same film, labelled as an example store', async () => {
  for (const theme of ['dusk', 'editorial', 'playful']) {
    const home = await read(`components/website/${theme}/home.tsx`);
    assert.match(home, /<SiteFilm \/>/, theme);
  }
  const data = await read('components/website/kit/film-data.ts');
  assert.match(data, /label: "Example store"/);
});
