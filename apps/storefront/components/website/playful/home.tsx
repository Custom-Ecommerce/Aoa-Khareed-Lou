import "./playful.css";
import { SiteFilm } from "../kit/film";
import { WebsiteMotion } from "../kit/motion";
import { EXAMPLE_STORES, NEW_COPY } from "../kit/copy";
import { ParcelCube, SpinningCoin } from "../kit/cube";
import { ChatBubble, PriceTag, Receipt, ShoppingBag } from "../kit/objects";
import { PAIN_OBJECT, PAINS } from "../kit/pains";
import { DevicePair, MessageBubble, Pill, PlansBlock, SHOTS, Shot, StartButton } from "../kit/parts";
import { FaqSection } from "@/components/marketing/faq/faq-section";
import { HowItWorks } from "@/components/marketing/process/how-it-works";
import type { SiteView } from "@/lib/site-content-chain";
import type { Story } from "../kit/story";


/** The colour block of each pain card, from the accent's own surfaces (each pair checked for contrast by check:contrast). */
const PAIN_BLOCK = ["cC-on-card", "cC-on-tint", "cC-on-primary", "cC-on-muted", "cC-on-tint"] as const;

/**
 * Concept C, "Playful 3D". Bold blocks of the accent's colours, chunky cards with a hard offset edge, and objects with real depth: a 3D parcel box in the first
 * screen that leans toward the pointer and turns as you scroll, a spinning coin, and flat objects that drift at different depths. The memorable thing is the
 * box; the rest is colour and weight.
 */
export function HomePlayful({ story, site }: { story: Story; site: SiteView }) {
  const w = NEW_COPY.walkthrough;
  const panels = [
    { key: "dashboard", copy: w.dashboard, shot: SHOTS.dashboard, block: "cC-on-tint" },
    { key: "orders", copy: w.orders, shot: SHOTS.orders, block: "cC-on-primary" },
    { key: "tracking", copy: w.tracking, shot: SHOTS.orderDetail, block: "cC-on-muted" },
    { key: "products", copy: w.products, shot: SHOTS.products, block: "cC-on-tint" },
    { key: "analytics", copy: w.analytics, shot: SHOTS.analytics, block: "cC-on-card" },
    { key: "pos", copy: w.pos, shot: SHOTS.pos, block: "cC-on-primary" },
  ] as const;
  return (
    <div className="cx cC">
        <section className="cC-hero cC-on-primary" data-cx-pointer data-cx-scroll aria-labelledby="cC-hook">
          <div className="cx-wrap cC-hero-grid">
            <div className="cC-hero-text">
              <p className="cC-pills">
                <Pill>ORDERS</Pill>
                <Pill>STORE</Pill>
                <Pill>POS</Pill>
              </p>
              <h1 id="cC-hook" className="cx-display cC-hook cx-enter">
                {NEW_COPY.hook.title}
              </h1>
              <p className="cx-lead cx-enter cx-enter-2">{NEW_COPY.hook.lead}</p>
              <div className="cx-enter cx-enter-3">
                <StartButton story={story} className="cC-button-invert" />
              </div>
            </div>
            <div className="cC-hero-art">
              <ParcelCube />
              <SpinningCoin className="cC-hero-coin" />
              <ChatBubble className="cC-float cC-float-1" />
              <PriceTag className="cC-float cC-float-2" />
              <Receipt className="cC-float cC-float-3" />
              <ShoppingBag className="cC-float cC-float-4" />
            </div>
          </div>
        </section>

        <section className="cx-later cC-pains" aria-labelledby="cC-pains">
          <div className="cx-wrap">
            <h2 id="cC-pains" className="cx-h2">
              {NEW_COPY.painsTitle}
            </h2>
            <p className="cx-muted">{NEW_COPY.painsLead}</p>
            <ul className="cC-pain-grid">
              {PAINS.map((pain, index) => {
                const Drawing = PAIN_OBJECT[pain.key];
                return (
                  <li key={pain.key} className={"cC-card " + PAIN_BLOCK[index]}>
                    <Drawing className="cC-card-ob" />
                    <Pill>{pain.pill}</Pill>
                    <h3 className="cx-h3">{pain.title}</h3>
                    <p className="cx-body">{pain.body}</p>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <section className="cx-later cC-turn cC-on-ink" aria-labelledby="cC-turn">
          <div className="cx-wrap cC-turn-inner" data-cx-scroll>
            <Pill>{NEW_COPY.turn.pill}</Pill>
            <h2 id="cC-turn" className="cx-display">
              {story.turnTitle || NEW_COPY.turn.bridge}
            </h2>
            {story.turnLead ? <p className="cx-lead">{story.turnLead}</p> : null}
            <SpinningCoin className="cC-turn-coin" />
          </div>
        </section>

        <SiteFilm />

        <section id="features" className="cx-later cC-walk" aria-labelledby="cC-walk">
          <div className="cx-wrap">
            <h2 id="cC-walk" className="cx-h2">
              {NEW_COPY.walkthroughTitle}
            </h2>
            <p className="cx-muted">{NEW_COPY.walkthroughLead}</p>
            <div className="cC-panels">
              {panels.map((panel) => (
                <article key={panel.key} className={"cC-card cC-panel " + panel.block} data-cx-pointer>
                  <div className="cC-panel-text">
                    <Pill>{panel.copy.pill}</Pill>
                    <h3 className="cx-h3">{panel.copy.title}</h3>
                    <p className="cx-body">{panel.copy.body}</p>
                  </div>
                  <div className="cC-panel-shot">
                    <Shot shot={panel.shot} sizes="(min-width: 1024px) 560px, 88vw" />
                    {panel.key === "orders" ? <MessageBubble className="cC-panel-bubble" /> : null}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <HowItWorks site={site} />
        <section id="themes" className="cx-later cC-themes cC-on-tint" aria-labelledby="cC-themes">
          <div className="cx-wrap">
            <Pill>{w.themes.pill}</Pill>
            <h2 id="cC-themes" className="cx-h2">
              {w.themes.title}
            </h2>
            <p className="cx-body">{w.themes.body}</p>
            <div className="cC-devices">
              {EXAMPLE_STORES.map((store) => (
                <DevicePair key={store.key} store={store.key} />
              ))}
            </div>
          </div>
        </section>

        <section id="support" className="cC-proof" aria-labelledby="cC-proof">
          <div className="cx-wrap">
            <Pill>{NEW_COPY.proof.pill}</Pill>
            <h2 id="cC-proof" className="cx-h2">
              {NEW_COPY.proof.title}
            </h2>
            <div className="cC-proof-grid">
              <div className="cC-card cC-on-card">
                <p className="cx-body">{NEW_COPY.proof.examples}</p>
                <ul className="cC-store-list">
                  {EXAMPLE_STORES.map((store) => (
                    <li key={store.key}>
                      <span className="cC-store-name">{store.name}</span>
                      <span className="cx-pill cC-store-theme">{store.theme}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <PlansBlock story={story} className="cC-card cC-on-tint" />
              {story.support ? (
                <div className="cC-card cC-on-muted">
                  <Pill>{NEW_COPY.proof.supportPill}</Pill>
                  <h3 className="cx-h3">{story.support.title}</h3>
                  {story.support.description ? <p className="cx-body">{story.support.description}</p> : null}
                </div>
              ) : null}
            </div>
          </div>
        </section>

        <FaqSection site={site} />
        <section className="cC-close cC-on-ink" data-cx-pointer data-cx-scroll aria-labelledby="cC-close">
          <div className="cx-wrap cC-close-inner">
            <ParcelCube className="cC-close-cube" />
            <Pill>{NEW_COPY.closing.pill}</Pill>
            <h2 id="cC-close" className="cx-display">
              {story.closing?.title || story.turnTitle || NEW_COPY.turn.bridge}
            </h2>
            {story.closing?.lead ? <p className="cx-lead">{story.closing.lead}</p> : null}
            <StartButton story={story} label={story.closing?.cta} className="cC-button-invert" />
            {story.closing?.note ? <p className="cx-small">{story.closing.note}</p> : null}
          </div>
        </section>
      <WebsiteMotion />
    </div>
  );
}
