// "Fix now": runs Claude Code on this computer, in the film's folder, with the open notes (moment, words, picture, code
// lines), so the user does not have to copy anything into a chat. One run per film; it can be stopped. Claude may read
// and edit files inside the film's folder and nothing else: no commands, so it cannot start a render.
// The idea and the stream handling come from Final Phase Lite (MIT, (c) 2026 Final Phase).
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import * as notesApi from './notes.js';
import { isOpenNote } from './legacy.js';
import { findTool } from './platform.js';
import { describeTool } from './activity.js';

const fail = (code, msg) => Object.assign(new Error(msg), { code });
const runs = new Map();        // film id → { state, startedAt, step, ids, … }
const kids = new Map();
const subs = new Set();
export const onFix = fn => { subs.add(fn); return () => subs.delete(fn); };
const emit = r => { for (const fn of subs) try { fn(r); } catch { } };
export const busy = () => kids.size > 0;
export const state = id => runs.get(id) || { project: id, state: 'none' };

let found;   // Claude Code's program, looked up once
export function claudeBin() {
  if (process.env.TRYCUT_CLAUDE) return process.env.TRYCUT_CLAUDE;
  if (found && fs.existsSync(found)) return found;
  const home = process.env.HOME || '', extra = [path.join(home, '.local/bin/claude'), path.join(home, '.claude/local/claude'), '/opt/homebrew/bin/claude', '/usr/local/bin/claude', path.join(home, '.npm-global/bin/claude')];
  let t = null; try { t = findTool('claude'); } catch { }
  found = [t, ...extra].find(f => f && path.isAbsolute(f) && fs.existsSync(f)) || null;
  return found;
}
export const info = () => ({ available: !!claudeBin() });

const TC = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;
export function promptFor(p, notes) {
  const lines = notes.map(n => {
    const im = n.images || {}, pics = [im.crop, im.annotated || im.frame, im.start, im.end].filter(Boolean);
    return [`#${n.id} at ${TC(n.at ?? n.t)}${n.t2 != null ? ` (from ${TC(n.t)} to ${TC(n.t2)})` : ''}: ${n.text || '(no words: look at the drawing)'}`,
      n.say ? `   narration there: "${String(n.say).slice(0, 200)}"` : '', n.inside?.length ? `   the drawing is on: ${n.inside.join(' | ')}` : '',
      ...(n.code || []).map(c => `   code: ${c.file}:${c.line}  ${c.text}`), pics.length ? `   pictures (open with Read): ${pics.join(' , ')}` : ''].filter(Boolean).join('\n');
  });
  return `You are fixing a video that is written as code in this folder. The user watched it in TryCut and left ${notes.length} note${notes.length === 1 ? '' : 's'}:\n\n${lines.join('\n\n')}\n\n`
    + 'Change only what the notes ask for, in this folder. A CLAUDE.md, STATE.md or README here explains the film. Times are seconds in the film. You cannot run commands and must not render: the preview reloads by itself.\n'
    + 'End with one line per note, exactly in this form: "#<number>: <what you changed, in plain words>". If you could not fix a note, write "#<number>: NOT FIXED <why>".';
}
// "#3: made it bigger" / "#4: NOT FIXED no such text" → Map(id → { ok, text })
export function readResult(text) {
  const out = new Map();
  for (const m of String(text || '').matchAll(/^[\s>*\-`]*#(\d+)\s*[:：]\s*(.+?)[\s*`]*$/gm)) { const no = /^\**NOT FIXED\**[\s:,.-]*/i.exec(m[2]); out.set(+m[1], { ok: !no, text: (no ? m[2].slice(no[0].length) : m[2]).slice(0, 400) }); }
  return out;
}
export const ARGS = ['-p', '--output-format', 'stream-json', '--verbose', '--permission-mode', 'acceptEdits', '--allowedTools', 'Read,Glob,Grep,Edit(./**),Write(./**)', '--disallowedTools', 'Bash,WebFetch,WebSearch'];

export function start(p, ids) {
  if (p.group) throw fail(400, 'This is a folder of loose files, not one film');
  if (kids.has(p.id)) throw fail(409, 'Claude is already fixing this film');
  const bin = claudeBin(); if (!bin) throw fail(400, 'Claude Code was not found on this computer. Install it, or use "Send to agent".');
  const want = Array.isArray(ids) && ids.length ? new Set(ids.map(Number)) : null;
  const notes = notesApi.list(p).filter(n => isOpenNote(n) && (!want || want.has(n.id)));
  if (!notes.length) throw fail(400, 'There are no open notes to fix');
  if (notes.some(n => n.pending)) throw fail(409, 'The pictures of a note are still being made. Try again in a moment.');
  const r = { project: p.id, state: 'running', startedAt: Date.now(), endedAt: null, step: 'Starting Claude', steps: 0, ids: notes.map(n => n.id), tokens: null, cost: null, error: null, fixed: 0 };
  runs.set(p.id, r);
  const set = (n, patch) => { try { notesApi.noteChanged(p, notesApi.update(p, n.id, patch, 'claude'), { by: 'claude' }); } catch { } };   // the note may be deleted meanwhile
  const child = spawn(bin, ARGS, { cwd: p.path, stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, FORCE_COLOR: '0' } });
  kids.set(p.id, child);
  for (const n of notes) set(n, { status: 'claude' });
  let carry = '', err = '', result = null;
  const line = l => {
    let e; try { e = JSON.parse(l); } catch { return; }
    if (e.type === 'assistant') for (const b of e.message?.content || []) if (b?.type === 'tool_use') {
      const a = describeTool(String(b.name), b.input, { cwd: p.path }).action; if (!a) continue;
      r.step = a.text || `${a.verb} ${a.file ? path.basename(a.file) : 'a file'}`; r.steps++; emit({ ...r });
    }
    if (e.type === 'result') result = e;
  };
  child.stdout.setEncoding('utf8'); child.stdout.on('data', c => { const parts = (carry + c).split('\n'); carry = parts.pop() ?? ''; parts.forEach(line); });
  child.stderr.setEncoding('utf8'); child.stderr.on('data', c => { err = (err + c).slice(-2000); });
  child.stdin.on('error', () => { }); child.stdin.end(promptFor(p, notes));
  let ended = false;
  const finish = why => {
    if (ended) return; ended = true; kids.delete(p.id); if (carry) line(carry);
    r.endedAt = Date.now();
    const u = result?.usage; if (u) r.tokens = (u.input_tokens || 0) + (u.output_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0);
    if (typeof result?.total_cost_usd === 'number') r.cost = result.total_cost_usd;
    const ok = !!result && result.subtype === 'success' && !result.is_error, said = ok ? readResult(result.result) : new Map();
    for (const n of notes) { const s = said.get(n.id); if (s?.ok) { r.fixed++; set(n, { status: 'fixed', reply: s.text }); } else set(n, { status: 'open', reply: s?.text || undefined }); }
    r.state = r.stopped ? 'stopped' : ok ? 'done' : 'failed'; r.step = '';
    if (r.state === 'failed') r.error = why || String(result?.result || '').slice(0, 300) || err.trim().split('\n').slice(-2).join(' ').slice(0, 300) || 'Claude Code ended unexpectedly';
    emit({ ...r });
  };
  child.on('error', e => finish('Could not start Claude Code: ' + e.message));
  child.on('close', () => finish());
  emit({ ...r }); return { ...r };
}
export function stop(id) {
  const c = kids.get(id), r = runs.get(id); if (!c) return false;
  r.stopped = true; c.kill('SIGINT'); setTimeout(() => { if (kids.get(id) === c) c.kill('SIGKILL'); }, 4000).unref?.();
  return true;
}
