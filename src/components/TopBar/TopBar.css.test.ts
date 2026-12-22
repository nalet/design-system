import { describe, expect, it } from 'vitest';
import css from './TopBar.css?raw';

// jsdom lays nothing out, so how the bar's end stands at a large text on a
// narrow screen is held as text. a real browser measured it at 320px (see the
// pull request).

/** the declarations of the rule with exactly this selector, outside any media query. */
function rule(selector: string): Record<string, string> {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const found = [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(
    (m) => m[1].replace(/\s+/g, ' ').trim() === selector,
  );
  return Object.fromEntries(
    (found?.[2] ?? '')
      .split(';')
      .map((d) => d.trim())
      .filter(Boolean)
      .map((d) => [d.slice(0, d.indexOf(':')), d.slice(d.indexOf(':') + 1).trim()]),
  );
}

describe('TopBar, its end at a large text on a narrow screen', () => {
  it('wraps rather than being wider than the bar, and keeps to the end', () => {
    // flex: none with max-width keeps every part its size: only an end wider
    // than the bar wraps.
    expect(rule('.nc-topbar__end')).toMatchObject({
      flex: 'none',
      'flex-wrap': 'wrap',
      'max-width': '100%',
      'justify-content': 'flex-end',
    });
  });
});
