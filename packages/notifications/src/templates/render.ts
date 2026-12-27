// Rendering: placeholders, escaping, checks and renderTemplate (moved from templates.ts, S13-B3).

import { PLATFORM_NAME_DEFAULT } from '@markaz/contracts/brand';
import { TEMPLATES } from './catalogue';
import { TEMPLATE_NAMES, TEMPLATE_VARIABLES, type TemplateDefinition, type TemplateName, type TemplateVars } from './names';

/** Variables whose value is several lines (one order line each); HTML keeps the line breaks. */
const MULTILINE: ReadonlySet<string> = new Set(['items', 'broadcastMessage', 'emailFooter', 'reviewText', 'contactMessage', 'replyText']);
/** Variables that are links: in HTML they become a link, and only http(s) is accepted. */
const LINKS: ReadonlySet<string> = new Set(['trackingLink', 'dashboardLink', 'actionLink', 'storefrontLink', 'unsubscribeLink']);

export class TemplateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TemplateError';
  }
}

const PLACEHOLDER = /\{\{\s*([A-Za-z][A-Za-z0-9_]*)\s*\}\}/g;

/** Escapes text for an HTML body or attribute. */
export function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** Every {{name}} a string uses. */
export function placeholdersOf(text: string): string[] {
  return [...text.matchAll(PLACEHOLDER)].map((match) => match[1]!);
}

/**
 * What is wrong with the templates: a placeholder that is not a known variable, or not declared by its template. Empty
 * when all is well. The test suite fails on any entry, so a typo in a template is caught before it is sent.
 */
export function templateProblems(templates: Record<string, TemplateDefinition> = TEMPLATES): string[] {
  const known = new Set<string>(TEMPLATE_VARIABLES);
  const problems: string[] = [];
  for (const [name, template] of Object.entries(templates)) {
    const declared = new Set<string>([...template.variables, ...(template.optionalVariables ?? []), 'platformName']);
    for (const variable of [...template.variables, ...(template.optionalVariables ?? [])]) {
      if (!known.has(variable)) problems.push(name + ': declares unknown variable ' + variable);
    }
    for (const text of [template.subject, ...template.en, ...template.ur, template.whatsapp]) {
      for (const used of placeholdersOf(text)) {
        if (!known.has(used)) problems.push(name + ': uses unknown variable ' + used);
        else if (!declared.has(used)) problems.push(name + ': uses undeclared variable ' + used);
      }
    }
  }
  return problems;
}

export function isTemplateName(value: unknown): value is TemplateName {
  return typeof value === 'string' && (TEMPLATE_NAMES as readonly string[]).includes(value);
}

/** One line of text: controls become spaces, so a value cannot add lines or headers to a subject. */
function singleLine(value: string): string {
  return value.replace(/[\u0000-\u001F\u007F]+/g, ' ').trim();
}

function requireValues(name: TemplateName, template: TemplateDefinition, vars: TemplateVars): Record<string, string> {
  const values: Record<string, string> = {};
  // The platform's name is built in: the value given (the owner's name from the admin console) or else the built-in name; one line, never empty.
  values.platformName = (typeof vars.platformName === 'string' ? singleLine(vars.platformName) : '') || PLATFORM_NAME_DEFAULT;
  for (const variable of template.variables) {
    const value = vars[variable];
    if (typeof value !== 'string' || value.trim() === '') throw new TemplateError(name + ': missing value for ' + variable);
    values[variable] = value;
  }
  // An optional variable has a value or is empty; it never fails a render.
  for (const variable of template.optionalVariables ?? []) {
    const value = vars[variable];
    values[variable] = typeof value === 'string' ? singleLine(value) : '';
  }
  return values;
}

/** The lines to show: a line that is only an optional placeholder with no value is dropped (no blank line is left in its place). */
function visibleLines(template: TemplateDefinition, lines: readonly string[], values: Record<string, string>): string[] {
  const optional = new Set<string>(template.optionalVariables ?? []);
  if (optional.size === 0) return [...lines];
  return lines.filter((line) => {
    const only = /^\s*\{\{\s*([A-Za-z][A-Za-z0-9_]*)\s*\}\}\s*$/.exec(line);
    return !(only && optional.has(only[1]!) && (values[only[1]!] ?? '') === '');
  });
}

function fillText(text: string, values: Record<string, string>, oneLine: boolean): string {
  return text.replace(PLACEHOLDER, (_whole, variable: string) => {
    const value = values[variable] ?? '';
    return oneLine ? singleLine(value) : value;
  });
}

function htmlValue(variable: string, value: string): string {
  if (LINKS.has(variable)) {
    const href = value.trim();
    if (/^https?:\/\//i.test(href)) return '<a href="' + escapeHtml(href) + '">' + escapeHtml(href) + '</a>';
    return escapeHtml(href);
  }
  const escaped = escapeHtml(value);
  return MULTILINE.has(variable) ? escaped.replace(/\r?\n/g, '<br>') : escaped;
}

function fillHtml(text: string, values: Record<string, string>): string {
  // Split on placeholders so the template's own text is escaped too and a value is escaped exactly once.
  let out = '';
  let last = 0;
  for (const match of text.matchAll(PLACEHOLDER)) {
    const start = match.index ?? last;
    out += escapeHtml(text.slice(last, start));
    out += htmlValue(match[1]!, values[match[1]!] ?? '');
    last = start + match[0].length;
  }
  return out + escapeHtml(text.slice(last));
}

function htmlBlock(lines: readonly string[], values: Record<string, string>, rtl: boolean): string {
  const paragraphs = lines.filter((line) => line !== '').map((line) => '<p style="margin:0 0 12px">' + fillHtml(line, values) + '</p>');
  const dir = rtl ? ' dir="rtl" lang="ur" style="text-align:right"' : ' dir="ltr" lang="en"';
  return '<div' + dir + '>' + paragraphs.join('') + '</div>';
}

/** BUG-S16-008: a time given in English ("30 minutes") in Urdu, for the Urdu half. The noun takes the form it has before "تک". Any other text stays as it is. */
const URDU_UNITS: Readonly<Record<string, string>> = { minute: 'منٹ', hour: 'گھنٹے', day: 'دن' };
function urduDuration(value: string): string {
  const parts = /^(\d+) (minute|hour|day)s?$/.exec(value.trim());
  return parts ? parts[1] + ' ' + URDU_UNITS[parts[2]!] : value;
}

export interface RenderedTemplate {
  subject: string;
  text: string;
  html: string;
  whatsapp: string;
}

/**
 * Renders one template. Throws TemplateError for an unknown name or a declared variable without a value; the outbox
 * catches it, so a caller is never failed by a message. Values that are not declared by the template are ignored.
 */
export interface RenderOptions {
  /**
   * The store's own footer (EP-07.US02.T02), added at the end of the email: plain text, escaped in HTML, line breaks kept.
   * Only the order emails to customers pass it.
   */
  footer?: string | null;
}

export function renderTemplate(name: TemplateName, vars: TemplateVars, options: RenderOptions = {}): RenderedTemplate {
  const template = TEMPLATES[name];
  if (!template) throw new TemplateError('unknown template ' + String(name));
  const values = requireValues(name, template, vars);

  const subject = fillText(template.subject, values, true).slice(0, 200);
  const footer = (options.footer ?? '').trim();
  const en = visibleLines(template, template.en, values);
  const ur = visibleLines(template, template.ur, values);
  const urValues = values.validFor === undefined ? values : { ...values, validFor: urduDuration(values.validFor) };
  const baseText = [...en.map((line) => fillText(line, values, false)), '', '---', '', ...ur.map((line) => fillText(line, urValues, false))].join('\n');
  const text = footer ? baseText + '\n\n---\n' + footer : baseText;
  const footerHtml = footer ? '<div dir="auto" style="margin-top:16px;color:#555">' + escapeHtml(footer).replace(/\r?\n/g, '<br>') + '</div>' : '';
  const html =
    // BUG-S16-103: a sign-in or reset link is one long word; without overflow-wrap it made the email wider than a phone. The charset is for the Urdu half.
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' +
    escapeHtml(subject) +
    '</title></head><body style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#111;overflow-wrap:anywhere;word-break:break-word">' +
    htmlBlock(en, values, false) +
    '<hr style="border:none;border-top:1px solid #ddd;margin:16px 0">' +
    htmlBlock(ur, urValues, true) +
    footerHtml +
    '</body></html>';
  const whatsapp = fillText(template.whatsapp, values, false);
  return { subject, text, html, whatsapp };
}
