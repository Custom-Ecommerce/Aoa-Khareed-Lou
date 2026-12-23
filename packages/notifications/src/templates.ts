/**
 * EP-07.US02.T01: every system message in one place, keyed by name. Each template is bilingual (English first, Urdu
 * below) and has a plain-text email, an HTML email and a short WhatsApp text. Values are named ({{orderNumber}}) and
 * escaped in HTML. A template may only use the variables it declares (templateProblems() and its test enforce this),
 * and rendering refuses a declared variable that has no value, so a message can never go out with a hole in it.
 *
 * Pure: no Node or browser API, so the WhatsApp texts can also be built in a browser bundle.
 */

// S13-B3: the templates live in src/templates/; this file stays the entry point (package export "./templates") and re-exports everything.
export * from './templates/names';
export * from './templates/catalogue';
export * from './templates/render';
export * from './templates/format';
