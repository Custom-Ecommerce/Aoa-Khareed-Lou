import "./dusk.css";
import { SiteFilm } from "../kit/film";
import { WebsiteMotion } from "../kit/motion";
import { EXAMPLE_STORES, NEW_COPY } from "../kit/copy";
import { ParcelCube } from "../kit/cube";
import { Awning } from "../kit/objects";
import { PAIN_OBJECT, PAINS } from "../kit/pains";
import { DevicePair, MessageBubble, Pill, PlansBlock, SHOTS, Shot, StartButton } from "../kit/parts";
import { FaqSection } from "@/components/marketing/faq/faq-section";
import { HowItWorks } from "@/components/marketing/process/how-it-works";
import type { SiteView } from "@/lib/site-content-chain";
import type { Story } from "../kit/story";


/**
 * Concept A, "Dusk". The page is one evening: a warm sky made from the accent's own tokens at the top, deepening section by section, until the call to action
 * sits in the night under a row of lit shop awnings. The memorable thing is that slow fall of light; everything else is quiet.
 */
/** Rows that keep their picture on a wide screen only: on a phone a full portal screen is too small to read, so they are a line of text. */
const MINOR = new Set<string>(["products", "analytics"]);

export function HomeDusk({ story, site }: { story: Story; site: SiteView }) {
  const w = NEW_COPY.walkthrough;
  const rows = [
    { key: "dashboard", copy: w.dashboard, shot: SHOTS.dashboard, extra: null },
    { key: "orders", copy: w.orders, shot: SHOTS.orders, extra: <MessageBubble className="cA-row-bubble" /> },
    { key: "tracking", copy: w.tracking, shot: SHOTS.orderDetail, extra: null },
    { key: "products", copy: w.products, shot: SHOTS.products, extra: null },
    { key: "analytics", copy: w.analytics, shot: SHOTS.analytics, extra: null },
    { key: "pos", copy: w.pos, shot: SHOTS.pos, extra: null },
  ] as const;
  return (
    <div className="cx cA">
        <section className="cA-sky" data-cx-pointer aria-labelledby="cA-hook">
          <div className="cx-wrap cA-hero">
            <div className="cA-hero-text">
              <p className="cA-pills">
                <Pill>ORDERS</Pill>
                <Pill>STORE</Pill>
                <Pill>POS</Pill>
              </p>
              <h1 id="cA-hook" className="cx-display cA-hook cx-enter">
                {NEW_COPY.hook.title}
              </h1>
              <p className="cx-lead cA-lead cx-enter cx-enter-2">{NEW_COPY.hook.lead}</p>
              <div className="cx-enter cx-enter-3">
                <StartButton story={story} />
              </div>
            </div>
            <div className="cA-hero-art" data-cx-scroll>
              <ParcelCube />
            </div>
          </div>
          <div className="cx-wrap cA-hero-shot cx-enter cx-enter-4">
            <Shot shot={SHOTS.dashboard} sizes="(min-width: 1280px) 1100px, 92vw" priority />
          </div>
        </section>

        <section className="cx-later cA-pains" aria-labelledby="cA-pains">
          <div className="cx-wrap cA-pains-grid">
            <div className="cA-pains-head">
              <h2 id="cA-pains" className="cx-h2">
                {NEW_COPY.painsTitle}
              </h2>
              <p className="cx-muted">{NEW_COPY.painsLead}</p>
            </div>
            <ol className="cA-pain-list">
              {PAINS.map((pain) => {
                const Drawing = PAIN_OBJECT[pain.key];
                return (
                  <li key={pain.key} className="cA-pain">
                    <Drawing className="cA-pain-ob" />
                    <div>
                      <Pill>{pain.pill}</Pill>
                      <h3 className="cx-h3">{pain.title}</h3>
                      <p className="cx-body">{pain.body}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>

        <section className="cx-later cA-turn" aria-labelledby="cA-turn">
          <div className="cx-wrap cA-turn-inner">
            <Pill>{NEW_COPY.turn.pill}</Pill>
            <h2 id="cA-turn" className="cx-display cA-turn-title">
              {story.turnTitle || NEW_COPY.turn.bridge}
            </h2>
            {story.turnLead ? <p className="cx-lead">{story.turnLead}</p> : null}
            {story.turnTitle ? <p className="cA-bridge">{NEW_COPY.turn.bridge}</p> : null}
          </div>
        </section>

        <SiteFilm />

        <section id="features" className="cx-later cA-walk" aria-labelledby="cA-walk">
          <div className="cx-wrap">
            <h2 id="cA-walk" className="cx-h2">
              {NEW_COPY.walkthroughTitle}
            </h2>
            <p className="cx-muted cA-walk-lead">{NEW_COPY.walkthroughLead}</p>
            <div className="cA-rows">
              {rows.map((row, index) => (
                <article key={row.key} className={"cA-row" + (index % 2 === 1 ? " cA-row-flip" : "") + (row.extra ? " cA-row-has-bubble" : "") + (MINOR.has(row.key) ? " cA-row-minor" : "")}>
                  <div className="cA-row-text">
                    <Pill>{row.copy.pill}</Pill>
                    <h3 className="cx-h3">{row.copy.title}</h3>
                    <p className="cx-body">{row.copy.body}</p>
                  </div>
                  <div className="cA-row-media" data-cx-scroll>
                    <Shot shot={row.shot} sizes="(min-width: 1024px) 680px, 92vw" />
                    {row.extra}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <HowItWorks site={site} />
        <section id="themes" className="cx-later cA-themes" aria-labelledby="cA-themes">
          <div className="cx-wrap">
            <Pill>{w.themes.pill}</Pill>
            <h2 id="cA-themes" className="cx-h2">
              {w.themes.title}
            </h2>
            <p className="cx-body">{w.themes.body}</p>
            <div className="cA-devices">
              {EXAMPLE_STORES.map((store) => (
                <DevicePair key={store.key} store={store.key} />
              ))}
            </div>
          </div>
        </section>

        <section id="support" className="cA-proof" aria-labelledby="cA-proof">
          <div className="cx-wrap">
            <Pill>{NEW_COPY.proof.pill}</Pill>
            <h2 id="cA-proof" className="cx-h2">
              {NEW_COPY.proof.title}
            </h2>
            <div className="cA-proof-grid">
              <div className="cA-proof-card">
                <p className="cx-body">{NEW_COPY.proof.examples}</p>
                <ul className="cA-store-list">
                  {EXAMPLE_STORES.map((store) => (
                    <li key={store.key}>
                      <span className="cA-store-name">{store.name}</span>
                      <span className="cx-muted">
                        {store.sells}, {store.theme} theme
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <PlansBlock story={story} className="cA-proof-card" />
              {story.support ? (
                <div className="cA-proof-card">
                  <Pill>{NEW_COPY.proof.supportPill}</Pill>
                  <h3 className="cx-h3">{story.support.title}</h3>
                  {story.support.description ? <p className="cx-body">{story.support.description}</p> : null}
                </div>
              ) : null}
            </div>
          </div>
        </section>

        <FaqSection site={site} />
        <section className="cA-night" aria-labelledby="cA-close">
          <div className="cA-street" aria-hidden="true">
            <Awning className="cA-awning" />
            <Awning className="cA-awning cA-awning-2" />
            <Awning className="cA-awning cA-awning-3" />
            <Awning className="cA-awning cA-awning-4" />
          </div>
          <div className="cx-wrap cA-close">
            <Pill>{NEW_COPY.closing.pill}</Pill>
            <h2 id="cA-close" className="cx-display">
              {story.closing?.title || story.turnTitle || NEW_COPY.turn.bridge}
            </h2>
            {story.closing?.lead ? <p className="cx-lead">{story.closing.lead}</p> : null}
            <StartButton story={story} label={story.closing?.cta} className="cA-night-button" />
            {story.closing?.note ? <p className="cx-small">{story.closing.note}</p> : null}
          </div>
        </section>
      <WebsiteMotion />
    </div>
  );
}
