// One picture of a live film page made of page elements (HyperFrames): the browser window cannot copy such a page into a
// canvas, so an invisible Chrome opens the same live page, goes to the moment and takes a screenshot. The browser stays
// open for a minute, so the next picture is quick.
import path from 'node:path';
import fs from 'node:fs';
import { findBrowser } from './platform.js';

let browser = null, page = null, pageKey = '', idle = null, chain = Promise.resolve();
async function open(url, w, h, key) {
  if (!browser || !browser.connected) {
    const exe = findBrowser()?.path; if (!exe) throw new Error('Chrome was not found');
    const { default: puppeteer } = await import('puppeteer-core');
    browser = await puppeteer.launch({ executablePath: exe, headless: 'new', args: ['--hide-scrollbars', '--mute-audio', ...(process.getuid?.() === 0 ? ['--no-sandbox'] : [])] }); page = null;
  }
  if (!page || page.isClosed() || pageKey !== key) {
    if (page && !page.isClosed()) await page.close().catch(() => { });
    page = await browser.newPage(); pageKey = key;
    await page.setViewport({ width: w, height: h });
    await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    await page.waitForFunction('window.READY === true', { timeout: 30000 });
  }
  return page;
}
async function take({ url, w, h, key, t, file }) {
  clearTimeout(idle);
  try {
    const pg = await open(url, w, h, key);
    await pg.evaluate(async x => { window.renderOut(x); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }, t);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await pg.screenshot({ path: file, type: 'jpeg', quality: 88 });
    return file;
  } finally { idle = setTimeout(closeShots, 60e3); idle.unref?.(); }
}
export function shoot(o) { const job = chain.then(() => take(o)); chain = job.catch(() => { }); return job; }
export async function closeShots() { const b = browser; browser = null; page = null; pageKey = ''; await b?.close().catch(() => { }); }
