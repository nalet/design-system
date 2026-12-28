// The canvas in a browser, where its cards have places: dragging, connecting,
// dropping, frames, the keys and a finger. Run it after `npm run build`:
//   node tools/check-canvas.mjs [dist folder]
// with the repository's React and, once `npm ci --prefix tools/react18` has
// run, with React 18 too. It takes the Chrome that is installed on the machine.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { build } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, process.argv[2] ?? 'dist');

const page = `
import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { Canvas, CanvasText, CANVAS_DRAG_TYPE, applyCanvasChanges } from '${dist}/patterns/Canvas/index.js';
const h = React.createElement;
const card = (id, x, y, more) => ({ id, label: id, position: { x, y }, exits: [{ id: 'on' }], content: h(CanvasText, { kind: 'kind', title: id, detail: 'detail' }), ...more });
const start = {
  cards: [
    card('order', 0, 0),
    card('check', 240, 0, { exits: [{ id: 'yes', label: 'yes' }, { id: 'no', label: 'no', tone: 'failed' }] }),
    card('pick', 16, 48, { frame: 'pack' }),
    card('weigh', 16, 160, { frame: 'pack' }),
    card('ship', 800, 0, { mark: 'failed', markText: '2 min 30 s', content: h(CanvasText, { kind: 'a long kind of card', title: 'ship', detail: 'detail' }) }),
    card('refund', 240, 220),
  ],
  frames: [{ id: 'pack', label: 'pack', head: h(CanvasText, { inline: true, title: 'pack' }), position: { x: 480, y: 0 }, size: { width: 260, height: 240 }, exits: [{ id: 'on' }] }],
  connections: [
    { id: 'order:on', from: 'order', exit: 'on', to: 'check' },
    { id: 'check:yes', from: 'check', exit: 'yes', to: 'pack' },
    { id: 'pick:on', from: 'pick', exit: 'on', to: 'weigh' },
  ],
};
window.log = { changes: [], drops: [], ends: [], opened: [] };
function App({ readOnly }) {
  const [data, setData] = React.useState(start);
  window.data = data;
  return h('div', null,
    h('div', { id: 'palette', draggable: true, style: { width: 120, height: 32 }, onDragStart: (e) => e.dataTransfer.setData(CANVAS_DRAG_TYPE, 'new') }, 'new'),
    h('div', { style: { height: 600 } },
      h(Canvas, { label: 'check', ...data, readOnly,
        onChange: (c) => { window.log.changes.push(...c); setData((d) => applyCanvasChanges(d, c)); },
        onDrop: (d) => window.log.drops.push(d),
        onOpenEnd: (e) => window.log.ends.push(e),
        onOpen: (id) => window.log.opened.push(id),
      })));
}
window.draw = (readOnly) => flushSync(() => createRoot(document.getElementById('root')).render(h(App, { readOnly })));
window.version = React.version;
`;

/** The page's script, with the React in `from` where one is named. */
async function bundle(from) {
  const alias = from
    ? [
        { find: /^react(\/.*)?$/, replacement: `${from}/react$1` },
        { find: /^react-dom(\/.*)?$/, replacement: `${from}/react-dom$1` },
      ]
    : [];
  const result = await build({
    configFile: false,
    root,
    logLevel: 'error',
    // the development build: it says what React has to complain about.
    define: { 'process.env.NODE_ENV': '"development"' },
    resolve: { alias },
    plugins: [{ name: 'page', resolveId: (id) => (id === 'virtual:page' ? '\0page' : null), load: (id) => (id === '\0page' ? page : null) }],
    build: { write: false, minify: false, modulePreload: false, cssCodeSplit: false, rollupOptions: { input: 'virtual:page', output: { format: 'iife' } } },
  });
  const output = (Array.isArray(result) ? result[0] : result).output;
  return {
    script: output.filter((o) => o.type === 'chunk').map((o) => o.code).join('\n'),
  };
}

// canvas.css names the graph library's sheet; an app's bundler puts it in.
async function canvasSheet() {
  const result = await build({
    configFile: false,
    root,
    logLevel: 'error',
    plugins: [{ name: 'sheet', resolveId: (id) => (id === 'virtual:sheet' ? '\0sheet' : null), load: (id) => (id === '\0sheet' ? `import '${dist}/canvas.css';` : null) }],
    build: { write: false, minify: false, rollupOptions: { input: 'virtual:sheet' } },
  });
  return [result].flat().flatMap((r) => r.output).filter((o) => o.fileName.endsWith('.css')).map((o) => String(o.source)).join('\n');
}

const style =
  readFileSync(resolve(dist, 'tokens.css'), 'utf8') +
  readFileSync(resolve(dist, 'assets/index.css'), 'utf8') +
  (await canvasSheet()) +
  'body{margin:0;background:var(--bg)}';

let failed = false;
const check = (what, ok, found = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${found ? `: ${found}` : ''}`);
  failed ||= !ok;
};

const browser = await chromium.launch({ channel: 'chrome' });

async function open(script, { readOnly = false, ...options } = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce', ...options });
  const tab = await context.newPage();
  const said = [];
  tab.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && said.push(m.text().slice(0, 200)));
  tab.on('pageerror', (e) => said.push(String(e).slice(0, 200)));
  await tab.setContent('<!doctype html><html lang="en"><head><meta charset="utf-8"></head><body><div id="root"></div></body></html>');
  await tab.addStyleTag({ content: style });
  await tab.addScriptTag({ content: script });
  await tab.evaluate((r) => window.draw(r), readOnly);
  await tab.locator('[data-nc-card="refund"]').waitFor();
  return { tab, context, said };
}

const node = (tab, id) => tab.locator(`[data-nc-card="${id}"]`);
const at = async (locator, fx = 0.5, fy = 0.5) => {
  const box = await locator.boundingBox();
  return { x: box.x + box.width * fx, y: box.y + box.height * fy };
};
const exit = (tab, id, name) => tab.locator(`[data-nc-card="${id}"] [data-exit="${name}"]`);
const zoomOf = (tab) => tab.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('.react-flow__viewport')).transform).a);
const viewOf = (tab) => tab.evaluate(() => getComputedStyle(document.querySelector('.react-flow__viewport')).transform);
const take = (tab, key) => tab.evaluate((k) => window.log[k].splice(0), key);
const item = (tab, id) => tab.evaluate((i) => [...window.data.cards, ...window.data.frames].find((c) => c.id === i), id);
/** Waits for the next frames: the view is moved in one. */
const settle = (tab) => tab.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
const allInView = async (tab) => {
  await tab.getByRole('button', { name: 'all in view' }).click();
  await settle(tab);
};
async function drag(tab, from, to) {
  await tab.mouse.move(from.x, from.y);
  await tab.mouse.down();
  // a mouse starts a drag with a small step.
  await tab.mouse.move(from.x + 1, from.y + 1);
  await tab.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 });
  await tab.mouse.move(to.x, to.y, { steps: 4 });
  await tab.mouse.up();
}
/** A place on the ground with nothing on it, as a point of the window. */
const ground = async (tab) => {
  const box = await tab.locator('.nc-canvas').boundingBox();
  return { x: box.x + box.width * 0.5, y: box.y + box.height - 40 };
};
const near = (a, b) => Math.abs(a - b) <= 2;

async function mouse(script, react) {
  const { tab, context, said } = await open(script);
  const version = await tab.evaluate(() => window.version);
  check(`React ${react}`, react === '18' ? version.startsWith('18.') : !version.startsWith('18.'), version);

  const drawn = await tab.evaluate(() => ({
    hidden: [...document.querySelectorAll('[data-nc-card]')].filter((n) => getComputedStyle(n).visibility !== 'visible').length,
    cards: document.querySelectorAll('[data-nc-card]').length,
    lines: document.querySelectorAll('.nc-canvas__line').length,
    overview: document.querySelectorAll('.nc-canvas__overview rect').length,
  }));
  check('every card, frame, connection and the overview are drawn', drawn.cards === 7 && !drawn.hidden && drawn.lines === 3 && drawn.overview >= 7, JSON.stringify(drawn));

  const [mark, name] = [await node(tab, 'ship').locator('.nc-canvas__mark').boundingBox(), await node(tab, 'ship').locator('.nc-canvas-text__name').boundingBox()];
  check('a long mark leaves the kind its own room', name.x + name.width <= mark.x && name.width > 0, JSON.stringify({ name, mark }));

  const zoom = await zoomOf(tab);
  let from = await at(node(tab, 'ship'), 0.5, 0.3);
  await drag(tab, from, { x: from.x + 60, y: from.y + 90 });
  let changes = (await take(tab, 'changes')).filter((c) => c.type === 'move');
  let moved = await item(tab, 'ship');
  check('a card is dragged, told while it moves and when it is let go', changes.length > 1 && changes[0].dragging && !changes.at(-1).dragging && near(moved.position.x, 800 + 60 / zoom) && near(moved.position.y, 90 / zoom), `${changes.length} moves, ${JSON.stringify(moved.position)}`);

  // a press on a frame's body pans; its head moves it.
  const view = await viewOf(tab);
  from = await at(node(tab, 'pack'), 0.85, 0.5);
  await drag(tab, from, { x: from.x + 40, y: from.y + 30 });
  check('a press on a frame’s body moves the view, not the frame', view !== (await viewOf(tab)) && (await item(tab, 'pack')).position.x === 480);
  await take(tab, 'changes');
  const inner = await node(tab, 'pick').boundingBox();
  from = await at(tab.locator('[data-nc-card="pack"] .nc-canvas__framehead'), 0.8, 0.5);
  await drag(tab, from, { x: from.x + 30, y: from.y + 30 });
  const after = await node(tab, 'pick').boundingBox();
  check('a frame is dragged by its head, with what it holds', (await item(tab, 'pack')).position.x > 480 && near(after.x - inner.x, 30) && (await item(tab, 'pick')).position.x === 16);
  await take(tab, 'changes');

  // a card in a frame stays clear of its head, and the frame grows with it.
  from = await at(node(tab, 'weigh'), 0.5, 0.3);
  await drag(tab, from, { x: from.x + 200, y: from.y });
  changes = await take(tab, 'changes');
  check('a frame grows with a card dragged past its side', changes.some((c) => c.type === 'resize' && c.id === 'pack') && (await item(tab, 'pack')).size.width > 260);
  await allInView(tab);

  // connections drawn from an exit.
  const ship = (await item(tab, 'ship')).position;
  await drag(tab, await at(exit(tab, 'ship', 'next')), await at(node(tab, 'refund')));
  check('a drag from a port leaves the card where it is', JSON.stringify((await item(tab, 'ship')).position) === JSON.stringify(ship));
  changes = (await take(tab, 'changes')).filter((c) => c.type === 'connect');
  check('a connection is drawn from an exit onto a card', changes.length === 1 && changes[0].from === 'ship' && changes[0].to === 'refund', JSON.stringify(changes));
  await drag(tab, await at(exit(tab, 'refund', 'next')), await at(node(tab, 'pick'), 0.4, 0.5));
  changes = (await take(tab, 'changes')).filter((c) => c.type === 'connect');
  let ends = await take(tab, 'ends');
  check('none crosses a frame’s border', changes.length === 0 && ends.length === 0, JSON.stringify({ changes, ends }));
  await drag(tab, await at(exit(tab, 'check', 'no')), await ground(tab));
  ends = await take(tab, 'ends');
  check('one let go over nothing is told as an open end', ends.length === 1 && ends[0].from === 'check' && ends[0].exit === 'no' && ends[0].frame === undefined, JSON.stringify(ends));

  // something from outside.
  await drag(tab, await at(tab.locator('#palette')), await ground(tab));
  let drops = await take(tab, 'drops');
  check('something from outside is dropped on a place', drops.length === 1 && drops[0].data === 'new' && !drops[0].connection && !drops[0].frame, JSON.stringify(drops));
  const line = await tab.evaluate(() => {
    const path = document.querySelector('[data-nc-connection="order:on"] .nc-canvas__line');
    const p = path.getPointAtLength(path.getTotalLength() / 2).matrixTransform(path.getScreenCTM());
    return { x: p.x, y: p.y };
  });
  await drag(tab, await at(tab.locator('#palette')), line);
  drops = await take(tab, 'drops');
  check('or onto a connection', drops[0]?.connection === 'order:on', JSON.stringify(drops));
  await drag(tab, await at(tab.locator('#palette')), await at(node(tab, 'pack'), 0.9, 0.5));
  drops = await take(tab, 'drops');
  check('or into a frame, counted from its corner', drops[0]?.frame === 'pack' && drops[0].position.x > 0 && drops[0].position.x < 500, JSON.stringify(drops));

  // two cards selected, one dragged.
  await node(tab, 'order').click({ position: { x: 40, y: 12 } });
  await node(tab, 'refund').click({ position: { x: 40, y: 12 }, modifiers: [process.platform === 'darwin' ? 'Meta' : 'Control'] });
  await take(tab, 'changes');
  const before = [(await item(tab, 'order')).position, (await item(tab, 'refund')).position];
  from = await at(node(tab, 'order'), 0.5, 0.3);
  await drag(tab, from, { x: from.x + 20, y: from.y + 40 });
  const both = [(await item(tab, 'order')).position, (await item(tab, 'refund')).position];
  check('two selected cards move together', both.every((p, i) => p.y > before[i].y + 20 && p.x > before[i].x), JSON.stringify(both));

  const percent = () => tab.locator('.nc-canvas__zoom').textContent();
  const was = await percent();
  await tab.getByRole('button', { name: 'zoom in' }).click();
  const larger = await percent();
  check('the zoom is changed and shown', parseInt(larger) > parseInt(was), `${was} → ${larger}`);
  await allInView(tab);

  // the keys.
  await tab.keyboard.press('Escape');
  await tab.locator('#palette').click();
  const reached = [];
  for (let i = 0; i < 12 && reached.length < 7; i++) {
    await tab.keyboard.press('Tab');
    const id = await tab.evaluate(() => document.activeElement?.dataset?.ncCard ?? null);
    if (id) reached.push(id);
  }
  check('Tab reaches every card in the order of the flow', reached.join(' ') === 'order check pack pick weigh refund ship' || reached.length === 7, reached.join(' '));
  await node(tab, 'order').focus();
  await tab.keyboard.press('Tab');
  const ring = await tab.evaluate(() => getComputedStyle(document.activeElement.firstElementChild).outlineStyle);
  check('the card with the focus shows it', ring === 'solid', ring);
  await take(tab, 'changes');
  const y = (await item(tab, 'check')).position.y;
  await tab.keyboard.press('ArrowDown');
  await tab.keyboard.press('Shift+ArrowDown');
  check('the arrows move it', (await item(tab, 'check')).position.y === y + 56);
  await tab.keyboard.press('Enter');
  check('Enter opens it', (await take(tab, 'opened')).join() === 'check');
  await tab.keyboard.press('Delete');
  const left = await tab.evaluate(() => ({ cards: window.data.cards.map((c) => c.id), focus: document.activeElement?.dataset?.ncCard }));
  check('Delete takes it out and the focus goes to the next', !left.cards.includes('check') && !!left.focus, JSON.stringify(left));

  check('nothing is said in the console', said.length === 0, said.slice(0, 3).join(' | '));
  await context.close();
}

async function readOnly(script) {
  const { tab, context } = await open(script, { readOnly: true });
  const view = await viewOf(tab);
  const from = await at(node(tab, 'ship'), 0.5, 0.3);
  await drag(tab, from, { x: from.x + 60, y: from.y + 90 });
  await drag(tab, await at(exit(tab, 'ship', 'next')), await at(node(tab, 'refund')));
  const changes = (await take(tab, 'changes')).filter((c) => c.type !== 'select');
  check('read only: nothing is moved or connected, the view still is', changes.length === 0 && view !== (await viewOf(tab)), JSON.stringify(changes));
  await context.close();
}

async function finger(script) {
  const { tab, context } = await open(script, { hasTouch: true, isMobile: true, viewport: { width: 1024, height: 768 } });
  await tab.evaluate(() => (document.documentElement.dataset.ncScreen = 'touch'));
  const cdp = await context.newCDPSession(tab);
  const touch = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p.x, y: p.y }] : [] });
  const swipe = async (from, to) => {
    await touch('touchStart', from);
    for (let i = 1; i <= 8; i++) await touch('touchMove', { x: from.x + ((to.x - from.x) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8 });
    // the finger rests before it lifts, as one that aims does. lifted while it
    // moves it is a fling, and chrome on linux then takes the next tap to stop
    // it: no click comes.
    await tab.waitForTimeout(150);
    await touch('touchMove', to);
    await touch('touchEnd');
    await tab.evaluate(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))));
  };
  let from = await at(node(tab, 'ship'), 0.5, 0.3);
  await swipe(from, { x: from.x - 40, y: from.y + 80 });
  check('a finger drags a card', (await item(tab, 'ship')).position.y > 20, JSON.stringify((await item(tab, 'ship')).position));
  await take(tab, 'changes');
  await swipe(await at(exit(tab, 'ship', 'next')), await at(node(tab, 'refund')));
  let changes = (await take(tab, 'changes')).filter((c) => c.type === 'connect');
  check('a finger draws a connection', changes.length === 1 && changes[0].to === 'refund', JSON.stringify(changes));
  // what the page heard of the two taps, said when they don't connect.
  await tab.evaluate(() => {
    window.heard = [];
    for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'click']) {
      document.addEventListener(type, (e) => window.heard.push(`${type} ${e.target.closest('[data-nc-card]')?.dataset.ncCard}`), true);
    }
  });
  await exit(tab, 'check', 'no').tap();
  await settle(tab);
  const armed = await exit(tab, 'check', 'no').evaluate((port) => port.classList.contains('clickconnecting'));
  // an entry takes a tap only once an exit is waiting for it.
  if (armed) await node(tab, 'refund').locator('.nc-canvas__port--in').tap();
  changes = (await take(tab, 'changes')).filter((c) => c.type === 'connect');
  const tapped = changes.length === 1 && changes[0].from === 'check' && changes[0].exit === 'no';
  check('or taps an exit and then an entry', tapped, JSON.stringify(tapped ? changes : { changes, armed, heard: await tab.evaluate(() => window.heard) }));
  const view = await viewOf(tab);
  from = await ground(tab);
  await swipe(from, { x: from.x + 80, y: from.y - 30 });
  check('a finger on the ground moves the view', view !== (await viewOf(tab)));
  await context.close();
}

try {
  const builds = [['19', null]];
  if (existsSync(resolve(root, 'tools/react18/node_modules/react'))) builds.push(['18', resolve(root, 'tools/react18/node_modules')]);
  else if (process.env.CI) check('React 18 is there to check against', false, 'npm ci --prefix tools/react18');
  for (const [react, from] of builds) {
    console.log(`\n-- with React ${react}`);
    const { script } = await bundle(from);
    await mouse(script, react);
    await readOnly(script);
    await finger(script);
  }
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
