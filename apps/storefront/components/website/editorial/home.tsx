import "./editorial.css";
import { SiteFilm } from "../kit/film";
import { WebsiteMotion } from "../kit/motion";
import { EXAMPLE_LEDGER, EXAMPLE_STORES, NEW_COPY } from "../kit/copy";
import { PAINS } from "../kit/pains";
import { DevicePair, MessageBubble, Pill, PlansBlock, SHOTS, Shot, StartButton } from "../kit/parts";
import { FaqSection } from "@/components/marketing/faq/faq-section";
import { HowItWorks } from "@/components/marketing/process/how-it-works";
import type { SiteView } from "@/lib/site-content-chain";
import type { Story } from "../kit/story";


/** Roman numerals for the chapter headings, as many as the page has (never a fixed five). */
function roman(n: number): string {
  const table: Array<[number, string]> = [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
  let rest = n;
  let out = "";
  for (const [value, glyph] of table) while (rest >= value) { out += glyph; rest -= value; }
  return out;
}

/**
 * Concept B, "Editorial". A paper page in chapters, set large in the heading face. The memorable thing is the copybook: the example store's orders written by
 * hand in the first screen, and the same orders again in the real portal a chapter later. The product screens lie on the paper with a slight 3D tilt that
 * settles as they scroll into place and leans toward a fine pointer.
 */
export function HomeEditorial({ story, site }: { story: Story; site: SiteView }) {
  let chapters = 0;
  const chapter = (): string => roman(++chapters);
  const w = NEW_COPY.walkthrough;
  const day = [
    { key: "dashboard", copy: w.dashboard, shot: SHOTS.dashboard },
    { key: "tracking", copy: w.tracking, shot: SHOTS.orderDetail },
    { key: "products", copy: w.products, shot: SHOTS.products },
    { key: "analytics", copy: w.analytics, shot: SHOTS.analytics },
    { key: "pos", copy: w.pos, shot: SHOTS.pos },
  ] as const;
  return (
    <div className="cx cB">
        <section className="cB-hero" aria-labelledby="cB-hook">
          <div className="cx-wrap cB-hero-grid">
            <div className="cB-hero-text">
              <p className="cB-pills">
                <Pill>ORDERS</Pill>
                <Pill>STORE</Pill>
                <Pill>POS</Pill>
              </p>
              <h1 id="cB-hook" className="cx-display cB-hook cx-enter">
                {NEW_COPY.hook.title}
              </h1>
              <p className="cx-lead cx-enter cx-enter-2">{NEW_COPY.hook.lead}</p>
              <div className="cx-enter cx-enter-3">
                <StartButton story={story} />
              </div>
            </div>
            <figure className="cB-copybook cx-enter cx-enter-2" data-cx-pointer>
              <div className="cB-copybook-page">
                <ol className="cB-ledger">
                  {EXAMPLE_LEDGER.rows.map((row) => (
                    <li key={row.name}>
                      <span className="cB-ledger-name">{row.name}</span>
                      <span>{row.city}</span>
                      <span className="cx-num">{row.total}</span>
                      <span className="cB-ledger-note">{row.note}</span>
                    </li>
                  ))}
                </ol>
              </div>
              <figcaption className="cx-small cx-muted">
                {EXAMPLE_LEDGER.caption}. {NEW_COPY.walkthrough.label}.
              </figcaption>
            </figure>
          </div>
        </section>

        <section className="cx-later cB-chapter" aria-labelledby="cB-pains">
          <div className="cx-wrap">
            <header className="cB-chapter-head">
              <span className="cB-numeral" aria-hidden="true">
                {chapter()}
              </span>
              <h2 id="cB-pains" className="cx-h2">
                {NEW_COPY.painsTitle}
              </h2>
              <p className="cx-muted">{NEW_COPY.painsLead}</p>
            </header>
            <ol className="cB-pains">
              {PAINS.map((pain) => (
                <li key={pain.key} className="cB-pain">
                  <Pill>{pain.pill}</Pill>
                  <h3 className="cB-pain-title">{pain.title}</h3>
                  <p className="cx-body">{pain.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="cx-later cB-chapter cB-turn" aria-labelledby="cB-turn">
          <div className="cx-wrap">
            <header className="cB-chapter-head">
              <span className="cB-numeral" aria-hidden="true">
                {chapter()}
              </span>
              <Pill>{NEW_COPY.turn.pill}</Pill>
            </header>
            <h2 id="cB-turn" className="cx-display cB-turn-title">
              {story.turnTitle || NEW_COPY.turn.bridge}
            </h2>
            {story.turnLead ? <p className="cx-lead">{story.turnLead}</p> : null}
            <div className="cB-turn-grid">
              <div className="cB-tilt" data-cx-scroll data-cx-pointer>
                <Shot shot={SHOTS.orders} sizes="(min-width: 1024px) 760px, 92vw" />
              </div>
              <div className="cB-turn-side">
                <Pill>{w.orders.pill}</Pill>
                <h3 className="cx-h3">{w.orders.title}</h3>
                <p className="cx-body">{w.orders.body}</p>
                <MessageBubble />
              </div>
            </div>
          </div>
        </section>

        <SiteFilm />

        <section id="features" className="cx-later cB-chapter" aria-labelledby="cB-day">
          <div className="cx-wrap">
            <header className="cB-chapter-head">
              <span className="cB-numeral" aria-hidden="true">
                {chapter()}
              </span>
              <h2 id="cB-day" className="cx-h2">
                {NEW_COPY.walkthroughTitle}
              </h2>
              <p className="cx-muted">{NEW_COPY.walkthroughLead}</p>
            </header>
            <div className="cB-day">
              {day.map((item, index) => (
                <article key={item.key} className={"cB-day-item" + (index % 2 === 1 ? " cB-day-flip" : "")}>
                  <div className="cB-day-text">
                    <Pill>{item.copy.pill}</Pill>
                    <h3 className="cB-pain-title">{item.copy.title}</h3>
                    <p className="cx-body">{item.copy.body}</p>
                  </div>
                  <div className="cB-tilt" data-cx-scroll data-cx-pointer>
                    <Shot shot={item.shot} sizes="(min-width: 1024px) 720px, 92vw" />
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <HowItWorks site={site} />
        <section id="themes" className="cx-later cB-chapter" aria-labelledby="cB-themes">
          <div className="cx-wrap">
            <header className="cB-chapter-head">
              <span className="cB-numeral" aria-hidden="true">
                {chapter()}
              </span>
              <Pill>{w.themes.pill}</Pill>
              <h2 id="cB-themes" className="cx-h2">
                {w.themes.title}
              </h2>
              <p className="cx-muted">{w.themes.body}</p>
            </header>
            <div className="cB-devices">
              {EXAMPLE_STORES.map((store) => (
                <DevicePair key={store.key} store={store.key} />
              ))}
            </div>
          </div>
        </section>

        <section id="support" className="cB-chapter" aria-labelledby="cB-proof">
          <div className="cx-wrap">
            <header className="cB-chapter-head">
              <span className="cB-numeral" aria-hidden="true">
                {chapter()}
              </span>
              <Pill>{NEW_COPY.proof.pill}</Pill>
              <h2 id="cB-proof" className="cx-h2">
                {NEW_COPY.proof.title}
              </h2>
            </header>
            <div className="cB-proof">
              <div>
                <p className="cx-body">{NEW_COPY.proof.examples}</p>
                <dl className="cB-stores">
                  {EXAMPLE_STORES.map((store) => (
                    <div key={store.key}>
                      <dt>{store.name}</dt>
                      <dd className="cx-muted">
                        {store.sells}. {store.theme} theme. “{store.headline}”
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
              <PlansBlock story={story} />
              {story.support ? (
                <div>
                  <Pill>{NEW_COPY.proof.supportPill}</Pill>
                  <h3 className="cx-h3">{story.support.title}</h3>
                  {story.support.description ? <p className="cx-body">{story.support.description}</p> : null}
                </div>
              ) : null}
            </div>
          </div>
        </section>

        <FaqSection site={site} />
        <section className="cB-close" aria-labelledby="cB-close">
          <div className="cx-wrap">
            <Pill>{NEW_COPY.closing.pill}</Pill>
            <h2 id="cB-close" className="cx-display cB-close-title">
              {story.closing?.title || story.turnTitle || NEW_COPY.turn.bridge}
            </h2>
            {story.closing?.lead ? <p className="cx-lead">{story.closing.lead}</p> : null}
            <StartButton story={story} label={story.closing?.cta} className="cB-close-button" />
            {story.closing?.note ? <p className="cx-small">{story.closing.note}</p> : null}
          </div>
        </section>
      <WebsiteMotion />
    </div>
  );
}
