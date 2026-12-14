import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cssRules } from './css';

// What the rail's stylesheet promises and jsdom can't show: the current view
// is its blue icon and a bar on the rail's edge toward the page, on every
// screen; the lighter square belongs to the pointer alone. These checks read
// the stylesheet itself.
const FILE = join('src', 'components', 'Rail', 'Rail.css');
const rules = cssRules().filter((r) => r.file === FILE);
/** the declarations of every rule that names the selector, alone or in a list. */
const body = (selector: string) =>
  rules
    .filter((r) => r.selector.split(',').some((s) => s.trim() === selector))
    .map((r) => r.body)
    .join('\n');
/** the rules inside the stylesheet's forced-colours block, by selector. */
function forcedColours(file: string): Map<string, string> {
  const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const out = new Map<string, string>();
  for (const [, inside] of css.matchAll(/@media\s*\(forced-colors:\s*active\)\s*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)) {
    for (const [, selector, body] of inside.matchAll(/([^{}]*)\{([^{}]*)\}/g)) out.set(selector.trim(), body.replace(/\s+/g, ' ').trim());
  }
  return out;
}
const TOUCH = "[data-nc-screen='touch']";
const TV = "[data-nc-screen='tv']";

describe('Rail.css', () => {
  it('marks the current view with a bar 2 wide on the rail’s rule, the edge toward the page, as high as its item', () => {
    const bar = body('.nc-rail__cell--current::after');
    expect(bar).toMatch(/content:\s*''/);
    expect(bar).toMatch(/position:\s*absolute/);
    expect(bar).toMatch(/inset-block:\s*0;/);
    expect(bar).toMatch(/right:\s*0;/);
    expect(bar).toMatch(/border-right:\s*2px solid var\(--cloud-blue\)/);
    expect(bar).toMatch(/pointer-events:\s*none/);
    // drawn as a border, never as a surface: forced colours keep a border.
    expect(bar).not.toMatch(/background/);
    // the cell spans the rail, so its right edge is the rail's, and it holds its item in the middle.
    expect(body('.nc-rail__group')).toMatch(/align-items:\s*stretch/);
    const cell = body('.nc-rail__cell');
    expect(cell).toMatch(/position:\s*relative/);
    expect(cell).toMatch(/justify-content:\s*center/);
    // the rule lies over the rail's last pixel, and the bar over the rule, in a layer of the rail's own.
    expect(body('.nc-rail::after')).toMatch(/right:\s*0;/);
    expect(body('.nc-rail::after')).toMatch(/border-right:\s*1px solid var\(--border\)/);
    expect(bar).toMatch(/z-index:\s*1;/);
    expect(body('.nc-rail')).toMatch(/isolation:\s*isolate/);
  });

  it('carries the bar on the cell, never on the item, which the pointer lightens and the focus rings and grows', () => {
    expect(rules.filter((r) => /__item[^,\s]*::(before|after)/.test(r.selector)).map((r) => r.selector)).toEqual([]);
    expect(rules.filter((r) => /border-left/.test(r.body)).map((r) => r.selector)).toEqual([]);
    // nothing moves or grows a cell.
    expect(rules.filter((r) => r.selector.includes('__cell') && /transform|transition/.test(r.body)).map((r) => r.selector)).toEqual([]);
    // the rail's own focus ring is a solid line around the item, 1 outside it: it never takes the bar in.
    const focus = body('.nc-rail .nc-rail__item:focus-visible');
    expect(focus).toMatch(/outline:\s*2px solid var\(--focus-ring\)/);
    expect(focus).toMatch(/outline-offset:\s*1px/);
  });

  it('gives the current view no square at rest, and the square of any item under the pointer, where it stays blue', () => {
    const current = body('.nc-rail__item--current');
    expect(current).toMatch(/color:\s*var\(--cloud-blue\)/);
    expect(current).not.toMatch(/background/);
    expect(body('.nc-rail__item--current:hover')).toMatch(/color:\s*var\(--cloud-blue\)/);
    expect(body('.nc-rail__item--current:hover')).not.toMatch(/background/);
    // the square is the pointer's alone.
    expect(body('.nc-rail__item:hover')).toMatch(/background:\s*var\(--surface-2\)/);
    const squares = rules.filter((r) => /background:\s*var\(--surface-2\)/.test(r.body)).map((r) => r.selector);
    expect(squares).toEqual(['.nc-rail__item:hover', `${TV} .nc-rail--open .nc-rail__panel`]);
  });

  it('marks the current tab on a screen made for touch with the same bar, and no square', () => {
    const current = body(`${TOUCH} .nc-rail__item--current`);
    expect(current).toMatch(/background:\s*transparent/);
    expect(current).toMatch(/color:\s*var\(--cloud-blue\)/);
    expect(body(`${TOUCH} .nc-rail__item:hover`)).toMatch(/background:\s*transparent/);
    // the tab spans the rail, and the bar is the wide screen's: nothing for touch moves it.
    expect(body(`${TOUCH} .nc-rail__item`)).toMatch(/flex:\s*1 1 auto/);
    expect(rules.filter((r) => r.selector.includes(TOUCH) && r.selector.includes('__cell')).map((r) => r.selector)).toEqual([]);
  });

  it('marks the current view on a tv with a bar 4 wide over the panel’s rule, closed and open', () => {
    const bar = body(`${TV} .nc-rail__cell--current::after`);
    expect(bar).toMatch(/border-right-width:\s*4px/);
    // from the cell's edge to the panel's: the room the panel keeps there, the rule's pixel included.
    expect(bar).toMatch(/right:\s*calc\(-1 \* var\(--nc-rail-end\)\)/);
    const closed = body(`${TV} .nc-rail__panel`);
    const open = body(`${TV} .nc-rail--open .nc-rail__panel`);
    expect(closed).toMatch(/--nc-rail-end:\s*calc\(var\(--s-4\) \+ 1px\)/);
    expect(closed).toMatch(/padding:\s*1\.75rem var\(--nc-rail-end\) 1\.75rem var\(--s-7\)/);
    expect(open).toMatch(/--nc-rail-end:\s*calc\(var\(--s-5\) \+ 1px\)/);
    expect(open).toMatch(/padding-right:\s*var\(--nc-rail-end\)/);
    // the panel scrolls, and cuts off what lies on a border: its rule is its last pixel, inside it.
    expect(body('.nc-rail__panel')).toMatch(/overflow-y:\s*auto/);
    expect(closed).toMatch(/box-shadow:\s*inset -1px 0 0 var\(--border\)/);
    expect(open).toMatch(/box-shadow:\s*inset -1px 0 0 var\(--border-2\)/);
    // outside forced colours, the first of the panel's two rules: no border.
    expect(rules.filter((r) => r.selector === `${TV} .nc-rail__panel`)[0].body).not.toMatch(/border-right/);
    // the open rail lies over the page: no layer of the rail's own holds it back.
    expect(body(`${TV} .nc-rail`)).toMatch(/isolation:\s*auto/);
    expect(open).toMatch(/z-index:\s*10/);
    // a row starts at the safe area's edge.
    expect(body(`${TV} .nc-rail__cell`)).toMatch(/justify-content:\s*flex-start/);
  });

  it('draws the focused current view on a tv as any focused row, still blue, and leaves its bar where it is', () => {
    const focus = body(`${TV} .nc-rail .nc-rail__item:focus`);
    expect(focus).toMatch(/background:\s*var\(--surface-focus\)/);
    expect(focus).toMatch(/transform:\s*scale\(1\.02\)/);
    expect(body(`${TV} .nc-rail .nc-rail__item--current:focus`)).toMatch(/color:\s*var\(--cloud-blue\)/);
    // no rule for the focus touches the bar.
    expect(rules.filter((r) => /:focus/.test(r.selector) && /::(before|after)/.test(r.selector)).map((r) => r.selector)).toEqual([]);
    const current = body(`${TV} .nc-rail__item--current`);
    expect(current).toMatch(/background:\s*transparent/);
  });

  it('keeps the bar a mark of its own in forced colours, where it and the rule get one colour: wider, in the selection’s colour', () => {
    const forced = forcedColours(FILE);
    // every screen: 4 wide, in Highlight, which forced colours keep.
    expect(forced.get('.nc-rail__cell--current::after')).toBe('border-right-width: 4px; border-right-color: Highlight;');
    // a tv: 6 wide, beside the panel's border.
    expect(forced.get(`${TV} .nc-rail__cell--current::after`)).toBe('border-right-width: 6px;');
    // wider than the rule and than the bar outside forced colours, on every screen.
    expect(body('.nc-rail::after')).toMatch(/border-right:\s*1px/);
  });

  it('keeps the panel’s rule in forced colours, which draw no shadow', () => {
    const css = rules.map((r) => `${r.selector}{${r.body}}`).join('\n');
    // the rule is a border there: forced colours drop a shadow.
    expect(css).toMatch(/\[data-nc-screen='tv'\] \.nc-rail__panel\s*\{[^}]*--nc-rail-end:\s*var\(--s-4\);[^}]*border-right:\s*1px solid;/);
  });

  it('needs no :has(), which the tvs of 2018 do not know', () => {
    expect(rules.filter((r) => r.selector.includes(':has(')).map((r) => r.selector)).toEqual([]);
  });

  it('writes its sizes in rem: px only for lines of 4px or less, and the tv’s bar in forced colours', () => {
    const forcedBar = `${TV} .nc-rail__cell--current::after`;
    const sizes = rules.flatMap((r) => (r.selector === forcedBar && /6px/.test(r.body) ? [] : (r.body.match(/\b\d+(\.\d+)?px\b/g) ?? [])));
    expect(sizes.filter((px) => parseFloat(px) > 4)).toEqual([]);
  });
});
