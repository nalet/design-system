import { describe, expect, it } from 'vitest';
import link from './link.css?raw';
import dataTable from '../components/DataTable/DataTable.css?raw';
import table from '../components/Table/Table.css?raw';

// jsdom cannot compute a cascade, so the link look is held as text. a real browser
// measured the colours (see the pull request).
const PLAIN = ":not([class^='nc-']):not([class*=' nc-'])";
const CELLS = ['.nc-dt__cell', '.nc-table__td'];

interface Rule {
  selectors: string[];
  body: string;
}

/** splits a selector list at the commas that are not inside brackets. */
const split = (list: string): string[] => {
  const out: string[] = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (c === ',' && depth === 0) {
      out.push(list.slice(from, i));
      from = i + 1;
    }
  }
  out.push(list.slice(from));
  return out.map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
};

const rules = (css: string): Rule[] =>
  [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({
    selectors: split(m[1]),
    body: m[2].replace(/\s+/g, ' ').trim(),
  }));

const parsed = rules(link);
const anchored = (css: string) => rules(css).filter((r) => r.selectors.some((s) => s.includes('a[href]')));

/** the :where() selector of a rule, unwrapped into the selectors inside it. */
const inside = (rule: Rule): string[] => {
  const where = rule.selectors.find((s) => s.startsWith(':where('));
  expect(where).toBeDefined();
  expect(where!.endsWith(')')).toBe(true);
  return split(where!.slice(':where('.length, -1));
};

const STATES = [
  { state: '', body: ['color: var(--cloud-blue)', 'text-decoration: underline', 'text-underline-offset: 0.2em'] },
  { state: ':hover', body: ['color: var(--fg)'] },
  { state: ':focus-visible', body: ['outline: 2px solid var(--focus-ring)', 'outline-offset: 1px'] },
];

describe('link stylesheet: one look in three places', () => {
  it('has three rules, one per state, each a list of the class and the two cells', () => {
    expect(parsed).toHaveLength(3);
    STATES.forEach(({ state, body }, i) => {
      const rule = parsed[i];
      expect(rule.selectors).toHaveLength(2);
      expect(rule.selectors[0]).toBe(`.nc-link${state}`);
      expect(inside(rule)).toEqual(CELLS.map((cell) => `${cell} a[href]${PLAIN}${state}`));
      expect(rule.body.split(';').map((d) => d.trim()).filter(Boolean)).toEqual(body);
    });
  });

  it('gives the class ordinary specificity and the cells specificity zero', () => {
    for (const rule of parsed) {
      const outside = rule.selectors.filter((s) => !s.startsWith(':where('));
      expect(outside).toHaveLength(1);
      expect(outside[0]).toMatch(/^\.nc-link(:hover|:focus-visible)?$/);
      // every anchor selector is inside the :where()
      for (const s of rule.selectors.filter((x) => !x.startsWith(':where('))) expect(s).not.toContain('a[href]');
    }
  });

  it('sets no colour for a visited link', () => {
    expect(link).not.toContain(':visited');
  });

  it('is the only place that styles a link in a cell: the two tables repeat nothing', () => {
    expect(anchored(dataTable)).toHaveLength(0);
    expect(anchored(table)).toHaveLength(0);
  });

  it('leaves out only a class that starts with nc-', () => {
    for (const cell of CELLS) {
      const selector = `${cell} a[href]${PLAIN}`;
      const host = document.createElement('div');
      host.className = cell.slice(1);
      document.body.append(host);
      const anchor = (attrs: Record<string, string>) => {
        const a = document.createElement('a');
        for (const [k, v] of Object.entries(attrs)) a.setAttribute(k, v);
        host.append(a);
        return a;
      };
      expect(anchor({ href: '#' }).matches(selector)).toBe(true);
      expect(anchor({ href: '#', class: 'sync-link' }).matches(selector)).toBe(true);
      expect(anchor({ href: '#', class: 'func-name' }).matches(selector)).toBe(true);
      expect(anchor({ href: '#', class: 'nc-tile' }).matches(selector)).toBe(false);
      expect(anchor({ href: '#', class: 'page nc-tile' }).matches(selector)).toBe(false);
      expect(anchor({ href: '#', class: 'nc-link' }).matches(selector)).toBe(false);
      expect(anchor({ class: 'page' }).matches(selector)).toBe(false);
      host.remove();
    }
  });
});
