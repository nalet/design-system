import { describe, expect, it } from 'vitest';
import css from './FilterBar.css?raw';

// jsdom lays nothing out, so how the folded filters stand in a narrow bar is
// held as text. a real browser measured it at 320px (see the pull request).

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

describe('FilterBar, the folded filters at a large text on a narrow screen', () => {
  it('stands them in one column, never wider than the bar', () => {
    // a column that wraps is as wide as its widest line.
    expect(rule('.nc-filterbar--narrow .nc-filterbar__facets')).toMatchObject({
      'flex-direction': 'column',
      'flex-wrap': 'nowrap',
      'min-width': '0',
    });
  });

  it('puts a select under its name where the two don’t fit beside each other', () => {
    expect(rule('.nc-filterbar--narrow .nc-filterbar__facet')).toMatchObject({ 'flex-wrap': 'wrap' });
    expect(rule('.nc-filterbar--narrow .nc-filterbar__facet .nc-select')).toMatchObject({
      flex: '1 1 8rem',
      'min-width': 'min(8rem, 100%)',
    });
    expect(rule('.nc-filterbar--narrow .nc-filterbar__facet-label')).toMatchObject({
      'white-space': 'normal',
      'overflow-wrap': 'anywhere',
    });
  });
});

describe('FilterBar, the search beside the filters button', () => {
  it('is as wide as its placeholder needs, and never wider than the bar', () => {
    // the basis is the content's width: the placeholder's copy, since the field
    // asks for none. with a fixed basis a longer placeholder is cut.
    expect(rule('.nc-filterbar--narrow .nc-filterbar__search')).toMatchObject({
      'flex-basis': 'auto',
      'flex-direction': 'column',
      'min-width': 'min(8rem, 100%)',
    });
    expect(rule('.nc-filterbar--narrow .nc-filterbar__search::after')).toMatchObject({
      content: 'attr(data-placeholder)',
      visibility: 'hidden',
      height: '0',
    });
    expect(rule('.nc-filterbar--narrow .nc-filterbar__search .nc-input__control')).toEqual({ width: '0' });
  });
});

describe('FilterBar, how many filters are set', () => {
  it('stands after a dot, on the number a screen reader passes over', () => {
    expect(rule(".nc-filterbar__set > [aria-hidden='true']::before")).toEqual({ content: "'\\00b7\\00a0'" });
  });
});
