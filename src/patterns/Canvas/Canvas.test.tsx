import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Language } from '../../lib/language';
import { expectNoAxeViolations } from '../../test/axe';
import { Canvas, CANVAS_DRAG_TYPE } from './Canvas';
import { CanvasText } from './CanvasText';
import { applyCanvasChanges } from './model';
import type { CanvasCard, CanvasChange, CanvasConnection, CanvasFrame, CanvasHandle, CanvasProps } from './types';

// jsdom has no layout: the graph library is given sizes, so that it shows its
// cards. What needs real places is tried in a browser (tools/check-canvas.mjs).
const kept: [object, string, PropertyDescriptor | undefined][] = [];
function give(target: object, name: string, value: PropertyDescriptor) {
  kept.push([target, name, Object.getOwnPropertyDescriptor(target, name)]);
  Object.defineProperty(target, name, { configurable: true, ...value });
}
beforeAll(() => {
  give(globalThis, 'ResizeObserver', {
    value: class {
      constructor(private callback: ResizeObserverCallback) {}
      observe(target: Element) {
        this.callback([{ target } as ResizeObserverEntry], this as unknown as ResizeObserver);
      }
      unobserve() {}
      disconnect() {}
    },
  });
  give(globalThis, 'DOMMatrixReadOnly', {
    value: class {
      m22 = 1;
    },
  });
  give(HTMLElement.prototype, 'offsetWidth', { get: () => 168 });
  give(HTMLElement.prototype, 'offsetHeight', { get: () => 62 });
  give(SVGElement.prototype, 'getBBox', { value: () => ({ x: 0, y: 0, width: 0, height: 0 }) });
  // nothing is under a point where nothing has a place (axe brings an
  // elementsFromPoint of its own that asks for this one).
  give(Document.prototype, 'elementFromPoint', { value: () => null });
});
afterAll(() => {
  for (const [target, name, before] of kept.reverse()) {
    if (before) Object.defineProperty(target, name, before);
    else delete (target as Record<string, unknown>)[name];
  }
});

interface Data {
  cards: CanvasCard[];
  frames: CanvasFrame[];
  connections: CanvasConnection[];
}

const card = (id: string, x: number, y: number, more: Partial<CanvasCard> = {}): CanvasCard => ({
  id,
  label: id,
  content: <CanvasText title={id} />,
  position: { x, y },
  exits: [{ id: 'on' }],
  ...more,
});

const data = (): Data => ({
  cards: [
    card('ship', 640, 0, { exits: [] }),
    card('order', 0, 0, { mark: 'done', markText: '0.1 s' }),
    card('check', 220, 0, {
      exits: [
        { id: 'yes', label: 'yes' },
        { id: 'no', label: 'no', tone: 'failed' },
      ],
      mark: 'waiting',
    }),
    card('pick', 16, 40, { frame: 'pack' }),
  ],
  frames: [
    { id: 'pack', label: 'pack', head: <CanvasText inline title="pack" />, position: { x: 420, y: 0 }, size: { width: 200, height: 120 } },
  ],
  connections: [
    { id: 'order:on', from: 'order', exit: 'on', to: 'check' },
    { id: 'check:yes', from: 'check', exit: 'yes', to: 'pack' },
  ],
});

function Held({ start = data(), seen, ...props }: Partial<CanvasProps> & { start?: Data; seen?: (changes: CanvasChange[]) => void }) {
  const [now, setNow] = React.useState(start);
  return (
    <Canvas
      label="order flow"
      {...now}
      onChange={(changes) => {
        seen?.(changes);
        setNow((before) => applyCanvasChanges(before, changes));
      }}
      {...props}
    />
  );
}

const root = () => screen.getByRole('region', { name: 'order flow' });
const node = (id: string) => root().querySelector<HTMLElement>(`[data-nc-card="${id}"]`) as HTMLElement;
const reached = () => [...root().querySelectorAll<HTMLElement>('[data-nc-card]')].map((el) => el.dataset.ncCard);
const told = (id: string) => document.getElementById(node(id).getAttribute('aria-describedby') as string)?.textContent;
const press = (id: string, key: string, more: object = {}) => fireEvent.keyDown(node(id), { key, ...more });

describe('Canvas, what is drawn', () => {
  it('names each card with its mark, and says where its exits lead', () => {
    render(<Held />);
    expect(node('order')).toHaveAttribute('aria-label', 'order, done, 0.1 s');
    expect(node('order')).toHaveAttribute('aria-roledescription', 'card');
    expect(node('pack')).toHaveAttribute('aria-roledescription', 'frame');
    expect(node('check')).toHaveAttribute('aria-label', 'check, waiting');
    expect(told('order')).toContain('next: check');
    expect(told('check')).toContain('yes: pack');
    expect(told('check')).toContain('enter open');
  });

  it('is reached in the order of the flow, a frame before what it holds', () => {
    render(<Held />);
    expect(reached()).toEqual(['order', 'check', 'pack', 'pick', 'ship']);
    for (const id of reached()) expect(node(id as string)).toHaveAttribute('tabindex', '0');
  });

  it('gives a card an unnamed exit, named ones, both or none, and an entry or not', () => {
    const named = { id: 'no', label: 'no' };
    const several = [{ id: 'yes', label: 'yes' }, named, { id: 'late', label: 'too late', tone: 'failed' as const }];
    render(
      <Held
        start={{
          cards: [
            card('unnamed', 0, 0),
            card('named', 0, 100, { exits: several }),
            card('both', 0, 200, { exits: [{ id: 'on' }, named] }),
            card('none', 0, 300, { exits: undefined, entry: false }),
          ],
          frames: [],
          connections: [],
        }}
      />,
    );
    const ports = (id: string) => ({
      entry: node(id).querySelectorAll('.nc-canvas__port--in').length,
      top: node(id).querySelectorAll('.nc-canvas__port--head').length,
      lines: node(id).querySelectorAll('.nc-canvas__port--line').length,
    });
    expect(ports('unnamed')).toEqual({ entry: 1, top: 1, lines: 0 });
    expect(ports('named')).toEqual({ entry: 1, top: 0, lines: 3 });
    expect([...node('named').querySelectorAll('.nc-canvas__exitname')].map((el) => el.textContent)).toEqual(['yes', 'no', 'too late']);
    expect(ports('both')).toEqual({ entry: 1, top: 1, lines: 1 });
    expect(ports('none')).toEqual({ entry: 0, top: 0, lines: 0 });
  });

  it('shows the slot for more buttons, the overview, and what stands in an empty one', () => {
    const { rerender } = render(<Held tools={<button type="button">tidy</button>} empty={<p>no card yet</p>} />);
    expect(screen.getByRole('button', { name: 'tidy' })).toBeInTheDocument();
    expect(screen.queryByText('no card yet')).not.toBeInTheDocument();
    expect(root().querySelector('.nc-canvas__overview')).not.toBeNull();
    rerender(<Held overview={false} />);
    expect(root().querySelector('.nc-canvas__overview')).toBeNull();
  });

  it('shows the empty slot while there is nothing', () => {
    render(<Held start={{ cards: [], frames: [], connections: [] }} empty={<p>no card yet</p>} />);
    expect(screen.getByText('no card yet')).toBeInTheDocument();
  });

  it('has no violations axe can find, with marks, a frame and a selection', async () => {
    const start = data();
    start.cards[1] = { ...start.cards[1], selected: true };
    const { container } = render(<Held start={start} tools={<button type="button">tidy</button>} />);
    await expectNoAxeViolations(container);
  });

  it('has none when it can only be read', async () => {
    const { container } = render(<Canvas label="order flow" {...data()} />);
    await expectNoAxeViolations(container);
  });
});

describe('Canvas, the keys', () => {
  it('moves a card with the arrows, further with shift, and says where to', () => {
    const seen = vi.fn();
    render(<Held seen={seen} />);
    press('order', 'ArrowRight');
    expect(seen).toHaveBeenLastCalledWith([
      { type: 'select', of: 'card', id: 'order', selected: true },
      { type: 'move', id: 'order', position: { x: 8, y: 0 }, dragging: false },
    ]);
    expect(screen.getByRole('status')).toHaveTextContent('order at 8, 0');
    press('order', 'ArrowDown', { shiftKey: true });
    expect(seen).toHaveBeenLastCalledWith([{ type: 'move', id: 'order', position: { x: 8, y: 48 }, dragging: false }]);
    expect(node('order').style.transform).toContain('8px');
    expect(node('order').style.transform).toContain('48px');
  });

  it('moves all that are selected, and leaves what a moving frame holds to the frame', () => {
    const seen = vi.fn();
    const start = data();
    start.cards = start.cards.map((c) => (c.id === 'pick' || c.id === 'order' ? { ...c, selected: true } : c));
    start.frames = [{ ...start.frames[0], selected: true }];
    render(<Held start={start} seen={seen} />);
    press('order', 'ArrowRight');
    const moved = (seen.mock.lastCall?.[0] as CanvasChange[]).filter((c) => c.type === 'move').map((c) => c.id);
    expect(moved.sort()).toEqual(['order', 'pack']);
  });

  it('grows a frame when the arrows push a card past its side', () => {
    const seen = vi.fn();
    render(<Held seen={seen} />);
    press('pick', 'ArrowRight', { shiftKey: true });
    expect(seen.mock.lastCall?.[0]).toContainEqual({ type: 'resize', id: 'pack', size: { width: 248, height: 120 } });
  });

  it('selects with space, opens with Enter and lets go with Escape', () => {
    const seen = vi.fn();
    const onOpen = vi.fn();
    render(<Held seen={seen} onOpen={onOpen} />);
    press('order', ' ');
    expect(seen).toHaveBeenLastCalledWith([{ type: 'select', of: 'card', id: 'order', selected: true }]);
    expect(node('order')).toHaveAttribute('aria-label', 'order, done, 0.1 s, selected');
    expect(screen.getByRole('status')).toHaveTextContent('order, selected');
    press('check', 'Enter');
    expect(onOpen).toHaveBeenCalledWith('check');
    expect(seen).toHaveBeenLastCalledWith([
      { type: 'select', of: 'card', id: 'order', selected: false },
      { type: 'select', of: 'card', id: 'check', selected: true },
    ]);
    press('check', 'Escape');
    expect(seen).toHaveBeenLastCalledWith([{ type: 'select', of: 'card', id: 'check', selected: false }]);
  });

  it('asks for a card after this one with A', () => {
    const onAdd = vi.fn();
    render(<Held onAdd={onAdd} />);
    press('check', 'a');
    expect(onAdd).toHaveBeenCalledWith('check');
    press('check', 'a', { metaKey: true });
    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  it('deletes a frame with what it holds, and hands the focus on', () => {
    const seen = vi.fn();
    render(<Held seen={seen} />);
    node('pack').focus();
    press('pack', 'Delete');
    expect(seen).toHaveBeenLastCalledWith([{ type: 'remove', cards: ['pack', 'pick'], connections: ['check:yes'] }]);
    expect(reached()).toEqual(['order', 'check', 'ship']);
    expect(document.activeElement).toBe(node('ship'));
    expect(screen.getByRole('status')).toHaveTextContent('2 deleted');
  });

  it('deletes all that are selected, or only the one with the focus when it is not', () => {
    const seen = vi.fn();
    const start = data();
    start.cards = start.cards.map((c) => (c.id === 'order' || c.id === 'ship' ? { ...c, selected: true } : c));
    render(<Held start={start} seen={seen} />);
    press('check', 'Backspace');
    expect(seen).toHaveBeenLastCalledWith([{ type: 'remove', cards: ['check'], connections: ['order:on', 'check:yes'] }]);
    press('order', 'Delete');
    expect(seen).toHaveBeenLastCalledWith([{ type: 'remove', cards: ['ship', 'order'], connections: [] }]);
  });

  it('leaves a field inside a card its own keys', () => {
    const seen = vi.fn();
    const start = data();
    start.cards[1] = { ...start.cards[1], selected: true, content: <input aria-label="note" className="nc-canvas__still" /> };
    render(<Held start={start} seen={seen} />);
    seen.mockClear();
    const field = screen.getByLabelText('note');
    for (const key of ['Backspace', 'ArrowLeft', 'a', ' ', 'Enter']) fireEvent.keyDown(field, { key });
    expect(seen).not.toHaveBeenCalled();
    expect(node('order')).toBeInTheDocument();
  });

  it('changes nothing when it can only be read, and still opens', () => {
    const seen = vi.fn();
    const onOpen = vi.fn();
    const onAdd = vi.fn();
    render(<Held readOnly seen={seen} onOpen={onOpen} onAdd={onAdd} />);
    for (const key of ['Delete', 'ArrowRight', 'a']) press('order', key);
    expect(seen).not.toHaveBeenCalled();
    expect(onAdd).not.toHaveBeenCalled();
    press('order', 'Enter');
    expect(onOpen).toHaveBeenCalledWith('order');
    expect(seen).toHaveBeenLastCalledWith([{ type: 'select', of: 'card', id: 'order', selected: true }]);
    expect(told('order')).not.toContain('Delete');
    expect(root().querySelectorAll('.nc-canvas__port.connectable')).toHaveLength(0);
  });

  it('keeps nothing of its own: without the change applied nothing moves', () => {
    const seen = vi.fn();
    render(<Canvas label="order flow" {...data()} onChange={seen} />);
    const before = node('order').style.transform;
    press('order', 'ArrowRight');
    press('order', 'Delete');
    expect(seen).toHaveBeenCalledTimes(2);
    expect(node('order').style.transform).toBe(before);
    expect(node('order')).toHaveAttribute('aria-label', 'order, done, 0.1 s');
  });
});

describe('Canvas, words', () => {
  it('speaks the language of the page', () => {
    render(
      <Language lang="de">
        <Held />
      </Language>,
    );
    expect(node('order')).toHaveAttribute('aria-label', 'order, fertig, 0.1 s');
    expect(screen.getByRole('button', { name: 'verkleinern' })).toBeInTheDocument();
  });

  it('takes words from the page and from its own prop, the prop first', () => {
    render(
      <Language words={{ canvas: { card: 'step', frame: 'group' } }}>
        <Held words={{ frame: 'box' }} />
      </Language>,
    );
    expect(node('order')).toHaveAttribute('aria-roledescription', 'step');
    expect(node('pack')).toHaveAttribute('aria-roledescription', 'box');
  });
});

describe('Canvas, a drag from outside', () => {
  const carried = (type: string) => ({ types: [type], getData: () => 'new', dropEffect: '' });
  function drop(type: string) {
    const target = root();
    target.getBoundingClientRect = () => ({ left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600 }) as DOMRect;
    const over = createEvent.dragOver(target, { dataTransfer: carried(type) });
    fireEvent(target, over);
    const event = createEvent.drop(target, { dataTransfer: carried(type) });
    Object.defineProperties(event, { clientX: { value: 40 }, clientY: { value: 30 } });
    fireEvent(target, event);
    return over;
  }

  it('takes what is carried for it, with the place it fell on', () => {
    const onDrop = vi.fn();
    render(<Held onDrop={onDrop} />);
    expect(drop(CANVAS_DRAG_TYPE).defaultPrevented).toBe(true);
    expect(onDrop).toHaveBeenCalledTimes(1);
    const given = onDrop.mock.calls[0][0];
    expect(given.data).toBe('new');
    expect(Number.isFinite(given.position.x) && Number.isFinite(given.position.y)).toBe(true);
  });

  it('takes nothing else, and nothing when it can only be read', () => {
    const onDrop = vi.fn();
    const { unmount } = render(<Held onDrop={onDrop} />);
    expect(drop('text/plain').defaultPrevented).toBe(false);
    unmount();
    render(<Held onDrop={onDrop} readOnly />);
    expect(drop(CANVAS_DRAG_TYPE).defaultPrevented).toBe(false);
    expect(onDrop).not.toHaveBeenCalled();
  });

  it('answers where a point of the window is, through its ref', () => {
    const ref = React.createRef<CanvasHandle>();
    render(<Canvas ref={ref} label="order flow" {...data()} />);
    root().getBoundingClientRect = () => ({ left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600 }) as DOMRect;
    expect(ref.current?.placeAt(900, 10)).toBeNull();
    expect(ref.current?.placeAt(10, 10)?.position).toEqual(expect.objectContaining({ x: expect.any(Number) }));
  });
});
