import { describe, expect, it } from 'vitest';
import { cssRules } from './css';

// A box that measures itself (`container-type: inline-size`) gets no width
// from its content. In a row, or in a centred box, it would be sized by that
// content and have no width at all. So it says how wide it is in such a
// place (`contain-intrinsic-inline-size`).
describe('boxes that measure themselves', () => {
  it('every one says how wide it is where its place gives it no width', () => {
    const offenders = cssRules()
      .filter(({ body }) => /container-type\s*:\s*inline-size\b/.test(body) && !/contain-intrinsic-inline-size\s*:/.test(body))
      .map(({ file, selector }) => `${file}: ${selector}`);
    expect(offenders).toEqual([]);
  });
});
