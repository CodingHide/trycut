// "Ready to render?": quick facts about a film before a long render, so a mistake is found now and not afterwards.
// Reads files and measures the sound once; draws nothing (the review page adds what only the open preview can see).
import fs from 'node:fs';
import path from 'node:path';
import { run, probe, TOOLS } from './util.js';
import { findBrowser } from './platform.js';

const item = (id, level, title, detail = '') => ({ id, level, title, detail });   // level: ok | warn | bad
const sec = s => (Math.round(s * 100) / 100) + ' s';

// files the page asks for by a plain relative name that do not exist
export function missingFiles(root, page) {
  const out = new Set(), dir = path.dirname(path.join(root, page));
  let html = ''; try { html = fs.readFileSync(path.join(root, page), 'utf8'); } catch { return []; }
  const see = (base, ref) => {
    ref = ref.trim(); if (!ref || /^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(ref) || /[${}<>+`\\]/.test(ref) || !/\.[a-z0-9]{2,5}(?:[?#]|$)/i.test(ref)) return;
    let rel; try { rel = decodeURIComponent(ref.replace(/[?#].*$/, '')); } catch { return; }
    if (!fs.existsSync(path.resolve(base, rel))) out.add(path.relative(root, path.resolve(base, rel)).split(path.sep).join('/'));
  };
  const css = (base, s) => { for (const m of s.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) see(base, m[1]); };
  for (const m of html.matchAll(/<(?:script|img|audio|video|source|link|iframe)\b[^>]*?\s(?:src|href)\s*=\s*["']([^"']+)["']/gi)) {
    see(dir, m[1]);
    if (/\.css$/i.test(m[1]) && !/^[a-z]+:/i.test(m[1])) try { const f = path.resolve(dir, m[1]); css(path.dirname(f), fs.readFileSync(f, 'utf8')); } catch { }
  }
  css(dir, html);
  return [...out];
}

// integrated loudness and true peak of a sound file (cached by size + time)
const heard = new Map();
export async function loudness(file) {
  let key; try { const s = fs.statSync(file); key = file + s.size + s.mtimeMs; } catch { return null; }
  if (heard.has(key)) return heard.get(key);
  const r = await run(TOOLS.ffmpeg, ['-hide_banner', '-nostats', '-i', file, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-']);
  const tail = r.stderr.slice(r.stderr.lastIndexOf('Summary:')), I = /I:\s*(-?[\d.]+|-inf) LUFS/.exec(tail), P = /Peak:\s*(-?[\d.]+|-inf) dBFS/.exec(tail);
  const out = I && P ? { lufs: I[1] === '-inf' ? -99 : +I[1], peak: P[1] === '-inf' ? -99 : +P[1] } : null;
  heard.set(key, out); return out;
}
export function soundItem(m) {
  if (!m) return item('loud', 'warn', 'Could not measure the sound');
  const facts = `${m.lufs} LUFS, peak ${m.peak} dB`;
  if (m.lufs < -60) return item('loud', 'bad', 'The sound is silent', facts);
  if (m.peak > -0.5) return item('loud', 'warn', 'The sound may crackle', `${facts}. Keep the peak under -1 dB.`);
  if (m.lufs < -19) return item('loud', 'warn', 'The sound is quiet', `${facts}. About -14 LUFS is a good level for social video.`);
  if (m.lufs > -11) return item('loud', 'warn', 'The sound is very loud', `${facts}. About -14 LUFS is a good level for social video.`);
  return item('loud', 'ok', 'Sound level is good', facts);
}
export function lengthItem(film, sound) {
  if (sound > film + 0.25) return item('length', 'bad', `The sound is cut off by ${sec(sound - film)}`, `Film ${sec(film)}, sound ${sec(sound)}.`);
  if (sound < film - 1.5) return item('length', 'warn', `The last ${sec(film - sound)} have no sound`, `Film ${sec(film)}, sound ${sec(sound)}.`);
  return item('length', 'ok', 'Film and sound have the same length', sec(film));
}
export async function checkFilm(p, li, rc) {
  if (!li?.ok) return { items: [item('page', 'bad', 'The film cannot be played from its code', li?.reason || '')], at: Date.now() };
  const items = [], root = p.studio || p.path;
  if (li.durFrom === 'default') items.push(item('length', 'bad', 'The film’s length is not set', 'TryCut guessed 60 s. Ask your agent to save the real length.'));
  // the length the render uses, when it is not the one the preview plays
  let file = null; try { file = +fs.readFileSync(path.join(p.path, 'dur.txt'), 'utf8').trim() || null; } catch { }
  const renderDur = file || +rc?.env?.DUR || null;
  if (renderDur && li.durFrom !== 'default' && Math.abs(renderDur - li.dur) > 0.06) items.push(item('dur', 'bad', 'The render has a different length than the preview', `Preview ${sec(li.dur)}, render ${sec(renderDur)}.`));
  if (li.audioPath) {
    const a = await probe(li.audioPath).catch(() => null);
    if (a?.dur && li.durFrom !== 'default') items.push(lengthItem(li.dur, a.dur));
    items.push(soundItem(await loudness(li.audioPath)));
  } else if (!li.html) items.push(item('sound', 'warn', 'This film has no sound'));
  const miss = p.studio ? [] : missingFiles(root, li.page);
  items.push(miss.length ? item('files', 'bad', `${miss.length} file${miss.length === 1 ? ' is' : 's are'} missing`, miss.slice(0, 6).join(', ')) : item('files', 'ok', 'All pictures, fonts and scripts are there'));
  if (li.w % 2 || li.h % 2) items.push(item('size', 'bad', 'The width and height must be even numbers', `${li.w}×${li.h}`));
  else items.push(item('size', 'ok', `${li.w}×${li.h}${li.h > li.w ? ' vertical' : li.h === li.w ? ' square' : ''}, ${li.fps} fps`));
  if (!findBrowser()?.path) items.push(item('chrome', 'bad', 'Google Chrome is not installed', 'Renders are drawn by Chrome.'));
  const open = p.notesOpen || 0; if (open) items.push(item('notes', 'warn', `${open} note${open === 1 ? '' : 's'} not fixed yet`));
  return { items, at: Date.now() };
}
