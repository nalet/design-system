import { describe, expect, it } from 'vitest';
import css from './DataTable.css?raw';

// jsdom cannot compute a cascade, so the rule for a plain link in a cell is held as
// text. a real browser measured the colours (see the pull request).
const LINK = ".nc-dt__cell a[href]:not([class^='nc-']):not([class*=' nc-'])";
const rule = (selector: string) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|\\}|\\*/)\\s*${escaped}\\s*\\{([^}]*)\\}`).exec(css);
  return match ? match[1] : null;
};

describe('data table stylesheet: a plain link in a cell', () => {
  it('takes the link blue and an underline', () => {
    const body = rule(`:where(${LINK})`);
    expect(body).not.toBeNull();
    expect(body).toMatch(/color:\s*var\(--cloud-blue\)/);
    expect(body).toMatch(/text-decoration:\s*underline/);
  });

  it('takes the focus ring on keyboard focus', () => {
    const body = rule(`:where(${LINK}:focus-visible)`);
    expect(body).not.toBeNull();
    expect(body).toMatch(/outline:\s*2px solid var\(--focus-ring\)/);
  });

  it('keeps its specificity at zero, so a page’s own rule wins', () => {
    const selectors = [...css.matchAll(/^([^{}\n]*a\[href\][^{}\n]*)\{/gm)].map((m) => m[1].trim());
    expect(selectors).toHaveLength(3);
    for (const s of selectors) expect(s).toMatch(/^:where\(.*\)$/);
  });

  it('matches by the selector the stylesheet holds: only a class that starts with nc- is left out', () => {
    const inner = /^:where\((\.nc-dt__cell a\[href\].*)\) \{$/m.exec(css)?.[1];
    expect(inner).toBe(LINK);
    const cell = document.createElement('div');
    cell.className = 'nc-dt__cell';
    document.body.append(cell);
    const anchor = (attrs: Record<string, string>) => {
      const a = document.createElement('a');
      for (const [k, v] of Object.entries(attrs)) a.setAttribute(k, v);
      cell.append(a);
      return a;
    };
    expect(anchor({ href: '#' }).matches(inner!)).toBe(true);
    expect(anchor({ href: '#', class: 'sync-link' }).matches(inner!)).toBe(true);
    expect(anchor({ href: '#', class: 'page-link' }).matches(inner!)).toBe(true);
    expect(anchor({ href: '#', class: 'nc-tile' }).matches(inner!)).toBe(false);
    expect(anchor({ href: '#', class: 'page nc-tile' }).matches(inner!)).toBe(false);
    expect(anchor({ class: 'page' }).matches(inner!)).toBe(false);
    cell.remove();
  });

  it('leaves an anchor with a class of the system alone', () => {
    for (const s of [LINK, `${LINK}:hover`, `${LINK}:focus-visible`]) {
      expect(css).toContain(`:where(${s})`);
    }
    expect(css).not.toMatch(/\.nc-dt__cell a[^:\n]*\{/);
  });
});
