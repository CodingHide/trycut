// The Learn page (#/learn): how to use TryCut in six steps, for someone who has never edited a video with an agent.
import { h, api, toast } from './app.js';
import { icon, ic } from './icons.js';
import { agentName } from './agent.js';

const copy = async t => { try { await navigator.clipboard.writeText(t); toast('Copied. Paste it into ' + agentName() + '.'); } catch { toast('Could not copy. Select the text and copy it.', true); } };
const key = k => h('kbd', {}, k);

export async function learnPage(page) {
  const [c, projects, fix] = await Promise.all([api('/api/config').catch(() => ({})), api('/api/projects').catch(() => null), api('/api/fix').catch(() => ({}))]);
  const roots = (c.roots || []).filter(r => r.enabled !== false), films = (roots.find(r => r.type === 'container') || {}).path || c.workspace || '';
  const list = Array.isArray(projects) ? projects : projects?.projects || [], has = list.length > 0, name = agentName();
  const ask = `Make a 15-second vertical video (1080x1920) that explains one surprising fact about sleep. Check the fact in a trusted source first. Put it in a new folder inside ${films || 'my films folder'}, then open it in TryCut with hub_live. Do not render.`;
  const step = (n, title, text, art, ...more) => h('section', { class: 'lstep' }, h('div', { class: 'lart', 'aria-hidden': 'true' }, art), h('div', { class: 'ltext' }, h('h2', {}, h('span', { class: 'lnum' }, String(n)), title), ...[].concat(text).map(t => h('p', {}, ...[].concat(t))), ...more));
  const phone = (...kids) => h('div', { class: 'a-phone' }, ...kids);
  page.append(
    h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Learn TryCut'), h('p', { class: 'sub' }, `${name} writes your video as code. TryCut lets you watch it at once, point at what is wrong, and render only when you like it.`))),
    h('div', { class: 'lsteps' },
      step(1, `Ask ${name} for a video`, 'Open Claude Code and paste this. Change the subject to anything you like.',
        h('div', { class: 'a-chat' }, h('i', { class: 'me' }), h('i'), h('i', { class: 's' })),
        h('div', { class: 'lprompt' }, h('code', {}, ask), h('button', { class: 'primary', onclick: () => copy(ask) }, 'Copy')),
        !has && c.example?.available && !c.example?.installed ? h('p', {}, h('button', { onclick: async e => { e.currentTarget.disabled = true; try { await api('/api/example/install', { method: 'POST' }); toast('The example film is on the Films page.'); location.hash = '#/'; } catch (err) { toast(err.message, true); } } }, ic('play', 'Or start with the example film'))) : null),
      step(2, 'Watch it, without rendering', [['Open the film on the ', h('a', { href: '#/' }, 'Films'), ' page. It plays straight from the code. When the code changes, the player reloads at the same moment.'], [key('Space'), ' plays and pauses. ', key('←'), ' ', key('→'), ' go one frame back or forward.']],
        phone(h('b', { class: 'a-play' }, icon('play')))),
      step(3, 'Click what is wrong', 'Click the picture where you see a problem and type what you want, for example “make this bigger”. Press Enter. You can also draw a circle or an arrow, or mark a range of time.',
        phone(h('b', { class: 'a-ring' }), h('span', { class: 'a-note' }, 'make this bigger'))),
      step(4, fix.available ? 'Press “Fix now with Claude”' : `Send the notes to ${name}`, fix.available
        ? [`Claude gets the exact moment, your words and the picture with your drawing. It fixes the code on this computer with your own Claude account, so it uses your plan. It can only edit files in that film’s folder.`, 'You see the change in the player when it is done.']
        : [`Press “Send to ${name}”. It gets the exact moment, your words and the picture with your drawing.`, 'TryCut did not find Claude Code on this computer. When it is installed, a “Fix now with Claude” button appears here too.'],
        h('div', { class: 'a-fix' }, h('span', {}, icon('bolt')), h('i'), h('i', { class: 's' }))),
      step(5, 'Check it before you render', ['Press Render. TryCut first checks the length, the sound level, missing files and the first frame, so you do not find a mistake after a long render.', 'For a vertical video, press the grid button on the player to see which parts the app buttons cover.'],
        phone(h('b', { class: 'a-safe' }))),
      step(6, 'Render and post', [['Choose Full HD, 2K or 4K and press Render. One video renders at a time and you can keep working. Finished videos are on the ', h('a', { href: '#/outputs' }, 'Recent renders'), ' page', c.outputsDir ? [' and in ', h('span', { class: 'mono' }, c.outputsDir)] : '', '.'].flat()],
        h('div', { class: 'a-bar' }, h('i')))),
    h('div', { class: 'panel lmore' }, h('h2', {}, 'Good to know'), h('ul', {},
      h('li', {}, 'All your films stay on this computer. TryCut has no account and sends nothing anywhere. ' + name + ' works with its own account.'),
      h('li', {}, 'It plays films that define ', h('code', {}, 'window.renderOut(t)'), ' and HyperFrames videos. A HyperFrames video plays and takes notes here; ask ', name, ' to render it.'),
      h('li', {}, 'The ', h('a', { href: '#/now' }, 'Now'), ' page shows what ' + name + ' is doing, the tokens it used, and a warning when it has been quiet for a few minutes.'),
      h('li', {}, 'In the player, press ', key('?'), ' for every keyboard shortcut.'))));
}
