// Where an element of the picture lives in the film's code: the line that makes it, the style that styles it, the lines
// that animate it. A note then points the agent at the exact lines. Adapted from Final Phase Lite (MIT, (c) 2026 Final Phase).
import fs from 'node:fs';
import path from 'node:path';

const CODE = /\.(html?|css|m?js)$/i;
const SKIP = /^(node_modules|renders?|assets|dist|build|out|audio|fonts|img|images|vendor)$/i;
function codeFiles(dir, depth = 2, out = []) {
  let list = []; try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of list) {
    if (e.name.startsWith('.') || out.length > 200) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (depth > 0 && !SKIP.test(e.name)) codeFiles(p, depth - 1, out); }
    else if (e.isFile() && CODE.test(e.name)) { try { if (fs.statSync(p).size < 2e6) out.push(p); } catch { } }
  }
  return out;
}
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// "<div#title.clip.big> …" → { tag, id, classes }
export function parseDescription(d) {
  const m = /^<([a-z0-9-]+)(#[^.\s>]+)?((?:\.[^.\s>]+)*)>/i.exec(String(d));
  return m ? { tag: m[1].toLowerCase(), id: m[2]?.slice(1) ?? null, classes: (m[3] ?? '').split('.').filter(Boolean) } : null;
}
export function locate(root, inside, max = 8) {
  const targets = (inside || []).map(parseDescription).filter(Boolean); if (!targets.length) return [];
  const texts = codeFiles(root).map(f => { try { return [f, fs.readFileSync(f, 'utf8').split('\n')]; } catch { return [f, []]; } });
  const found = [], seen = new Set();
  for (const t of targets) {
    const c = t.classes.find(x => x !== 'clip');
    const res = t.id ? [new RegExp(`id\\s*=\\s*["']${esc(t.id)}["']`), new RegExp(`#${esc(t.id)}(?![\\w-])`)]
      : c ? [new RegExp(`class\\s*=\\s*["'][^"']*\\b${esc(c)}\\b`), new RegExp(`\\.${esc(c)}(?![\\w-])`)] : [];
    for (const re of res) for (const [f, lines] of texts) lines.forEach((line, i) => {
      const key = f + ':' + i; if (found.length >= max || seen.has(key) || !re.test(line)) return;
      seen.add(key); found.push({ file: path.relative(root, f).split(path.sep).join('/'), line: i + 1, text: line.trim().slice(0, 160) });
    });
  }
  return found;
}
