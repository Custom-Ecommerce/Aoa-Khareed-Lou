// S13-B3: the full output of every notification template with fixed input. The golden test compares it with the
// committed fixture test/fixtures/templates.golden.json, so splitting templates.ts cannot change one byte of any message.
// Regenerate the fixture ONLY on purpose: node --import tsx test/support/write-templates-golden.ts

import {
  TEMPLATES,
  TEMPLATE_NAMES,
  TEMPLATE_VARIABLES,
  escapeHtml,
  formatItems,
  formatRupees,
  isTemplateName,
  paymentMethodLabel,
  placeholdersOf,
  renderTemplate,
  templateProblems,
  type TemplateName,
  type TemplateVars,
} from '../../src/index';

const MULTILINE_VARS = new Set(['items', 'broadcastMessage', 'emailFooter', 'reviewText', 'contactMessage', 'replyText']);
const LINK_VARS = new Set(['trackingLink', 'dashboardLink', 'actionLink', 'storefrontLink', 'unsubscribeLink']);

/** The fixed value of one variable: links are https, multiline values have a line break, the rest "<var>-v". */
function fixedValue(variable: string): string {
  if (LINK_VARS.has(variable)) return 'https://x.test/' + variable;
  if (MULTILINE_VARS.has(variable)) return variable + '-v1\n' + variable + '-v2 <b>&</b>';
  return variable + '-v';
}

function varsFor(name: TemplateName, withOptional: boolean): TemplateVars {
  const template = TEMPLATES[name];
  const vars: Record<string, string> = {};
  for (const variable of template.variables) vars[variable] = fixedValue(variable);
  if (withOptional) for (const variable of template.optionalVariables ?? []) vars[variable] = fixedValue(variable);
  return vars as TemplateVars;
}

export function buildTemplatesGolden(): Record<string, unknown> {
  const rendered: Record<string, unknown> = {};
  for (const name of TEMPLATE_NAMES) {
    rendered[name] = {
      all: renderTemplate(name, varsFor(name, true)),
      optionalEmpty: renderTemplate(name, varsFor(name, false)),
      footer: renderTemplate(name, varsFor(name, true), { footer: 'F1\nF2' }),
      platformName: renderTemplate(name, { ...varsFor(name, true), platformName: 'Own\nName' }),
    };
  }
  return {
    templateNames: [...TEMPLATE_NAMES],
    templateVariables: [...TEMPLATE_VARIABLES],
    templateKeys: Object.keys(TEMPLATES),
    definitions: TEMPLATES,
    rendered,
    helpers: {
      escapeHtml: escapeHtml(`<a href="x">'&'</a>`),
      placeholdersOf: placeholdersOf('{{a}} {{ b }} {{c1_d}} {x}'),
      templateProblems: templateProblems(),
      isTemplateName: [isTemplateName('broadcast'), isTemplateName('nope'), isTemplateName(3)],
      formatRupees: [0, 5, -5, 1234567, 2600.6, Number.NaN].map((n) => formatRupees(n)),
      formatItems: formatItems([
        { title: 'Lawn Suit', variantTitle: 'Red / M', quantity: 2, unitPrice: 1200 },
        { title: 'Dupatta', variantTitle: 'Default', quantity: 1, unitPrice: 850 },
        { title: 'Scarf', variantTitle: null, quantity: 3, unitPrice: 99 },
      ]),
      paymentMethodLabel: ['card', 'cod', 'other', undefined].map((m) => paymentMethodLabel(m)),
    },
  };
}
