import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cssRules } from './css';

// What the app layout's stylesheet promises and jsdom can't show: the list
// and the content each scroll, the views open in the action menu's surface,
// and, before the layout has measured itself, the stylesheet draws what the
// measured layout will draw. These checks read the stylesheets themselves.
const FILE = join('src', 'components', 'AppLayout', 'AppLayout.css');
const LIST = join('src', 'components', 'SideNav', 'SideNav.css');
const all = cssRules();
const rules = all.filter((r) => r.file === FILE);
const body = (selector: string, from = rules) =>
  from
    .filter((r) => r.selector === selector)
    .map((r) => r.body)
    .join('\n');
const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();

/** the rules inside each container query of the file, by the query's condition. */
function containerQueries(file: string): Map<string, { selector: string; body: string }[]> {
  const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const out = new Map<string, { selector: string; body: string }[]>();
  for (const [, condition, inside] of css.matchAll(/@container\s+([^{]+)\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)) {
    out.set(
      tidy(condition),
      Array.from(inside.matchAll(/([^{}]*)\{([^{}]*)\}/g), ([, selector, declarations]) => ({ selector: tidy(selector), body: tidy(declarations) })),
    );
  }
  return out;
}
const queries = containerQueries(FILE);
const NARROW = 'nc-applayout (inline-size < 37.5rem)';
const MEDIUM = 'nc-applayout (37.5rem <= inline-size < 52.5rem)';
const UNMEASURED = '.nc-applayout--unmeasured > .nc-sidenav';

describe('AppLayout.css', () => {
  it('fills the height it is given, and lets the list and the content each scroll in it', () => {
    const frame = body('.nc-applayout');
    expect(frame).toMatch(/display:\s*grid/);
    expect(frame).toMatch(/grid-template-columns:\s*auto minmax\(0, 1fr\)/);
    expect(frame).toMatch(/grid-template-rows:\s*auto minmax\(0, 1fr\)/);
    expect(frame).toMatch(/block-size:\s*100%/);
    expect(frame).toMatch(/min-block-size:\s*0/);
    const content = body('.nc-applayout__content');
    expect(content).toMatch(/overflow-y:\s*auto/);
    expect(content).toMatch(/min-block-size:\s*0/);
    expect(content).toMatch(/min-inline-size:\s*0/);
    // the list scrolls in its own box.
    expect(body('.nc-sidenav__panel', all.filter((r) => r.file === LIST))).toMatch(/overflow-y:\s*auto/);
  });

  it('places its parts in a grid: the button across the top, the list in the first column, the content in the second', () => {
    const bar = body('.nc-applayout__bar');
    expect(bar).toMatch(/grid-column:\s*1 \/ -1/);
    expect(bar).toMatch(/grid-row:\s*1;/);
    const list = body('.nc-applayout__nav');
    expect(list).toMatch(/grid-column:\s*1;/);
    expect(list).toMatch(/grid-row:\s*2;/);
    const content = body('.nc-applayout__content');
    expect(content).toMatch(/grid-column:\s*2;/);
    expect(content).toMatch(/grid-row:\s*2;/);
  });

  it('lets the menu be the list’s frame: the list inside is as wide and as high as its views, without a scroll, a surface or a rule of its own', () => {
    const list = body('.nc-applayout__menu .nc-sidenav');
    expect(list).toMatch(/inline-size:\s*auto/);
    expect(list).toMatch(/block-size:\s*auto/);
    expect(body('.nc-applayout__menu .nc-sidenav::after')).toMatch(/content:\s*none/);
    const panel = body('.nc-applayout__menu .nc-sidenav__panel');
    // one scroll, the menu's: a list that kept its own height and scroll would scroll inside a menu that scrolls.
    expect(panel).toMatch(/block-size:\s*auto/);
    expect(panel).toMatch(/overflow-y:\s*visible/);
    expect(panel).toMatch(/background:\s*transparent/);
  });

  it('marks the current view in the menu with a bar inside the row’s left edge, beside its tint: the menu has no rule toward the content', () => {
    expect(body('.nc-applayout__menu .nc-sidenav__cell--current::after')).toMatch(/content:\s*none/);
    const bar = body('.nc-applayout__menu .nc-sidenav__view--current::before');
    expect(bar).toMatch(/border-left:\s*2px solid var\(--cloud-blue\)/);
    expect(bar).toMatch(/left:\s*0;/);
    expect(bar).toMatch(/inset-block:\s*0;/);
    expect(bar).toMatch(/position:\s*absolute/);
    // the row, which the bar is placed against, keeps its place for it in the list's own stylesheet.
    expect(body('.nc-sidenav__view', all.filter((r) => r.file === LIST))).toMatch(/position:\s*relative/);
  });

  it('opens the views in the action menu’s surface, frame and shadow', () => {
    const menu = body('.nc-applayout__menu');
    const actionMenu = body('.nc-actionmenu', all);
    for (const property of ['border', 'background', 'box-shadow', 'z-index']) {
      const value = new RegExp(`(?:^|;|\\s)${property}:\\s*([^;]+);`).exec(actionMenu)?.[1];
      expect(value, property).toBeDefined();
      expect(new RegExp(`(?:^|;|\\s)${property}:\\s*([^;]+);`).exec(menu)?.[1], property).toBe(value);
    }
  });

  it('places the views under the button and over the content: they size neither the layout nor the page', () => {
    const menu = body('.nc-applayout__menu');
    // placed against the button's landmark, 4 under its rule, 8 from either side.
    expect(body('.nc-applayout__bar')).toMatch(/position:\s*relative/);
    expect(menu).toMatch(/position:\s*absolute/);
    expect(menu).toMatch(/top:\s*calc\(100% \+ 1px \+ var\(--s-1\)\)/);
    expect(menu).toMatch(/left:\s*var\(--s-2\)/);
    expect(menu).toMatch(/right:\s*var\(--s-2\)/);
    // not an item of the layout's grid, whose row it would make higher.
    expect(menu).not.toMatch(/grid-(row|column|area)/);
    // its height is the script's to bound, by the window: the stylesheet gives it none against the layout.
    expect(menu).not.toMatch(/block-size/);
    // it scrolls inside, and the page behind it stays where it is.
    expect(menu).toMatch(/overflow-y:\s*auto/);
    expect(menu).toMatch(/overscroll-behavior:\s*contain/);
    // what the layout stacks stays under what its host keeps above it.
    expect(body('.nc-applayout')).toMatch(/isolation:\s*isolate/);
  });

  it('gives the button that opens the views a row of 48, and lets its words wrap', () => {
    expect(body('.nc-applayout__toggle')).toMatch(/min-block-size:\s*3rem/);
    expect(body('.nc-applayout__where')).toMatch(/overflow-wrap:\s*anywhere/);
    expect(rules.filter((r) => /white-space:\s*nowrap/.test(r.body) && !r.selector.includes('.nc-sidenav')).map((r) => r.selector)).toEqual([]);
  });

  it('measures at the widths its container queries read: 600 and 840', () => {
    const source = readFileSync(join('src', 'components', 'AppLayout', 'AppLayout.tsx'), 'utf8');
    expect(/const MENU_BELOW = (\d+);/.exec(source)?.[1]).toBe(String(37.5 * 16));
    expect(/const SHRUNK_BELOW = (\d+);/.exec(source)?.[1]).toBe(String(52.5 * 16));
    // the width alone decides, with `<` as the queries have it: no hold, no memory of the frame before.
    expect(source).not.toMatch(/\bHOLD\b/);
    expect(source).toMatch(/width < MENU_BELOW \? 'narrow' : width < SHRUNK_BELOW \? 'medium' : 'wide'/);
    expect(Array.from(queries.keys())).toEqual([NARROW, MEDIUM]);
  });

  it('is a container only until it has measured itself', () => {
    expect(rules.filter((r) => /\bcontainer(-type|-name)?\s*:/.test(r.body)).map((r) => r.selector)).toEqual(['.nc-applayout--unmeasured']);
    expect(body('.nc-applayout--unmeasured')).toMatch(/container:\s*nc-applayout \/ inline-size/);
    // every rule a container query holds is for the layout that hasn't measured itself.
    for (const inside of queries.values()) {
      expect(inside.map((r) => r.selector).filter((s) => !s.split(',').every((one) => one.trim().startsWith('.nc-applayout--unmeasured > ')))).toEqual([]);
    }
  });

  it('draws the phone’s frame before it has measured itself: the button, and no list and no skip link', () => {
    // outside the queries, in a layout as wide as a computer's: the first rule of the two.
    expect(tidy(rules.filter((r) => r.selector === '.nc-applayout--unmeasured > .nc-applayout__bar')[0].body)).toBe('display: none;');
    expect(queries.get(NARROW)).toEqual([
      {
        // the list, and the link that leads past it.
        selector: '.nc-applayout--unmeasured > .nc-applayout__nav, .nc-applayout--unmeasured > .nc-applayout__skip',
        body: 'display: none;',
      },
      { selector: '.nc-applayout--unmeasured > .nc-applayout__bar', body: 'display: flex;' },
    ]);
  });

  it('draws the shrunk list before it has measured itself, exactly as the list draws it', () => {
    const shrunk = all
      .filter((r) => r.file === LIST && r.selector.includes('.nc-sidenav--shrunk'))
      .map((r) => ({
        selector: tidy(r.selector)
          .split(',')
          .map((s) => s.trim().replace(/^\.nc-sidenav--shrunk\b/, UNMEASURED))
          .join(', '),
        body: tidy(r.body),
      }));
    expect(shrunk.length).toBeGreaterThanOrEqual(5);
    expect(queries.get(MEDIUM)).toEqual(shrunk);
  });

  it('writes its sizes in rem: px only for lines of 3px or less, and the menu’s shadow', () => {
    const sizes = rules.flatMap((r) => r.body.replace(/box-shadow:[^;]+;/g, '').match(/\b\d+(\.\d+)?px\b/g) ?? []);
    expect(sizes.filter((px) => parseFloat(px) > 3)).toEqual([]);
  });

  it('keeps every rule under the layout', () => {
    expect(rules.length).toBeGreaterThan(15);
    expect(rules.map((r) => r.selector).filter((s) => !s.includes('.nc-applayout'))).toEqual([]);
  });
});
