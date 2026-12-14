import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import * as React from 'react';
import { Facts, type Fact } from './Facts';
import { Status } from '../Status/Status';
import { Language } from '../../lib/language';
import { expectNoAxeViolations } from '../../test/axe';

const VOLUME: Fact[] = [
  { name: 'status', value: <Status state="success">healthy</Status> },
  { name: 'size', value: '2.2 TB' },
  { name: 'used', value: '1.4 TB' },
  { name: 'checked', value: '12 oct 2026' },
];

const pairs = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('.nc-facts__item')).map((item) => [
    item.querySelector('dt')?.textContent,
    item.querySelector('dd')?.textContent,
  ]);

describe('Facts', () => {
  it('is a description list: each fact a name and its value, in the order given', () => {
    const { container } = render(<Facts items={VOLUME} />);
    const list = container.querySelector('dl')!;
    expect(list).toHaveClass('nc-facts__list');
    expect(pairs(container)).toEqual([
      ['status', 'healthy'],
      ['size', '2.2 TB'],
      ['used', '1.4 TB'],
      ['checked', '12 oct 2026'],
    ]);
    // a pair is one name and one value, never two values under a name
    for (const item of container.querySelectorAll('.nc-facts__item')) {
      expect(item.querySelectorAll('dt')).toHaveLength(1);
      expect(item.querySelectorAll('dd')).toHaveLength(1);
    }
    expect(screen.getAllByRole('term')).toHaveLength(4);
    expect(screen.getAllByRole('definition')).toHaveLength(4);
  });

  it('says that a value is missing, and never leaves the place empty', () => {
    const { container } = render(
      <Facts
        items={[
          { name: 'size', value: '' },
          { name: 'used', value: null },
          { name: 'checked', value: undefined },
          { name: 'locked', value: false },
          { name: 'errors', value: 0 },
        ]}
      />,
    );
    const values = Array.from(container.querySelectorAll('dd'));
    for (const empty of values.slice(0, 4)) {
      expect(empty).toHaveClass('nc-facts__value--empty');
      expect(empty.querySelector('[aria-hidden="true"]')).toHaveTextContent('—');
      expect(empty.querySelector('.nc-sr-only')).toHaveTextContent('no value');
    }
    // zero is a value
    expect(values[4]).not.toHaveClass('nc-facts__value--empty');
    expect(values[4]).toHaveTextContent(/^0$/);
  });

  it('writes its own words in the page’s language, and the page’s text for an empty value', () => {
    const { container, rerender } = render(
      <Language lang="de">
        <Facts items={[{ name: 'größe', value: null }]} />
      </Language>,
    );
    expect(container.querySelector('dd .nc-sr-only')).toHaveTextContent('kein wert');
    rerender(<Facts items={[{ name: 'size', value: null }]} emptyText="unknown" />);
    // given an empty text, the screen and the screen reader agree: it is shown and read as it is
    const dd = container.querySelector('dd')!;
    expect(dd).toHaveTextContent(/^unknown$/);
    expect(dd.querySelector('[aria-hidden="true"]')).toBeNull();
    expect(dd.querySelector('.nc-sr-only')).toBeNull();
    expect(dd).toHaveClass('nc-facts__value--empty');
  });

  it('treats an empty or blank emptyText as not given', () => {
    for (const text of ['', '   ']) {
      const { container, unmount } = render(<Facts items={[{ name: 'size', value: null }]} emptyText={text} />);
      const dd = container.querySelector('dd')!;
      expect(dd.querySelector('[aria-hidden="true"]')).toHaveTextContent('—');
      expect(dd.querySelector('.nc-sr-only')).toHaveTextContent('no value');
      unmount();
    }
  });

  it('stands names beside their values or above them, one fact or several side by side', () => {
    const { container, rerender } = render(<Facts items={VOLUME} />);
    const box = () => container.firstElementChild!;
    expect(box()).toHaveClass('nc-facts', 'nc-facts--beside');
    expect(box().className).not.toMatch(/nc-facts--cols-/);
    rerender(<Facts items={VOLUME} layout="above" columns={2} />);
    expect(box()).toHaveClass('nc-facts--above', 'nc-facts--cols-2');
    rerender(<Facts items={VOLUME} columns={3} className="mine" data-kind="volume" />);
    expect(box()).toHaveClass('nc-facts--beside', 'nc-facts--cols-3', 'mine');
    expect(box()).toHaveAttribute('data-kind', 'volume');
  });

  it('is a group once it has a name of its own, and plain without one', () => {
    const { container, rerender } = render(<Facts items={VOLUME} aria-label="volume 2" />);
    expect(screen.getByRole('group', { name: 'volume 2' })).toBe(container.firstElementChild);
    rerender(
      <>
        <h3 id="v">volume 2</h3>
        <Facts items={VOLUME} aria-labelledby="v" />
      </>,
    );
    expect(screen.getByRole('group', { name: 'volume 2' })).toHaveClass('nc-facts');
    rerender(<Facts items={VOLUME} />);
    expect(screen.queryByRole('group')).toBeNull();
  });

  it('keeps two facts of one name apart by their ids, and hands its ref to the box', () => {
    const ref = React.createRef<HTMLDivElement>();
    const { container } = render(
      <Facts
        ref={ref}
        items={[
          { id: 'a', name: 'disk', value: 'disk 3' },
          { id: 'b', name: 'disk', value: 'disk 4' },
        ]}
      />,
    );
    expect(ref.current).toBe(container.firstElementChild);
    expect(pairs(container)).toEqual([
      ['disk', 'disk 3'],
      ['disk', 'disk 4'],
    ]);
  });

  it('uses a fact’s id as its key: a fact keeps its element when the list is reordered', () => {
    const items = [
      { id: 'a', name: 'disk', value: 'disk 3' },
      { id: 'b', name: 'disk', value: 'disk 4' },
    ];
    const { container, rerender } = render(<Facts items={items} />);
    const [first, second] = Array.from(container.querySelectorAll('.nc-facts__item'));
    rerender(<Facts items={[items[1], items[0]]} />);
    const after = Array.from(container.querySelectorAll('.nc-facts__item'));
    expect(after[0]).toBe(second);
    expect(after[1]).toBe(first);
  });

  it.each([
    ['beside', 1],
    ['above', 2],
  ] as const)('has no axe violations (%s, %i)', async (layout, columns) => {
    const { container } = render(<Facts items={[...VOLUME, { name: 'errors', value: null }]} layout={layout} columns={columns} aria-label="volume 2" />);
    await expectNoAxeViolations(container);
  });
});
