import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cssRules } from './css';

// What the spaces bar's stylesheet promises and jsdom can't show: the touch
// size, the narrow bar's shares and its wrapping, the current line. These
// checks read the stylesheet itself.
const FILE = join('src', 'components', 'SpacesBar', 'SpacesBar.css');
const rules = cssRules().filter((r) => r.file === FILE);
const body = (selector: string) => rules.filter((r) => r.selector === selector).map((r) => r.body).join('\n');

describe('SpacesBar.css', () => {
  it('gives every space at least 48 by 48 on a screen made for touch', () => {
    const touch = body("[data-nc-screen='touch'] .nc-spacesbar__space");
    expect(touch).toMatch(/min-inline-size:\s*3rem/);
    expect(touch).toMatch(/min-block-size:\s*3rem/);
  });

  it('shares a narrow bar equally, and lets a name that does not fit take its room', () => {
    const cell = body('.nc-spacesbar--narrow .nc-spacesbar__cell');
    expect(cell).toMatch(/flex:\s*1 1 0/);
    expect(cell).toMatch(/min-inline-size:\s*min-content/);
  });

  it('wraps: no rule keeps the spaces on one row', () => {
    expect(body('.nc-spacesbar__list')).toMatch(/flex-wrap:\s*wrap/);
    expect(rules.filter((r) => /flex-wrap:\s*nowrap/.test(r.body)).map((r) => r.selector)).toEqual([]);
  });

  it('marks the current space with the blue line and the brighter name', () => {
    const current = body('.nc-spacesbar__space--current');
    expect(current).toMatch(/border-bottom-color:\s*var\(--cloud-blue\)/);
    expect(current).toMatch(/color:\s*var\(--fg\)/);
  });

  it('writes its sizes in rem: px only for lines of 3px or less', () => {
    const sizes = rules.flatMap((r) => r.body.match(/\b\d+(\.\d+)?px\b/g) ?? []);
    expect(sizes.filter((px) => parseFloat(px) > 3)).toEqual([]);
  });

  it('keeps every rule under the bar', () => {
    expect(rules.length).toBeGreaterThan(8);
    expect(rules.map((r) => r.selector).filter((s) => !s.includes('.nc-spacesbar'))).toEqual([]);
  });
});
