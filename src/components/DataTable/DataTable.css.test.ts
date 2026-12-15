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

describe('data table stylesheet: a status and a moved value’s label in the narrow layout', () => {
  it('lets a status wrap between its words, with its icon on the first line', () => {
    const body = rule('.nc-dt--narrow .nc-status');
    expect(body).not.toBeNull();
    expect(body).toMatch(/white-space:\s*normal/);
    expect(body).toMatch(/align-items:\s*flex-start/);
  });

  it('lets the status’s frame grow with its lines and keeps the height of one line', () => {
    const body = rule('.nc-dt--narrow .nc-status--chip');
    expect(body).not.toBeNull();
    expect(body).toMatch(/(?:^|[\s;])height:\s*auto/);
    expect(body).toMatch(/min-height:\s*1\.25rem/);
  });

  it('wraps the status’s text between words and never inside a word', () => {
    const body = rule('.nc-dt--narrow .nc-status__text');
    expect(body).not.toBeNull();
    expect(body).toMatch(/white-space:\s*normal/);
    expect(body).not.toMatch(/overflow-wrap:\s*anywhere/);
    expect(body).not.toMatch(/word-break/);
  });

  it('lets the label of a moved value wrap, whatever the page around the table sets', () => {
    expect(rule('.nc-dt--narrow .nc-dt__popin-label')).toMatch(/white-space:\s*normal/);
  });

  it('leaves the wide layout alone: no rule on a status outside the narrow class', () => {
    const selectors = [...css.matchAll(/^([^{}\n]*\.nc-status[^{}\n]*)\{/gm)].map((m) => m[1].trim());
    expect(selectors.length).toBeGreaterThan(0);
    for (const s of selectors) expect(s).toMatch(/^\.nc-dt--narrow /);
  });
});
