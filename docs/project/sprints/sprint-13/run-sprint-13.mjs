// Runs Sprint 13 batch after batch, each in a FRESH Claude Code session.
// Resumes by itself: reads PROGRESS.txt, skips batches already DONE, waits and retries when the usage limit is hit.
// Run from the repo root:  node docs/project/sprints/sprint-13/run-sprint-13.mjs
import { spawn } from 'node:child_process';
import { readFileSync, existsSync, mkdirSync, appendFileSync, writeFileSync } from 'node:fs';

const BATCHES = ['B1','B2','B3','B4','B5','B6','B7','B8'];
const FILES = { B1:'11_B1.txt',B2:'12_B2.txt',B3:'13_B3.txt',B4:'14_B4.txt',B5:'15_B5.txt',B6:'16_B6.txt',B7:'17_B7.txt',B8:'18_B8.txt' };
const DIR = 'docs/project/sprints/sprint-13';
const LOGS = `${DIR}/reports/logs`;
const DEFAULT_WAIT_MIN = Number(process.env.S13_WAIT_MIN || 20);   // when no reset time can be read
const MAX_TRIES = Number(process.env.S13_MAX_TRIES || 60);          // per batch
const DENY = ['Bash(git push:*)','Bash(git reset:*)','Bash(git rebase:*)','Bash(git clean:*)','Bash(git stash:*)','Bash(git checkout -- :*)','Bash(git branch -D:*)','Bash(git branch -d:*)','Bash(docker desktop:*)'];
mkdirSync(LOGS, { recursive: true });

const sleep = ms => new Promise(r => setTimeout(r, ms));
const done = () => {
  const p = `${DIR}/PROGRESS.txt`;
  if (!existsSync(p)) return new Set();
  const out = new Set();
  for (const l of readFileSync(p,'utf8').split(/\r?\n/)) { const m = l.match(/^(B[1-8])\s+DONE\b/); if (m) out.add(m[1]); }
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
    const prompt = readFileSync(`${DIR}/${FILES[b]}`, 'utf8');
    const args = ['-p', '--output-format', 'stream-json', '--verbose', '--permission-mode', 'acceptEdits', '--allowedTools', 'Bash', 'Edit', 'Write', 'Read', 'Glob', 'Grep', '--disallowedTools', ...DENY];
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
log('ALL BATCHES DONE (B1-B8). Read docs/project/sprints/sprint-13/reports/S13-B8_REPORT.md');
