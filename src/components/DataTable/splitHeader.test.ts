import { describe, expect, it } from 'vitest';
import { splitHeader } from './splitHeader';

describe('splitHeader', () => {
  it.each([
    ['on the way', ['on the', 'way']],
    ['next air date', ['next air', 'date']],
    ['items missing', ['items', 'missing']],
    ['last check result', ['last check', 'result']],
    ['a b', ['a', 'b']],
    ['one two three four', ['one two', 'three four']],
    ['a bb ccc dddd', ['a bb ccc', 'dddd']],
    ['aaaa bb cc ddddd', ['aaaa bb', 'cc ddddd']],
    ['size in gb', ['size', 'in gb']],
    ['averyveryverylongword to be', ['averyveryverylongword', 'to be']],
    ['a b cccccccccc', ['a b', 'cccccccccc']],
  ])('splits %j into %j', (header, parts) => {
    expect(splitHeader(header)).toEqual(parts);
  });

  it('puts more in the first part on a tie', () => {
    // "aa bb cc": 2+... splits are "aa"/"bb cc" (5) and "aa bb"/"cc" (5): the second wins
    expect(splitHeader('aa bb cc')).toEqual(['aa bb', 'cc']);
  });

  it('keeps the very same text: the parts joined by one space are the header', () => {
    for (const h of ['on the way', 'next air date', 'a b', 'one two three four five six']) {
      const parts = splitHeader(h);
      expect(parts && parts.join(' ')).toBe(h);
    }
  });

  it('never makes the longer part longer than any other split would', () => {
    const h = 'the quick brown fox jumps over';
    const words = h.split(' ');
    const [a, b] = splitHeader(h)!;
    const got = Math.max(a.length, b.length);
    for (let i = 1; i < words.length; i++) {
      expect(got).toBeLessThanOrEqual(Math.max(words.slice(0, i).join(' ').length, words.slice(i).join(' ').length));
    }
  });

  it.each(['', 'items', ' items missing', 'items missing ', 'items  missing', 'items\tmissing', 'items missing', ' '])(
    'leaves %j as it is',
    (header) => {
      expect(splitHeader(header)).toBeNull();
    },
  );
});
