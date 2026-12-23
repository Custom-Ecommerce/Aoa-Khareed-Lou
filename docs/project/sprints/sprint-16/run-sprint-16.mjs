// Runs Sprint 16 (full testing) batch after batch, each in a FRESH Claude Code session.
// Resumes by itself: reads PROGRESS.txt, skips batches already DONE, waits and retries when the usage limit is hit.
// Run from the repo root:  node docs/project/sprints/sprint-16/run-sprint-16.mjs
import { spawn } from 'node:child_process';
import os from 'node:os';
import { readFileSync, existsSync, mkdirSync, appendFileSync, writeFileSync } from 'node:fs';

const BATCHES = ['T1','T2','T3','T4','T5','T6','T7','T8','T9','T10','T11','T12','T13'];
const FILES = { T1:'21_T1.txt',T2:'22_T2.txt',T3:'23_T3.txt',T4:'24_T4.txt',T5:'25_T5.txt',T6:'26_T6.txt',T7:'27_T7.txt',T8:'28_T8.txt',T9:'29_T9.txt',T10:'30_T10.txt',T11:'31_T11.txt',T12:'32_T12.txt',T13:'33_T13.txt' };
const DIR = 'docs/project/sprints/sprint-16';
const LOGS = `${DIR}/reports/logs`;
const DEFAULT_WAIT_MIN = Number(process.env.S16_WAIT_MIN || 20);   // when no reset time can be read
const MAX_TRIES = Number(process.env.S16_MAX_TRIES || 60);          // per batch
const DENY = ['Bash(git push:*)','Bash(git reset:*)','Bash(git rebase:*)','Bash(git clean:*)','Bash(git stash:*)','Bash(git checkout -- :*)','Bash(git branch -D:*)','Bash(git branch -d:*)','Bash(docker desktop:*)'];
mkdirSync(LOGS, { recursive: true });

const sleep = ms => new Promise(r => setTimeout(r, ms));
const done = () => {
  const p = `${DIR}/PROGRESS.txt`;
  if (!existsSync(p)) return new Set();
  const out = new Set();
  for (const l of readFileSync(p,'utf8').split(/\r?\n/)) { const m = l.match(/^(T\d+)\s+DONE\b/); if (m) out.add(m[1]); }
  return out;
};
const log = m => { const line = `[${new Date().toISOString()}] ${m}`; console.log(line); appendFileSync(`${LOGS}/runner.log`, line + '\n'); };


// Starts a fresh Claude Code session, prints what it does LIVE in this terminal, writes the full text to a log file, returns all text.
const q = a => (/[\s()*|&<>^"]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a);
function short(v, n = 160) { const s = typeof v === 'string' ? v : JSON.stringify(v); return s.length > n ? s.slice(0, n) + '...' : s; }
function runLive(args, prompt, logFile) {
  return new Promise(resolve => {
    const child = spawn(`claude ${args.map(q).join(' ')}`, { shell: true, stdio: ['pipe', 'pipe', 'pipe'] });
    let all = '', buf = '';
    const out = s => { process.stdout.write(s); };
    const handle = line => {
      all += line + '\n';
      appendFileSync(logFile, line + '\n');
      let j; try { j = JSON.parse(line); } catch { out(line + '\n'); return; }
      if (j.type === 'assistant') {
        for (const c of j.message?.content || []) {
          if (c.type === 'text' && c.text) out(`\n${c.text}\n`);
          else if (c.type === 'tool_use') out(`  > ${c.name}: ${short(c.input?.command ?? c.input?.file_path ?? c.input?.pattern ?? c.input)}\n`);
        }
      } else if (j.type === 'user') {
        for (const c of j.message?.content || []) if (c.type === 'tool_result') {
          const t = Array.isArray(c.content) ? c.content.map(x => x.text || '').join(' ') : String(c.content ?? '');
          out(`    = ${short(t.replace(/\s+/g, ' '), 140)}\n`);
        }
      } else if (j.type === 'result') {
        out(`\n[result] ${j.is_error ? 'ERROR ' : ''}${j.result ?? ''}\n`);
      }
    };
    child.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (l) handle(l); } });
    child.stderr.on('data', d => { const s = String(d); all += s; appendFileSync(logFile, s); process.stderr.write(s); });
    child.on('close', () => { if (buf.trim()) handle(buf.trim()); resolve(all); });
    child.on('error', e => { all += String(e); resolve(all); });
    child.stdin.write(prompt); child.stdin.end();
  });
}

function limitWaitMs(text) {
  const epoch = text.match(/limit reached\|(\d{10})/i);
  if (epoch) return Math.max(60_000, Number(epoch[1]) * 1000 - Date.now() + 120_000);
  if (/limit reached|usage limit|rate limit|resets? (at|in)|overloaded|429/i.test(text)) return DEFAULT_WAIT_MIN * 60_000;
  return 0;
}

for (const b of BATCHES) {
  for (let t = 1; t <= MAX_TRIES; t++) {
    if (done().has(b)) { log(`${b} already DONE, skipping`); break; }
    log(`${b}: start (try ${t})`);
    const note = `RUNNER NOTE: this session runs on the computer named "${os.hostname()}" (user ${os.userInfo().username}, ${process.platform}). The owner has two laptops with Chrome and the Claude in Chrome extension; use ONLY the Chrome of this computer (see WHICH CHROME in 00_CONTEXT.txt).${process.env.S16_BROWSER ? ` The owner says the browser to select is named: ${process.env.S16_BROWSER}.` : ''}\n\n`;
    const prompt = note + readFileSync(`${DIR}/${FILES[b]}`, 'utf8');
    // Chrome: the batches test in a real Chrome tab through the Claude in Chrome extension (set S16_NO_CHROME=1 to run without it).
    const chrome = process.env.S16_NO_CHROME ? [] : ['--chrome'];
    const tools = ['Bash', 'Edit', 'Write', 'Read', 'Glob', 'Grep', 'ToolSearch', 'WebFetch', 'WebSearch', ...(process.env.S16_NO_CHROME ? [] : ['mcp__claude-in-chrome'])];
    const args = ['-p', ...chrome, '--output-format', 'stream-json', '--verbose', '--permission-mode', 'acceptEdits', '--allowedTools', ...tools, '--disallowedTools', ...DENY];
    const text = await runLive(args, prompt, `${LOGS}/${b}_try${t}.log`);
    const lastResult = [...text.split(/\r?\n/)].reverse().map(l => { try { const j = JSON.parse(l); return j.type === 'result' ? j.result : null; } catch { return null; } }).find(Boolean);
    const tail = short((lastResult || text.trim().split(/\r?\n/).slice(-3).join(' | ')), 300);
    log(`${b}: session ended. Tail: ${tail}`);
    if (done().has(b)) { log(`${b} DONE`); break; }
    const lastLine = String(lastResult || '').trim().split(/\r?\n/).pop();
    if (/^BLOCKED:/.test(lastLine)) { log(`${b} BLOCKED. Stopping. Read ${LOGS}/${b}_try${t}.log`); process.exit(2); }
    const wait = limitWaitMs(lastResult ? String(lastResult) : text.split(/\r?\n/).filter(l => !l.startsWith('{')).join('\n'));
    if (wait > 0) { log(`${b}: usage limit. Waiting ${Math.round(wait/60000)} min, then the same batch resumes in a fresh session`); await sleep(wait); continue; }
    if (t >= 2) { log(`${b}: ended without DONE and without a limit message, twice. Stopping. Read ${LOGS}/${b}_try${t}.log`); process.exit(3); }
    log(`${b}: ended without DONE, retrying once in 2 min`); await sleep(120_000);
  }
  if (!done().has(b)) { log(`${b} not finished after ${MAX_TRIES} tries. Stopping.`); process.exit(4); }
}
log('ALL BATCHES DONE (T1-T13). Read docs/project/sprints/sprint-16/reports/S16-FINAL_REPORT.md');
