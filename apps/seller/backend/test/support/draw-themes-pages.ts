// Draws the storefront's /themes pages to HTML and prints them as JSON. Run by theme-pictures.test.ts in its own process with TSX_TSCONFIG_PATH set to the
// storefront's tsconfig, because "@/" means the storefront's own folder in these files and the seller backend's folder in every other test here.
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildSeedSections } from '@markaz/contracts/site-content-seed';
import { readPublicSiteContent } from '@markaz/contracts/site-content';
import { ThemesBody } from '../../../../storefront/components/marketing/pages/themes-body';
import { ThemeDetailBody } from '../../../../storefront/components/marketing/pages/theme-detail-body';
import { makeView } from '../../../../storefront/lib/site-content-chain';

// The test runner compiles JSX to React.createElement (the app itself uses the automatic runtime).
(globalThis as { React?: typeof React }).React = React;

const THEMES = ['stiletto', 'milli', 'rang', 'noor'];
const sections = buildSeedSections({ themeSlugs: THEMES });
const uploaded = { url: 'https://res.cloudinary.com/demo/noor-uploaded.png', alt: { en: 'Uploaded Noor picture', ur: '' }, publicId: 'noor-uploaded' };
const withUpload = { ...sections, themes: { ...sections.themes!, items: sections.themes!.items.map((item) => (item.slug === 'noor' ? { ...item, image: uploaded } : item)) } };

const draw = (content: Record<string, unknown>) => {
  const site = makeView(readPublicSiteContent({ sections: content }), 'live');
  return {
    list: renderToStaticMarkup(React.createElement(ThemesBody, { site })),
    detail: Object.fromEntries(THEMES.map((slug) => [slug, renderToStaticMarkup(React.createElement(ThemeDetailBody, { site, slug }))])),
  };
};

process.stdout.write(JSON.stringify({ shipped: draw(sections), uploaded: draw(withUpload) }));
