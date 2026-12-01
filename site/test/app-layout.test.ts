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

  it('opens the views in the action menu’s surface, frame and shadow', () => {
    const menu = body('.nc-applayout__menu');
    const actionMenu = body('.nc-actionmenu', all);
    for (const property of ['border', 'background', 'box-shadow', 'z-index']) {
      const value = new RegExp(`(?:^|;|\\s)${property}:\\s*([^;]+);`).exec(actionMenu)?.[1];
      expect(value, property).toBeDefined();
      expect(new RegExp(`(?:^|;|\\s)${property}:\\s*([^;]+);`).exec(menu)?.[1], property).toBe(value);
    }
    // over the content, and never higher than the room under the button.
    expect(menu).toMatch(/grid-row:\s*2/);
    expect(menu).toMatch(/max-block-size:\s*calc\(100% - var\(--s-4\)\)/);
    expect(menu).toMatch(/overflow-y:\s*auto/);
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

  it('draws the phone’s frame before it has measured itself: the button, and no list', () => {
    // outside the queries, in a layout as wide as a computer's: the first rule of the two.
    expect(tidy(rules.filter((r) => r.selector === '.nc-applayout--unmeasured > .nc-applayout__bar')[0].body)).toBe('display: none;');
    expect(queries.get(NARROW)).toEqual([
      { selector: '.nc-applayout--unmeasured > .nc-applayout__nav', body: 'display: none;' },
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
    expect(shrunk.length).toBeGreaterThanOrEqual(4);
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
