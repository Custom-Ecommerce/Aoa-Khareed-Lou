import "./film.css";
import { FilmPlayer } from "./film-player";
import { FILM_BOARD_SIZE, FILM_COPY, FILM_FILES, FILM_SCENES, FILM_SIZE, filmStoryboardPath } from "./film-data";

/**
 * Sprint 15 phase 7 part D: the product film, used by every website theme (the theme only dresses it, see film.css). The poster and the step list are in the HTML,
 * so with no script, with reduced motion, or on a data-saving connection the visitor reads the same story as pictures and words. The video file is fetched only
 * when the film is on screen. A seat of fixed shape (16:9) is reserved, so nothing moves when it loads.
 */
export function SiteFilm() {
  return (
    <section className="cx-film-section" aria-labelledby="cx-film-title">
      <div className="cx-wrap cx-film">
        <div className="cx-film-head">
          <h2 id="cx-film-title" className="cx-h2">
            {FILM_COPY.title}
          </h2>
          <p className="cx-lead">{FILM_COPY.lead}</p>
        </div>
        <FilmPlayer
          video={FILM_FILES.video}
          poster={FILM_FILES.poster}
          captions={FILM_FILES.captions}
          width={FILM_SIZE.width}
          height={FILM_SIZE.height}
          copy={FILM_COPY}
        />
        {/* With no script the film cannot start: the step list takes its place. */}
        <noscript>
          <style>{".cx-film-board{display:grid}"}</style>
        </noscript>
        <div className="cx-film-board" aria-label={FILM_COPY.board}>
          <h3 className="cx-film-board-title">{FILM_COPY.board}</h3>
          <ol className="cx-film-steps">
            {FILM_SCENES.map((scene, index) => (
              <li key={scene.title} className="cx-film-step">
                {/* eslint-disable-next-line @next/next/no-img-element -- fixed small pictures, lazy; the video is the main thing */}
                <img src={filmStoryboardPath(index)} width={FILM_BOARD_SIZE.width} height={FILM_BOARD_SIZE.height} alt="" loading="lazy" decoding="async" />
                <p className="cx-film-step-title">{scene.title}</p>
                <p className="cx-film-step-text">{scene.caption}</p>
              </li>
            ))}
          </ol>
          <p className="cx-film-note">{FILM_COPY.boardNote}</p>
        </div>
      </div>
    </section>
  );
}
