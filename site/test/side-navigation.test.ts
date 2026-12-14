import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cssRules } from './css';

// What the side navigation's stylesheet promises and jsdom can't show: the
// current view's bar, the two widths, the touch size, and that a shrunk list
// hides its words from the eye only. These checks read the stylesheet itself.
const FILE = join('src', 'components', 'SideNav', 'SideNav.css');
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

describe('SideNav.css', () => {
  it('marks the current view with a blue bar on the list’s rule, the edge toward the content, a tinted row and heavier text', () => {
    // the cell carries the bar: 2 wide, as high as the row, on its right edge, which is the list's.
    const bar = body('.nc-sidenav__cell--current::after');
    expect(bar).toMatch(/border-right:\s*2px solid var\(--cloud-blue\)/);
    expect(bar).toMatch(/right:\s*0;/);
    expect(bar).toMatch(/inset-block:\s*0;/);
    expect(bar).toMatch(/position:\s*absolute/);
    expect(body('.nc-sidenav__cell')).toMatch(/position:\s*relative/);
    // over the rule, which lies over the list's last pixel; a layer inside the list only.
    expect(bar).toMatch(/z-index:\s*1;/);
    expect(body('.nc-sidenav')).toMatch(/isolation:\s*isolate/);
    expect(body('.nc-sidenav::after')).toMatch(/right:\s*0;/);
    // drawn as a border, never as a surface: forced colours keep a border.
    expect(bar).not.toMatch(/background/);
    // nothing draws a bar on the left any more, and the row itself carries none.
    expect(rules.filter((r) => /border-left/.test(r.body)).map((r) => r.selector)).toEqual([]);
    expect(rules.filter((r) => /__view[^,\s]*::(before|after)/.test(r.selector)).map((r) => r.selector)).toEqual([]);
    const current = body('.nc-sidenav__view--current');
    expect(current).toMatch(/font-weight:\s*600/);
    expect(current).toMatch(/background:\s*var\(--nc-sidenav-current\)/);
    expect(current).toMatch(/color:\s*var\(--fg\)/);
    expect(body('.nc-sidenav__view--current:hover')).toMatch(/background:\s*var\(--nc-sidenav-current-hover\)/);
    // at its full width the row keeps its tint, under the pointer too.
    expect(body('.nc-sidenav')).toMatch(/--nc-sidenav-current:\s*var\(--surface-selected\)/);
    expect(body('.nc-sidenav')).toMatch(/--nc-sidenav-current-hover:\s*var\(--surface-selected\)/);
    // the icon is blue, under the pointer too.
    expect(body('.nc-sidenav__view--current .nc-sidenav__icon')).toMatch(/color:\s*var\(--cloud-blue\)/);
    expect(body('.nc-sidenav__view--current:hover .nc-sidenav__icon')).toMatch(/color:\s*var\(--cloud-blue\)/);
    // the other views are lighter, so the weight says something.
    expect(body('.nc-sidenav__view')).toMatch(/font-weight:\s*400/);
  });

  it('marks the current view of a shrunk list as the rail does: no tint at rest, the lighter row of any view under the pointer', () => {
    const shrunk = body('.nc-sidenav--shrunk');
    expect(shrunk).toMatch(/--nc-sidenav-current:\s*transparent/);
    expect(shrunk).toMatch(/--nc-sidenav-current-hover:\s*var\(--surface-2\)/);
    // the lighter row of any view under the pointer.
    expect(body('.nc-sidenav__view:hover')).toMatch(/background:\s*var\(--surface-2\)/);
    // the bar is the full list's: nothing shrunk moves it.
    expect(rules.filter((r) => r.selector.includes('--shrunk') && r.selector.includes('__cell')).map((r) => r.selector)).toEqual([]);
  });

  it('keeps the bar a mark of its own in forced colours, where it and the rule get one colour: 4 wide, in the selection’s colour', () => {
    expect(Array.from(forcedColours(FILE))).toEqual([['.nc-sidenav__cell--current::after', 'border-right-width: 4px; border-right-color: Highlight;']]);
    // the phone's menu keeps its own bar: no bar of the list's there, in forced colours too.
    const layout = cssRules().filter((r) => r.file === join('src', 'components', 'AppLayout', 'AppLayout.css'));
    expect(layout.filter((r) => r.selector === '.nc-applayout__menu .nc-sidenav__cell--current::after').map((r) => r.body.trim())).toEqual(['content: none;']);
  });

  it('keeps the current row as it is at rest when a finger has pressed it', () => {
    expect(body("[data-nc-screen='touch'] .nc-sidenav__view--current:hover")).toMatch(/background:\s*var\(--nc-sidenav-current\)/);
    expect(body("[data-nc-screen='touch'] .nc-sidenav__view:hover")).toMatch(/background:\s*transparent/);
  });

  it('is 240 wide, and 48 when it is shrunk', () => {
    expect(body('.nc-sidenav')).toMatch(/inline-size:\s*calc\(15rem \+ env\(safe-area-inset-left, 0px\)\)/);
    expect(body('.nc-sidenav--shrunk')).toMatch(/inline-size:\s*calc\(3rem \+ env\(safe-area-inset-left, 0px\)\)/);
  });

  it('keeps every icon in its column when the list shrinks: 16 from the edge, in a row of the same height', () => {
    expect(body('.nc-sidenav__view')).toMatch(/padding:\s*var\(--s-2\) var\(--s-4\)/);
    expect(body('.nc-sidenav__icon')).toMatch(/inline-size:\s*1rem/);
    // nothing changes a shrunk view's own box: 16 + 16 + 16 is the shrunk list's 48.
    expect(rules.filter((r) => /--shrunk\s+\.nc-sidenav__(view|icon)\b/.test(r.selector)).map((r) => r.selector)).toEqual([]);
  });

  it('takes a shrunk list’s words from the eye, and leaves them to a screen reader', () => {
    const hidden = rules.filter((r) => r.selector.includes('.nc-sidenav--shrunk .nc-sidenav__name'));
    expect(hidden).toHaveLength(1);
    expect(hidden[0].selector.split(',').map((s) => s.trim())).toEqual([
      '.nc-sidenav--shrunk .nc-sidenav__group-name',
      '.nc-sidenav--shrunk .nc-sidenav__name',
      '.nc-sidenav--shrunk .nc-sidenav__number',
    ]);
    expect(hidden[0].body).toMatch(/clip:\s*rect\(0, 0, 0, 0\)/);
    expect(hidden[0].body).toMatch(/position:\s*absolute/);
    // never by a rule that would take them from a screen reader too.
    expect(rules.filter((r) => /display:\s*none|visibility:\s*hidden/.test(r.body)).map((r) => r.selector)).toEqual([]);
  });

  it('draws a shrunk view’s number as a mark in the number’s own colour', () => {
    const mark = body('.nc-sidenav--shrunk .nc-sidenav__count');
    expect(mark).toMatch(/inline-size:\s*0\.375rem/);
    expect(mark).toMatch(/block-size:\s*0\.375rem/);
    expect(mark).toMatch(/background:\s*currentColor/);
    expect(mark).not.toMatch(/\bcolor:/);
  });

  it('lets a shrunk list that is too low scroll up and down only, behind the thin scrollbar', () => {
    const panel = body('.nc-sidenav--shrunk .nc-sidenav__panel');
    expect(panel).toMatch(/overflow-x:\s*hidden/);
    expect(panel).toMatch(/scrollbar-width:\s*thin/);
    // the mark ends 36 from the list's left edge: 12 are left for a scrollbar in the list's 48.
    const mark = body('.nc-sidenav--shrunk .nc-sidenav__count');
    expect(mark).toMatch(/left:\s*1\.875rem/);
    expect(mark).toMatch(/inline-size:\s*0\.375rem/);
  });

  it('draws its marks as the badge draws its dot: 6 square, in the text’s colour', () => {
    const dot = cssRules()
      .filter((r) => r.selector === '.nc-badge__dot')
      .map((r) => r.body)
      .join('\n');
    const size = /width:\s*([^;]+);/.exec(dot)?.[1];
    expect(size).toBe('0.375rem');
    expect(dot).toMatch(/background:\s*currentColor/);
    for (const selector of ['.nc-sidenav__count--mark', '.nc-sidenav--shrunk .nc-sidenav__count']) {
      expect(body(selector), selector).toMatch(new RegExp(`inline-size:\\s*${size}`));
      expect(body(selector), selector).toMatch(new RegExp(`block-size:\\s*${size}`));
      expect(body(selector), selector).toMatch(/background:\s*currentColor/);
    }
  });

  it('writes a number in the muted grey, and in the warning colour only where it means attention', () => {
    expect(body('.nc-sidenav__count')).toMatch(/color:\s*var\(--fg-muted\)/);
    expect(body('.nc-sidenav__view--attention .nc-sidenav__count')).toMatch(/color:\s*var\(--state-warning\)/);
    const warning = rules.filter((r) => /--state-warning|--signal-amber/.test(r.body)).map((r) => r.selector);
    expect(warning).toEqual(['.nc-sidenav__view--attention .nc-sidenav__count', '.nc-sidenav__tip-count--attention']);
  });

  it('gives a view a row of 36, and of 48 on a screen made for touch', () => {
    expect(body('.nc-sidenav__view')).toMatch(/min-block-size:\s*2\.25rem/);
    expect(body("[data-nc-screen='touch'] .nc-sidenav__view")).toMatch(/min-block-size:\s*3rem/);
  });

  it('draws the keyboard’s focus inside the row, which runs to the list’s edges', () => {
    const focus = body('.nc-sidenav .nc-sidenav__view:focus-visible');
    expect(focus).toMatch(/outline:\s*2px solid var\(--focus-ring\)/);
    expect(focus).toMatch(/outline-offset:\s*-2px/);
  });

  it('scrolls by itself, in a box that fills the height it is given', () => {
    expect(body('.nc-sidenav')).toMatch(/block-size:\s*100%/);
    const panel = body('.nc-sidenav__panel');
    expect(panel).toMatch(/overflow-y:\s*auto/);
    expect(panel).toMatch(/block-size:\s*100%/);
  });

  it('shows a shrunk view’s name in the tooltip’s look', () => {
    const bubble = cssRules()
      .filter((r) => r.selector === '.nc-tooltip__bubble')
      .map((r) => r.body)
      .join('\n');
    const tip = body('.nc-sidenav__tip');
    for (const property of ['background', 'border', 'color', 'font-family', 'font-size', 'line-height', 'padding']) {
      const value = new RegExp(`(?:^|;|\\s)${property}:\\s*([^;]+);`).exec(bubble)?.[1];
      expect(value, property).toBeDefined();
      expect(new RegExp(`(?:^|;|\\s)${property}:\\s*([^;]+);`).exec(tip)?.[1], property).toBe(value);
    }
    // and at the tooltip's own distance from what it names.
    const gap = cssRules()
      .filter((r) => r.selector === '.nc-tooltip__bubble--right')
      .map((r) => r.body)
      .join('\n');
    expect(/left:\s*calc\(100% \+ ([^)]+)\)/.exec(gap)?.[1]).toBe('0.375rem');
    expect(tip).toMatch(/margin-left:\s*0\.375rem/);
  });

  it('wraps a name too long for one line inside the bubble, in a word where a word is too long', () => {
    const tip = body('.nc-sidenav__tip');
    expect(tip).toMatch(/max-inline-size:\s*15rem/);
    expect(tip).not.toMatch(/white-space/);
    expect(tip).toMatch(/position:\s*fixed/);
    const name = body('.nc-sidenav__tip-name');
    expect(name).toMatch(/overflow-wrap:\s*anywhere/);
    expect(name).toMatch(/min-inline-size:\s*0/);
    // the number keeps its place beside a name of several lines.
    expect(body('.nc-sidenav__tip-count')).toMatch(/flex:\s*none/);
  });

  it('has no look of its own for a tv', () => {
    expect(rules.filter((r) => r.selector.includes("data-nc-screen='tv'")).map((r) => r.selector)).toEqual([]);
  });

  it('writes its sizes in rem: px only for lines of 3px or less, and the bar in forced colours', () => {
    const sizes = rules.flatMap((r) => (/Highlight/.test(r.body) ? [] : (r.body.match(/\b\d+(\.\d+)?px\b/g) ?? [])));
    expect(sizes.filter((px) => parseFloat(px) > 3)).toEqual([]);
  });

  it('keeps every rule under the list', () => {
    expect(rules.length).toBeGreaterThan(20);
    expect(rules.map((r) => r.selector).filter((s) => !s.includes('.nc-sidenav'))).toEqual([]);
  });
});
