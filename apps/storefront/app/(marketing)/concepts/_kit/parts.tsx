import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { EXAMPLE_STORES, NEW_COPY, type ExampleStoreKey } from "./copy";
import type { Story } from "./story";
import { EXAMPLE_MESSAGE } from "./whatsapp";

/** A pill label ("ORDERS", "STORE", "POS"): the owner's choice for section labels in this round. Decoration for the eye; the heading after it carries the meaning. */
export function Pill({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("cx-pill", className)}>{children}</span>;
}

export const SHOTS = {
  dashboard: { src: "/concepts/shots/portal-home.webp", w: 1600, h: 900, alt: "Seller portal home of the example store Bilal Attar & Perfumes: a list of what needs attention, today's orders and recent orders" },
  orders: { src: "/concepts/shots/portal-orders.webp", w: 1600, h: 900, alt: "Seller portal orders list of the example store, with order status, payment and city for each order" },
  orderDetail: { src: "/concepts/shots/portal-order-detail.webp", w: 1600, h: 900, alt: "An example order in the seller portal: its progress from pending to dispatched, cash on delivery payment, the courier with a tracking number, and a WhatsApp button" },
  orderDetailPhone: { src: "/concepts/shots/portal-order-detail-phone.webp", w: 390, h: 844, alt: "The same example order on a phone" },
  products: { src: "/concepts/shots/portal-products.webp", w: 1600, h: 900, alt: "Seller portal products list of the example store, with prices in rupees and stock" },
  analytics: { src: "/concepts/shots/portal-analytics.webp", w: 1600, h: 900, alt: "Seller portal analytics of the example store: sales and orders over time" },
  pos: { src: "/concepts/shots/portal-pos.webp", w: 1600, h: 900, alt: "The point-of-sale counter screen of the example store Bilal Time, with watches and straps, their prices and how many are left" },
} as const;

export type ShotKey = keyof typeof SHOTS;

export function storeShot(key: ExampleStoreKey, kind: "laptop" | "phone") {
  const store = EXAMPLE_STORES.find((s) => s.key === key)!;
  return kind === "laptop"
    ? { src: `/concepts/shots/store-${key}-laptop.webp`, w: 1280, h: 800, alt: `Home page of the example store ${store.name} in the ${store.theme} theme on a laptop` }
    : { src: `/concepts/shots/store-${key}-phone.webp`, w: 390, h: 844, alt: `Home page of the example store ${store.name} in the ${store.theme} theme on a phone` };
}

/** A real product screen in a plain window, labelled as an example store. `priority` only for a picture in the first screen. */
export function Shot({ shot, sizes, priority = false, className, label = true }: { shot: { src: string; w: number; h: number; alt: string }; sizes: string; priority?: boolean; className?: string; label?: boolean }) {
  return (
    <figure className={cn("cx-shot", className)}>
      <div className="cx-shot-bar" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <Image src={shot.src} width={shot.w} height={shot.h} alt={shot.alt} sizes={sizes} priority={priority} className="cx-shot-img" />
      {label ? <figcaption className="cx-shot-label">{NEW_COPY.walkthrough.label}</figcaption> : null}
    </figure>
  );
}

/** A laptop with a phone leaning on it: one example store in its theme. */
export function DevicePair({ store, className }: { store: ExampleStoreKey; className?: string }) {
  const laptop = storeShot(store, "laptop");
  const phone = storeShot(store, "phone");
  const info = EXAMPLE_STORES.find((s) => s.key === store)!;
  return (
    <figure className={cn("cx-devices", className)}>
      <div className="cx-laptop">
        <div className="cx-laptop-screen">
          <Image src={laptop.src} width={laptop.w} height={laptop.h} alt={laptop.alt} sizes="(min-width: 1024px) 40vw, 80vw" className="cx-fill" />
        </div>
        <div className="cx-laptop-base" aria-hidden="true" />
      </div>
      <div className="cx-phone">
        <Image src={phone.src} width={phone.w} height={phone.h} alt={phone.alt} sizes="(min-width: 1024px) 12vw, 28vw" className="cx-fill" />
      </div>
      <figcaption className="cx-devices-caption">
        <span className="cx-devices-theme">{info.theme}</span>
        <span>
          {info.name}, {NEW_COPY.walkthrough.label.toLowerCase()}
        </span>
      </figcaption>
    </figure>
  );
}

/** The real prepared message, in a generic chat bubble (not any app's design). */
export function MessageBubble({ className }: { className?: string }) {
  return (
    <figure className={cn("cx-bubble", className)}>
      <blockquote className="cx-bubble-body">
        <p>{EXAMPLE_MESSAGE.english}</p>
        <p lang="ur" dir="rtl" className="cx-urdu">
          {EXAMPLE_MESSAGE.urdu}
        </p>
      </blockquote>
      <figcaption className="cx-bubble-caption">{NEW_COPY.walkthrough.message.caption}</figcaption>
    </figure>
  );
}

/** The one primary action: the seller portal's sign-up page, with the Site content label. */
export function StartButton({ story, className, label }: { story: Story; className?: string; label?: string }) {
  return (
    <a href={story.signupUrl} className={cn("cx-button", className)}>
      {label || story.ctaLabel}
    </a>
  );
}

/** A slim bar on top: the brand, the other two concepts (so the owner can compare), and the one action. */
export function ConceptBar({ story, current, name }: { story: Story; current: "a" | "b" | "c"; name: string }) {
  const all = [
    { id: "a", label: "A Dusk" },
    { id: "b", label: "B Editorial" },
    { id: "c", label: "C Playful 3D" },
  ] as const;
  return (
    <header className="cx-bar">
      <div className="cx-wrap cx-bar-inner">
        <Link href="/" className="cx-wordmark-small">
          {story.brand}
        </Link>
        <nav aria-label="Concepts" className="cx-bar-nav">
          <span className="cx-sr">Concept {current.toUpperCase()}, {name}. Other concepts:</span>
          {all.map((c) => (
            <Link key={c.id} href={`/concepts/${c.id}`} aria-current={c.id === current ? "page" : undefined} className="cx-bar-link">
              {c.label}
            </Link>
          ))}
        </nav>
        <StartButton story={story} className="cx-button-small" />
      </div>
    </header>
  );
}

/** The plans block: the Free plan's real limits (and the paid plans' names and prices), or a plain sentence when the plans cannot be read. */
export function PlansBlock({ story, className }: { story: Story; className?: string }) {
  const p = NEW_COPY.proof;
  if (story.plans.status === "unavailable" || story.plans.free === null) {
    return (
      <div className={cn("cx-plans", className)}>
        <h3 className="cx-h3">{p.plansTitle}</h3>
        <p className="cx-muted">
          {p.plansUnavailable}{" "}
          <Link href="/pricing" className="cx-link">
            Pricing
          </Link>
        </p>
      </div>
    );
  }
  const free = story.plans.free;
  return (
    <div className={cn("cx-plans", className)}>
      <h3 className="cx-h3">{p.plansTitle}</h3>
      <p className="cx-plan-price">
        <span className="cx-num">{free.priceText}</span>
        {free.name !== free.priceText ? <span className="cx-muted"> {free.name}</span> : null}
      </p>
      <ul className="cx-plan-lines">
        {free.features.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {story.plans.paid.length > 0 ? (
        <p className="cx-muted cx-small">
          Then:{" "}
          {story.plans.paid.map((plan, i) => (
            <span key={plan.key}>
              {i > 0 ? ", " : ""}
              {plan.name} <span className="cx-num">{plan.priceText}</span> {plan.perText}
            </span>
          ))}
          .{" "}
          <Link href="/pricing" className="cx-link">
            Compare plans
          </Link>
        </p>
      ) : null}
      <p className="cx-muted cx-small">{p.plansNote}</p>
    </div>
  );
}

/** The footer: the Site content link groups, contact lines, legal pages and rights line, under a very large wordmark. */
export function ConceptFooter({ story, className }: { story: Story; className?: string }) {
  const f = story.footer;
  return (
    <footer className={cn("cx-footer", className)}>
      <div className="cx-wrap">
        <div className="cx-footer-grid">
          {f.columns.map((column) => (
            <div key={column.title}>
              <h2 className="cx-footer-title">{column.title}</h2>
              <ul className="cx-footer-list">
                {column.links.map((link) => (
                  <li key={link.href + link.label}>
                    <Link href={link.href} className="cx-footer-link">
                      {link.label}
                    </Link>
                  </li>
                ))}
                {column.whatsapp ? (
                  <li>
                    <a href={`https://wa.me/${column.whatsapp}`} className="cx-footer-link">
                      WhatsApp
                    </a>
                  </li>
                ) : null}
                {column.email ? (
                  <li>
                    <a href={`mailto:${column.email}`} className="cx-footer-link">
                      {column.email}
                    </a>
                  </li>
                ) : null}
              </ul>
            </div>
          ))}
        </div>
        {f.legal.length > 0 || f.social.length > 0 ? (
          <ul className="cx-footer-legal">
            {[...f.legal.map((l) => ({ label: l.label, href: l.href })), ...f.social.map((s) => ({ label: s.label, href: s.url }))].map((link) => (
              <li key={link.href}>
                <a href={link.href} className="cx-footer-link">
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        ) : null}
        <p className="cx-footer-note">
          {f.rights ? <span>{f.rights} </span> : null}
          <span>{NEW_COPY.footer.concept}</span>
        </p>
      </div>
      <p className="cx-wordmark" aria-hidden="true">
        {story.brand}
      </p>
    </footer>
  );
}
