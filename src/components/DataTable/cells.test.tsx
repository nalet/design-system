import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { expectNoAxeViolations } from '../../test/axe';
import { Language } from '../../lib/language';
import cellsCss from './cells.css?raw';
import { NumberCell } from './cells';

describe('NumberCell', () => {
  it('writes a number the way the page’s language writes it', () => {
    const en = render(<NumberCell value={2500} />);
    expect(en.container.textContent).toBe('2,500');
    en.unmount();
    const de = render(
      <Language lang="de">
        <NumberCell value={1234567} />
      </Language>,
    );
    expect(de.container.textContent).toBe('1.234.567');
  });

  it('shows zero as 0, not as empty', () => {
    const { container } = render(<NumberCell value={0} />);
    expect(container.textContent).toBe('0');
    expect(container.querySelector('.nc-cell-number--empty')).toBeNull();
    expect(container.querySelector('.nc-sr-only')).toBeNull();
  });

  it.each([null, undefined, Number.NaN])('draws the dash for %s and speaks "no value"', (value) => {
    const { container } = render(<NumberCell value={value as number | null | undefined} />);
    const root = container.querySelector('.nc-cell-number');
    expect(root).toHaveClass('nc-cell-number--empty');
    expect(root?.querySelector('[aria-hidden="true"]')?.textContent).toBe('—');
    expect(root?.querySelector('.nc-sr-only')?.textContent).toBe('no value');
  });

  it('speaks the empty mark in the page’s language', () => {
    const { container } = render(
      <Language lang="de">
        <NumberCell value={null} />
      </Language>,
    );
    expect(container.querySelector('.nc-sr-only')?.textContent).toBe('kein wert');
  });

  it('carries the class that sets tabular figures and the end of the cell', () => {
    const { container } = render(<NumberCell value={7} className="mine" />);
    expect(container.firstElementChild).toHaveClass('nc-cell-number', 'mine');
    const body = /\.nc-cell-number\s*\{([^}]*)\}/.exec(cellsCss)?.[1] ?? '';
    expect(body).toMatch(/font-variant-numeric:\s*tabular-nums/);
    expect(body).toMatch(/text-align:\s*end/);
  });

  it('takes the cell’s family, size and colour: the number rule sets none of them', () => {
    const body = /\.nc-cell-number\s*\{([^}]*)\}/.exec(cellsCss)?.[1] ?? '';
    expect(body).not.toMatch(/font-family|font-size|color/);
    expect(body).toMatch(/display:\s*block/);
    expect(body).toMatch(/white-space:\s*nowrap/);
  });

  it('keeps the dash dim', () => {
    const body = /\.nc-cell-number--empty\s*\{([^}]*)\}/.exec(cellsCss)?.[1] ?? '';
    expect(body).toMatch(/color:\s*var\(--fg-dim\)/);
  });

  it('has no axe violations, with a number and without', async () => {
    const { container } = render(
      <div>
        <NumberCell value={12} />
        <NumberCell value={null} />
      </div>,
    );
    await expectNoAxeViolations(container);
  });
});
