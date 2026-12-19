// Sprint 15 phase 7: the surfaces of the three WEBSITE THEMES (dusk, editorial, playful) and the text that sits on each, written as the same colour expressions the
// stylesheets use (color-mix of the accent's own tokens). check:contrast resolves every one of them for every accent in light and dark (3 themes x 3 accents x 2
// modes), exactly the way the browser does, and fails below the WCAG AA target. test/website-themes.test.ts checks that every `source` line below is really in
// the theme's stylesheet, so this table cannot drift from the CSS: change a surface there and this file tells you.
//
// A surface: { name, only? (a list of accents it applies to; default all), source (a line or lines of the stylesheet, or a list of them), bg: expr | [expr, ...] (a gradient: every stop is checked) | { light, dark }, text: [token or expr], large?: [token or expr] }
// `text` must reach 4.5:1 (body text); `large` 3:1 (display headlines of 24 px and over, and graphics). A plain token name means var(--token).

const v = (t) => `var(--${t})`;
const mix = (a, p, b) => `color-mix(in oklch, ${a} ${p}%, ${b})`;
/** The text colour of a block whose muted lines are drawn at 86% opacity over the surface (they inherit the colour and fade). */
const faded = (fg, bg) => mix(v(fg), 86, bg);

const BODY = ['foreground', 'muted-foreground'];

export const WEBSITE_STYLESHEETS = {
  dusk: 'components/website/dusk/dusk.css',
  editorial: 'components/website/editorial/editorial.css',
  playful: 'components/website/playful/playful.css',
};

/** Surfaces that belong to the shared parts of every page (header band, cards, footer) are written in this stylesheet: they carry `file: 'pages'`. */
export const WEBSITE_PAGES_STYLESHEET = 'components/website/pages.css';
/** The film (every theme) has its own stylesheet; its surfaces carry `file: 'film'`. */
export const WEBSITE_FILM_STYLESHEET = 'components/website/kit/film.css';

const FILM_SURFACES = [
  { name: 'film label', file: 'film', source: '  background: var(--foreground);\n  color: var(--background);\n  font-size: 0.875rem;', bg: v('foreground'), text: ['background'] },
  { name: 'film button', file: 'film', source: '  background: var(--card);\n  color: var(--card-foreground);\n  font: inherit;', bg: v('card'), text: ['card-foreground'] },
  { name: 'film step', file: 'film', source: 'background: var(--card); color: var(--card-foreground);', bg: v('card'), text: ['card-foreground', 'muted-foreground'] },
  { name: 'film section', file: 'film', source: 'background: var(--background); color: var(--foreground); }', bg: v('background'), text: [...BODY, 'primary-ink'] },
];

/** The navbar (phase 7B) is one component for all themes: a bar on the page colour (links in foreground), the current link as ink on a 12% tint, the phone menu on the page colour. */
const NAV_SURFACES = [
  { name: 'navbar', file: 'pages', source: '.mk-nav { position: sticky; top: 0; z-index: 40; padding: 0.5rem 0.75rem; background: var(--background);', bg: v('background'), text: [...BODY, 'primary-ink'] },
  {
    name: 'navbar current link',
    file: 'pages',
    source: '.mk-nav-link[aria-current="page"] { background: color-mix(in oklch, var(--primary) 12%, var(--background)); color: var(--primary-ink); }',
    bg: mix(v('primary'), 12, v('background')),
    text: ['primary-ink'],
  },
  { name: 'phone menu', file: 'pages', source: 'padding: 5.5rem 1.5rem 2rem; background: var(--background); color: var(--foreground); }', bg: v('background'), text: [...BODY, 'primary-ink'] },
];

export const WEBSITE_SURFACES = {
  dusk: [
    ...FILM_SURFACES,
    ...NAV_SURFACES,
    {
      name: 'page title band',
      file: 'pages',
      source: '[data-site="dusk"] .mk-page-header { background: linear-gradient(180deg, color-mix(in oklch, var(--primary) 12%, var(--background)), var(--background)); }',
      bg: [mix(v('primary'), 12, v('background')), v('background')],
      text: [...BODY, 'primary-ink'],
    },
    {
      name: 'footer',
      file: 'pages',
      source: [
        '[data-site="dusk"] .mk-footer { background: color-mix(in oklch, var(--foreground) 94%, var(--primary)); color: var(--background);',
        ':is(.dark [data-site="dusk"], .dark[data-site="dusk"]) .mk-footer { background: color-mix(in oklch, var(--background) 82%, var(--primary)); color: var(--foreground); }',
      ],
      bg: { light: mix(v('foreground'), 94, v('primary')), dark: mix(v('background'), 82, v('primary')) },
      text: { light: ['background', faded('background', mix(v('foreground'), 94, v('primary')))], dark: ['foreground', faded('foreground', mix(v('background'), 82, v('primary')))] },
    },
    {
      name: 'sky (first screen)',
      source: [
        'background: linear-gradient(180deg, var(--cA-dusk-1) 0%, var(--cA-dusk-2) 52%, var(--background) 100%);',
        '--cA-dusk-1: color-mix(in oklch, var(--primary) 30%, var(--background));',
        '--cA-dusk-2: color-mix(in oklch, var(--accent) 40%, var(--background));',
      ],
      bg: [mix(v('primary'), 30, v('background')), mix(v('accent'), 40, v('background')), v('background')],
      text: ['foreground'],
    },
    { name: 'pains', source: 'background: color-mix(in oklch, var(--primary) 5%, var(--background));', bg: mix(v('primary'), 5, v('background')), text: [...BODY, 'primary-ink'] },
    {
      name: 'turn',
      source: 'background: linear-gradient(180deg, color-mix(in oklch, var(--primary) 5%, var(--background)), color-mix(in oklch, var(--primary) 12%, var(--background)));',
      bg: [mix(v('primary'), 5, v('background')), mix(v('primary'), 12, v('background'))],
      text: [...BODY, 'primary-ink'],
    },
    { name: 'walkthrough and example stores', source: 'background: color-mix(in oklch, var(--primary) 12%, var(--background));', bg: mix(v('primary'), 12, v('background')), text: [...BODY, 'primary-ink'] },
    {
      name: 'proof',
      source: 'background: color-mix(in oklch, var(--foreground) 9%, color-mix(in oklch, var(--primary) 12%, var(--background)));',
      bg: mix(v('foreground'), 9, mix(v('primary'), 12, v('background'))),
      text: ['foreground'],
    },
    { name: 'card', source: 'background: var(--card);\n  color: var(--card-foreground);', bg: v('card'), text: ['card-foreground', 'muted-foreground', 'primary-ink'] },
    {
      name: 'night (closing call to action)',
      source: 'background: color-mix(in oklch, var(--foreground) 94%, var(--primary));\n  color: var(--background);',
      bg: { light: mix(v('foreground'), 94, v('primary')), dark: mix(v('background'), 82, v('primary')) },
      text: { light: ['background', faded('background', mix(v('foreground'), 94, v('primary')))], dark: ['foreground', faded('foreground', mix(v('background'), 82, v('primary')))] },
    },
  ],
  editorial: [
    ...FILM_SURFACES,
    ...NAV_SURFACES,
    {
      name: 'footer',
      file: 'pages',
      source: '[data-site="editorial"] .mk-footer { background: color-mix(in oklch, var(--background) 90%, var(--accent));',
      bg: mix(v('background'), 90, v('accent')),
      text: [...BODY, 'primary-ink'],
    },
    {
      name: 'paper',
      source: '--paper: color-mix(in oklch, var(--background) 90%, var(--accent));',
      bg: mix(v('background'), 90, v('accent')),
      text: [...BODY, 'primary-ink'],
    },
    { name: 'card', source: 'color: var(--card-foreground);', bg: v('card'), text: ['card-foreground', 'muted-foreground', 'primary-ink'] },
    {
      name: 'close (call to action)',
      source: '.cB-close { padding-block: calc(var(--cx-section) * 1.2); background: var(--foreground); color: var(--background); }',
      bg: v('foreground'),
      text: ['background', faded('background', v('foreground'))],
    },
    { name: 'close button', source: '.cB-close-button { background: var(--background); color: var(--foreground); }', bg: v('background'), text: ['foreground'] },
  ],
  playful: [
    ...FILM_SURFACES,
    ...NAV_SURFACES,
    {
      name: 'page title band',
      file: 'pages',
      source: '[data-site="playful"] .mk-page-header { background: color-mix(in oklch, var(--primary) 20%, var(--background)); color: var(--foreground);',
      bg: mix(v('primary'), 20, v('background')),
      text: ['foreground', faded('foreground', mix(v('primary'), 20, v('background')))],
    },
    {
      name: 'question card',
      file: 'pages',
      source: '[data-site="playful"] .mk-faq { border: 3px solid var(--foreground); border-radius: 1.25rem; padding-inline: 1.25rem; background: var(--card); }',
      bg: v('card'),
      text: ['card-foreground', 'muted-foreground'],
    },
    {
      name: 'footer',
      file: 'pages',
      source: '[data-site="playful"] .mk-footer { background: var(--foreground); color: var(--background);',
      bg: v('foreground'),
      text: ['background', faded('background', v('foreground'))],
    },
    { name: 'primary block', source: '.cC-on-primary { background: var(--primary); color: var(--primary-foreground);', bg: v('primary'), text: ['primary-foreground'] },
    {
      name: 'first screen in candyland (a softer tint of the loud pink)',
      source: ':root[data-theme="candyland"] .cC-hero.cC-on-primary { background: color-mix(in oklch, var(--primary) 26%, var(--background)); color: var(--foreground);',
      only: ['candyland'],
      bg: mix(v('primary'), 26, v('background')),
      text: ['foreground', 'primary-ink'],
    },
    {
      name: 'tint block',
      source: '.cC-on-tint { background: color-mix(in oklch, var(--primary) 20%, var(--background)); color: var(--foreground); }',
      bg: mix(v('primary'), 20, v('background')),
      text: ['foreground', faded('foreground', mix(v('primary'), 20, v('background')))],
    },
    { name: 'secondary block', source: '.cC-on-secondary { background: var(--secondary); color: var(--secondary-foreground); }', bg: v('secondary'), text: ['secondary-foreground', faded('secondary-foreground', v('secondary'))] },
    { name: 'accent block', source: '.cC-on-accent { background: var(--accent); color: var(--accent-foreground); }', bg: v('accent'), text: ['accent-foreground', faded('accent-foreground', v('accent'))] },
    { name: 'muted block', source: '.cC-on-muted { background: var(--muted); color: var(--foreground); }', bg: v('muted'), text: ['foreground', 'muted-foreground'] },
    { name: 'card block', source: '.cC-on-card { background: var(--card); color: var(--card-foreground); }', bg: v('card'), text: ['card-foreground', 'muted-foreground', 'primary-ink'] },
    { name: 'ink block', source: '.cC-on-ink { background: var(--foreground); color: var(--background);', bg: v('foreground'), text: ['background', faded('background', v('foreground'))] },
    { name: 'page', source: '  background: var(--background);\n  color: var(--foreground);', bg: v('background'), text: [...BODY, 'primary-ink'] },
  ],
};
