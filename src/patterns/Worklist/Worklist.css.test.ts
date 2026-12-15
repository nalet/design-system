import { describe, expect, it } from 'vitest';
import css from './Worklist.css?raw';

// jsdom cannot measure a width, so the rules that give a facts box the header's
// width are held as text. a real browser measured the widths (see the pull request).
// the stylesheet may arrive with the spaces around ">" taken out: compare without them.
const flat = (text: string) => text.replace(/\s*>\s*/g, '>');
const rule = (selector: string) => {
  const escaped = flat(selector).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|\\}|\\*/)\\s*${escaped}\\s*\\{([^}]*)\\}`).exec(flat(css));
  return match ? match[1] : null;
};

describe('worklist stylesheet: facts in the header', () => {
  it('lets a facts box that is a direct child of the info row take the whole row', () => {
    const body = rule('.nc-worklist__info > .nc-facts');
    expect(body).not.toBeNull();
    expect(body).toMatch(/flex:\s*1 1 100%/);
  });

  it('lets the titles grow only when the info row holds a facts box', () => {
    const body = rule('.nc-worklist__titles:has(> .nc-worklist__info > .nc-facts)');
    expect(body).not.toBeNull();
    expect(body).toMatch(/flex-grow:\s*1/);
  });

  it('puts no rule on every child of the info row', () => {
    expect(css).not.toMatch(/\.nc-worklist__info\s*>\s*\*/);
  });

  it('leaves the titles box and the header actions as they were', () => {
    expect(rule('.nc-worklist__titles')).toBe('\n  min-width: 0;\n');
    expect(rule('.nc-worklist__header-actions')).toBe('\n  display: flex;\n  gap: var(--s-2);\n');
  });
});
