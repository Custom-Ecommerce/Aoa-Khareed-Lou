import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import type { EmailMessage, EmailProvider, SendResult } from '../types';

/**
 * Sprint 16 (EP-41, decision 4): the simulated outbox. Chosen by EMAIL_TRANSPORT=outbox, it wins over EMAIL_PROVIDER and
 * any key, so nothing can leave the machine. Every email becomes two files in one folder (EMAIL_OUTBOX_DIR, default
 * <repo>/verify/outbox, which is git-ignored): <name>.html (the body, open it in a browser) and <name>.json
 * (to, subject, links, text). The row is marked skipped, the same as the log provider: it was never sent.
 */

/** Every link of an email: href values of the HTML and http(s) addresses of the text, in order, without repeats. */
export function linksOf(message: Pick<EmailMessage, 'html' | 'text'>): string[] {
  const found: string[] = [];
  const add = (raw: string): void => {
    const link = raw.replace(/&amp;/g, '&').trim();
    if (link !== '' && !found.includes(link)) found.push(link);
  };
  for (const m of message.html.matchAll(/href\s*=\s*"([^"]*)"/gi)) add(m[1] ?? '');
  for (const m of message.html.matchAll(/href\s*=\s*'([^']*)'/gi)) add(m[1] ?? '');
  for (const m of message.text.matchAll(/https?:\/\/[^\s<>"')\]]+/g)) add(m[0]);
  return found;
}

/** The folder that holds pnpm-workspace.yaml, looking up from `start`; `start` itself when there is none. */
export function repoRootFrom(start: string): string {
  let dir = resolve(start);
  for (;;) {
    if (existsSync(join(dir, 'pnpm-workspace.yaml'))) return dir;
    const parent = dirname(dir);
    if (parent === dir) return resolve(start);
    dir = parent;
  }
}

export function defaultOutboxDir(cwd: string = process.cwd()): string {
  return join(repoRootFrom(cwd), 'verify', 'outbox');
}

const slug = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'email';

let sequence = 0;

export interface FileOutboxOptions {
  dir: string;
  now?: () => Date;
}

export function createFileOutboxProvider(options: FileOutboxOptions): EmailProvider {
  const clock = options.now ?? (() => new Date());
  return {
    name: 'outbox',
    async send(message: EmailMessage): Promise<SendResult> {
      try {
        const at = clock();
        sequence += 1;
        const name = at.toISOString().replace(/[:.]/g, '-') + '-' + String(sequence).padStart(4, '0') + '-' + randomBytes(3).toString('hex') + '-' + slug(message.subject);
        await mkdir(options.dir, { recursive: true });
        await writeFile(join(options.dir, name + '.html'), message.html, 'utf8');
        const meta = { transport: 'outbox', sent: false, at: at.toISOString(), to: message.to, subject: message.subject, links: linksOf(message), html: name + '.html', text: message.text };
        await writeFile(join(options.dir, name + '.json'), JSON.stringify(meta, null, 2) + '\n', 'utf8');
        return { ok: true, status: 'skipped' };
      } catch (err) {
        return { ok: false, error: 'outbox folder not writable: ' + (err instanceof Error ? err.message : String(err)), retryable: true };
      }
    },
  };
}
