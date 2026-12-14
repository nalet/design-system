import { describe, expect, it } from 'vitest';
import { cssRules } from './css';

// A box that measures itself (`container-type: inline-size`) gets no width
// from its content. In a row, or in a centred box, it would be sized by that
// content and have no width at all. So it says how wide it is in such a
// place (`contain-intrinsic-inline-size`).
//
// Both forms count: `container-type: inline-size` and the shorthand
// `container: name / inline-size`.
//
// The exceptions, each with its reason:
const EXCEPTIONS: Record<string, string> = {
  // the app layout is a page's frame: its host gives it a width, and it only
  // measures itself until its first measure.
  'src/components/AppLayout/AppLayout.css: .nc-applayout--unmeasured': 'the frame of a page; its host gives it a width',
};

const measuresItself = (body: string) =>
  /container-type\s*:\s*inline-size\b/.test(body) || /container\s*:[^;]*\/\s*inline-size\b/.test(body);

describe('boxes that measure themselves', () => {
  it('every one says how wide it is where its place gives it no width', () => {
    const offenders = cssRules()
      .filter(({ body }) => measuresItself(body) && !/contain-intrinsic-inline-size\s*:/.test(body))
      .map(({ file, selector }) => `${file}: ${selector}`)
      .filter((name) => !(name in EXCEPTIONS));
    expect(offenders).toEqual([]);
  });

  it('knows both forms, and every exception still exists', () => {
    expect(measuresItself('container-type: inline-size;')).toBe(true);
    expect(measuresItself('container: nc-applayout / inline-size;')).toBe(true);
    expect(measuresItself('container-type: normal;')).toBe(false);
    const names = cssRules()
      .filter(({ body }) => measuresItself(body))
      .map(({ file, selector }) => `${file}: ${selector}`);
    for (const name of Object.keys(EXCEPTIONS)) expect(names).toContain(name);
  });

  it('the width it states never goes past nine tenths of the window', () => {
    const stated = cssRules()
      .map(({ file, selector, body }) => ({
        name: `${file}: ${selector}`,
        value: /contain-intrinsic-inline-size\s*:\s*([^;]+)/.exec(body)?.[1].trim(),
      }))
      .filter((rule) => rule.value != null);
    expect(stated.length).toBeGreaterThan(0);
    const uncapped = stated.filter((rule) => !/^min\([^)]*\b90vw\s*\)$/.test(rule.value!)).map((rule) => rule.name);
    expect(uncapped).toEqual([]);
  });
});
