/**
 * Sprint 15 phase 6: the decorative objects of the concepts, drawn for this project (plain SVG, no image files, no AI): a parcel box, a shopping bag, a price tag,
 * a chat bubble, a receipt, a shop awning and a coin. They are decoration only (aria-hidden). Their colours are CSS variables that each concept sets from the
 * active accent's tokens: --ob-1 (the main surface), --ob-2 (the second surface), --ob-3 (a highlight) and --ob-ink (lines). Never a colour literal.
 */
type ObjectProps = { className?: string; style?: React.CSSProperties };

const s1 = { fill: "var(--ob-1)" } as const;
const s2 = { fill: "var(--ob-2)" } as const;
const s3 = { fill: "var(--ob-3)" } as const;
const ink = { fill: "none", stroke: "var(--ob-ink)", strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export function ParcelBox({ className, style }: ObjectProps) {
  return (
    <svg viewBox="0 0 120 120" className={className} style={style} aria-hidden="true" focusable="false">
      <path d="M60 14 104 36 60 58 16 36Z" style={s3} />
      <path d="M16 36 60 58v48L16 84Z" style={s1} />
      <path d="M104 36 60 58v48l44-22Z" style={s2} />
      <path d="M38 25 82 47v16l-10 5V52L28 30Z" style={s1} opacity="0.85" />
      <path d="M60 14 104 36 60 58 16 36Z M16 36v48l44 22 44-22V36 M60 58v48" style={ink} />
      <path d="M70 80l22-11v9L70 89Z" style={{ fill: "var(--ob-ink)" }} opacity="0.35" />
    </svg>
  );
}

export function ShoppingBag({ className, style }: ObjectProps) {
  return (
    <svg viewBox="0 0 120 120" className={className} style={style} aria-hidden="true" focusable="false">
      <path d="M22 40h76l-6 66H28Z" style={s1} />
      <path d="M22 40h76l-2 18H24Z" style={s2} />
      <path d="M44 48V34a16 16 0 0 1 32 0v14" style={ink} />
      <path d="M22 40h76l-6 66H28Z" style={ink} />
      <circle cx="44" cy="50" r="3.5" style={{ fill: "var(--ob-ink)" }} />
      <circle cx="76" cy="50" r="3.5" style={{ fill: "var(--ob-ink)" }} />
    </svg>
  );
}

export function PriceTag({ className, style }: ObjectProps) {
  return (
    <svg viewBox="0 0 120 120" className={className} style={style} aria-hidden="true" focusable="false">
      <path d="M56 12h44a8 8 0 0 1 8 8v44L58 114a8 8 0 0 1-11 0L14 81a8 8 0 0 1 0-11Z" style={s1} />
      <circle cx="86" cy="34" r="8" style={s3} />
      <path d="M56 12h44a8 8 0 0 1 8 8v44L58 114a8 8 0 0 1-11 0L14 81a8 8 0 0 1 0-11Z" style={ink} />
      <circle cx="86" cy="34" r="8" style={ink} />
      <text x="56" y="76" textAnchor="middle" transform="rotate(-45 56 72)" style={{ fill: "var(--ob-ink)", font: "700 22px var(--font-sans)", fontVariantNumeric: "lining-nums" }}>
        Rs
      </text>
    </svg>
  );
}

export function ChatBubble({ className, style }: ObjectProps) {
  return (
    <svg viewBox="0 0 120 120" className={className} style={style} aria-hidden="true" focusable="false">
      <path d="M20 22h80a10 10 0 0 1 10 10v44a10 10 0 0 1-10 10H52l-24 18 4-18H20a10 10 0 0 1-10-10V32a10 10 0 0 1 10-10Z" style={s1} />
      <path d="M20 22h80a10 10 0 0 1 10 10v44a10 10 0 0 1-10 10H52l-24 18 4-18H20a10 10 0 0 1-10-10V32a10 10 0 0 1 10-10Z" style={ink} />
      <path d="M30 44h60M30 62h38" style={{ ...ink, stroke: "var(--ob-3)", strokeWidth: 6 }} />
      <path d="M82 64l6 6 12-14" style={{ ...ink, strokeWidth: 4 }} />
    </svg>
  );
}

export function Receipt({ className, style }: ObjectProps) {
  return (
    <svg viewBox="0 0 120 120" className={className} style={style} aria-hidden="true" focusable="false">
      <path d="M26 8h68v100l-8.5-7-8.5 7-8.5-7-8.5 7-8.5-7-8.5 7-8.5-7-8.5 7Z" style={s2} />
      <path d="M26 8h68v100l-8.5-7-8.5 7-8.5-7-8.5 7-8.5-7-8.5 7-8.5-7-8.5 7Z" style={ink} />
      <path d="M38 28h44M38 44h30M38 58h36" style={{ ...ink, strokeWidth: 4 }} opacity="0.55" />
      <path d="M38 78h44" style={{ ...ink, stroke: "var(--ob-1)", strokeWidth: 7 }} />
    </svg>
  );
}

export function Awning({ className, style }: ObjectProps) {
  return (
    <svg viewBox="0 0 160 120" className={className} style={style} aria-hidden="true" focusable="false">
      <rect x="18" y="50" width="124" height="66" rx="4" style={s2} />
      <rect x="34" y="66" width="44" height="50" rx="3" style={s3} />
      <rect x="90" y="66" width="36" height="30" rx="3" style={s3} opacity="0.75" />
      <path d="M10 18h140l-6 22H16Z" style={s1} />
      <path d="M10 40c0 9 14 9 14 0 0 9 14 9 14 0 0 9 14 9 14 0 0 9 14 9 14 0 0 9 14 9 14 0 0 9 14 9 14 0 0 9 14 9 14 0 0 9 14 9 14 0 0 9 14 9 14 0 0 9 14 9 14 0Z" style={s1} />
      <path d="M38 18l-4 22M66 18l-2 22M94 18l2 22M122 18l4 22" style={{ ...ink, stroke: "var(--ob-3)", strokeWidth: 9 }} opacity="0.6" />
      <path d="M10 18h140l-6 22H16Z M18 50v66h124V50" style={ink} />
    </svg>
  );
}

export function Coin({ className, style }: ObjectProps) {
  return (
    <svg viewBox="0 0 120 120" className={className} style={style} aria-hidden="true" focusable="false">
      <ellipse cx="60" cy="66" rx="44" ry="44" style={s2} />
      <ellipse cx="60" cy="58" rx="44" ry="44" style={s1} />
      <ellipse cx="60" cy="58" rx="32" ry="32" style={{ ...ink, stroke: "var(--ob-3)", strokeWidth: 4 }} />
      <ellipse cx="60" cy="58" rx="44" ry="44" style={ink} />
      <text x="60" y="68" textAnchor="middle" style={{ fill: "var(--ob-ink)", font: "700 28px var(--font-sans)", fontVariantNumeric: "lining-nums" }}>
        Rs
      </text>
    </svg>
  );
}
