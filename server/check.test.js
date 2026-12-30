import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { missingFiles, soundItem, lengthItem } from './check.js';
import { locate, parseDescription } from './locate.js';
import { isHyperframes } from './live.js';

const dir = path.join(import.meta.dirname, '..', '.test-tmp', 'check-film');
test('missing files: only plain relative names that are not there', () => {
  fs.mkdirSync(path.join(dir, 'img'), { recursive: true }); fs.writeFileSync(path.join(dir, 'img', 'a.png'), '');
  fs.writeFileSync(path.join(dir, 'index.html'), `<style>@font-face{src:url(fonts/x.woff2)} i{background:url('img/a.png')} b{background:url(data:image/png;base64,AA)}</style>
<img src="img/a.png"><img src="img/b.png?v=2"><script src="https://x.test/a.js"></script><script>const s = 'img/' + n + '.png';</script><a href="page">x</a>`);
  assert.deepEqual(missingFiles(dir, 'index.html').sort(), ['fonts/x.woff2', 'img/b.png']);
});
test('sound and length rules', () => {
  assert.equal(soundItem({ lufs: -14, peak: -1.5 }).level, 'ok'); assert.equal(soundItem({ lufs: -99, peak: -99 }).level, 'bad');
  assert.equal(soundItem({ lufs: -25, peak: -6 }).level, 'warn'); assert.equal(soundItem({ lufs: -14, peak: 0.1 }).level, 'warn'); assert.equal(soundItem(null).level, 'warn');
  assert.equal(lengthItem(15.6, 15.6).level, 'ok'); assert.equal(lengthItem(10, 12).level, 'bad'); assert.equal(lengthItem(20, 12).level, 'warn');
});
test('locate: an id beats a class, and the code line is found', () => {
  fs.writeFileSync(path.join(dir, 'film.js'), "gsap.to('#title', { x: 5 })\nconst other = 1\n"); fs.writeFileSync(path.join(dir, 'index.html'), '<div id="title" class="big">Hi</div>\n<p class="big">x</p>');
  assert.deepEqual(parseDescription('<div#title.big> "Hi"'), { tag: 'div', id: 'title', classes: ['big'] });
  assert.deepEqual(locate(dir, ['<div#title.big> "Hi"']).map(x => x.file + ':' + x.line).sort(), ['film.js:1', 'index.html:1']);
  assert.deepEqual(locate(dir, ['nonsense']), []);
});
test('HyperFrames pages are recognised, pages with their own hook are left alone', () => {
  assert.equal(isHyperframes('<div data-composition-id="main">'), true);
  assert.equal(isHyperframes('<div data-composition-id="main"><script>window.renderOut=1</script>'), false); assert.equal(isHyperframes('<canvas>'), false);
});
