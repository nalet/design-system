// Where a press on a field lands, measured in a browser: the browser's own
// control covers the field. Run it after `npm run build`:
//   node tools/check-press.mjs [dist folder] [stylesheet]
// It takes the Chrome that is installed on the machine.
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { build } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, process.argv[2] ?? 'dist');

const page = `
import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { Select, Input, FilterBar } from '${pathToFileURL(resolve(dist, 'index.js')).pathname}';
const h = React.createElement;
const options = [{ value: 'a', label: 'eu-central' }];
const cases = [];
const add = (name, child, width = 320) => cases.push(h('div', { key: name, 'data-case': name, style: { width, padding: 8 } }, child));
for (const size of ['sm', 'md', 'lg']) {
  add('select ' + size, h(Select, { selectSize: size, options, 'aria-label': 'region' }));
  add('input ' + size, h(Input, { inputSize: size, 'aria-label': 'name' }));
  for (const type of ['number', 'search'])
    add('input ' + type + ' ' + size, h(Input, { inputSize: size, type, 'aria-label': type }));
  add('input with affixes ' + size, h(Input, { inputSize: size, leading: '>', trailing: 'ms', 'aria-label': 'delay' }));
}
const facet = { type: 'select', id: 'a', label: 'region', value: 'a', options, onChange() {} };
for (const size of ['md', 'lg']) add('filter bar ' + size, h(FilterBar, { size, filters: [facet] }), 900);
window.draw = () => flushSync(() => createRoot(document.getElementById('root')).render(h(React.Fragment, null, cases)));
`;

const result = await build({
  configFile: false,
  root,
  logLevel: 'error',
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [{ name: 'page', resolveId: (id) => (id === 'virtual:page' ? '\0page' : null), load: (id) => (id === '\0page' ? page : null) }],
  build: { write: false, minify: false, modulePreload: false, rollupOptions: { input: 'virtual:page', output: { format: 'iife' } } },
});
const output = (Array.isArray(result) ? result[0] : result).output;
const script = output.filter((o) => o.type === 'chunk').map((o) => o.code).join('\n');
// the built components import no css of their own: the package's one stylesheet
// holds it. a second argument measures another stylesheet over the same script.
const sheet = resolve(root, process.argv[3] ?? resolve(dist, 'assets/index.css'));
const style = readFileSync(resolve(dist, 'tokens.css'), 'utf8') + readFileSync(sheet, 'utf8');

// every second pixel inside the field's edge: how many of them don't reach the
// control. an affix is not the control: beside one, only the control's own
// columns are measured, over the whole height of the field.
const missed = () =>
  Array.from(document.querySelectorAll('[data-case]'), (cell) => {
    const field = cell.querySelector('.nc-select, .nc-input');
    const control = field.querySelector('select, input');
    field.scrollIntoView({ block: 'center' });
    const box = field.getBoundingClientRect();
    const own = control.getBoundingClientRect();
    const affixes = field.querySelector('.nc-input__affix') !== null;
    const [from, to] = affixes ? [own.left, own.right] : [box.left + 1, box.right - 1];
    let points = 0;
    let out = 0;
    for (let y = box.top + 1.5; y < box.bottom - 1; y += 2) {
      for (let x = from + 0.5; x < to; x += 2) {
        points += 1;
        if (document.elementFromPoint(x, y) !== control) out += 1;
      }
    }
    return { name: cell.dataset.case, points, out };
  });

const browser = await chromium.launch({ channel: 'chrome' });
let failed = false;
const check = (what, ok, found = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${found ? `: ${found}` : ''}`);
  failed ||= !ok;
};

try {
  for (const screen of ['pointer', 'touch', 'tv']) {
    for (const dir of ['ltr', 'rtl']) {
      const tab = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
      const attribute = screen === 'pointer' ? '' : `data-nc-screen="${screen}"`;
      await tab.setContent(`<!doctype html><html ${attribute} dir="${dir}"><head><meta charset="utf-8"><style>${style}</style></head><body><div id="root"></div></body></html>`);
      await tab.addScriptTag({ content: script });
      await tab.evaluate(() => window.draw());
      // a filter bar shows its selects once it has measured its width.
      for (const name of ['md', 'lg']) await tab.locator(`[data-case="filter bar ${name}"] select`).waitFor();
      const cases = await tab.evaluate(missed);
      const bad = cases.filter((c) => c.out > 0 || c.points === 0);
      check(`${screen}, ${dir}: ${cases.length} fields covered by their control`, bad.length === 0, bad.map((c) => `${c.name} ${c.out}/${c.points}`).join(', '));

      // and a real press: in the corners, and on a select's arrow.
      const lost = [];
      for (const cell of await tab.locator('[data-case^="select"]').all()) {
        const control = cell.locator('select');
        // a press lands only on what is in view.
        await cell.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        const box = await cell.locator('.nc-select').boundingBox();
        const arrow = await cell.locator('.nc-select__chevron').boundingBox();
        const presses = [
          [box.x + 2, box.y + 2],
          [box.x + box.width - 3, box.y + box.height - 3],
          [arrow.x + arrow.width / 2, arrow.y + arrow.height / 2],
        ];
        for (const [x, y] of presses) {
          await control.evaluate((el) => el.blur());
          await tab.mouse.click(x, y);
          if (!(await control.evaluate((el) => el === document.activeElement || document.querySelector('.nc-select-list') !== null)))
            lost.push(await cell.getAttribute('data-case'));
          // whatever opened is shut again before the next press.
          await tab.keyboard.press('Escape');
        }
      }
      check(`${screen}, ${dir}: a press in a select's corners and on its arrow lands`, lost.length === 0, lost.join(', '));
      await tab.close();
    }
  }
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
