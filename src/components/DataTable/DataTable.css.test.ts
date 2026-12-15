import { describe, expect, it } from 'vitest';
import css from './DataTable.css?raw';

// jsdom cannot measure a width, so the rules that let a long text wrap are held as
// text. a real browser measured the widths (see the pull request).
const rule = (selector: string) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|\\}|\\*/)\\s*${escaped}\\s*\\{([^}]*)\\}`).exec(css);
  return match ? match[1] : null;
};

describe('data table stylesheet: long texts', () => {
  it('lets a group row’s label wrap, whole, with no ellipsis', () => {
    const body = rule('.nc-dt__grouplabel');
    expect(body).not.toBeNull();
    expect(body).toMatch(/white-space:\s*normal/);
    expect(body).toMatch(/overflow-wrap:\s*anywhere/);
    expect(body).not.toMatch(/text-overflow/);
    expect(body).not.toMatch(/overflow:\s*hidden/);
    expect(body).not.toMatch(/nowrap/);
  });

  it('keeps the group’s count and action at their size, on the first line', () => {
    expect(rule('.nc-dt__groupbar')).toMatch(/align-items:\s*start/);
    expect(rule('.nc-dt__groupcount')).toMatch(/flex:\s*none/);
    const action = rule('.nc-dt__groupaction');
    expect(action).toMatch(/flex:\s*none/);
    expect(action).toMatch(/align-self:\s*start/);
  });

  it('lets the text in a row’s details wrap whatever the page around sets', () => {
    const body = rule('.nc-dt__details');
    expect(body).not.toBeNull();
    expect(body).toMatch(/white-space:\s*normal/);
    expect(body).toMatch(/overflow-wrap:\s*anywhere/);
  });

  it('lets a long word break in the row’s first cell in the narrow layout only', () => {
    const body = rule('.nc-dt--narrow .nc-dt__primary');
    expect(body).not.toBeNull();
    expect(body).toMatch(/overflow-wrap:\s*anywhere/);
    // the wide layout is left alone: no rule on the first cell outside the narrow class.
    expect(rule('.nc-dt__primary')).not.toMatch(/overflow-wrap/);
  });
});
