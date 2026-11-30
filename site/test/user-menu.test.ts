import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cssRules } from './css';

// The user menu's panel is as wide as its content, between a smallest and a
// largest width. Both give way to the window: a width in rem grows with the
// reader's text size, and a smallest width wins over a largest one.
const FILE = join('src', 'components', 'UserMenu', 'UserMenu.css');
const panel = cssRules()
  .filter((r) => r.file === FILE && r.selector === '.nc-usermenu__panel')
  .map((r) => r.body)
  .join('\n');

describe('UserMenu.css', () => {
  it('never asks for a panel wider than the window', () => {
    const smallest = /min-width:\s*([^;]+);/.exec(panel)?.[1] ?? '';
    const largest = /max-width:\s*([^;]+);/.exec(panel)?.[1] ?? '';
    expect(smallest).toMatch(/^min\(.*100vw/);
    expect(largest).toMatch(/^min\(.*100vw/);
  });
});
