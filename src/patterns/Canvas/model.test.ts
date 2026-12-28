import { describe, expect, it } from 'vitest';
import {
  applyCanvasChanges,
  backLane,
  connectionPath,
  frameSizes,
  idOf,
  keptInFrame,
  keyOf,
  leadsBack,
  mayConnect,
  readingOrder,
  removal,
  resizes,
  itemsOf,
  type Drawing,
} from './model';
import type { CanvasCard } from './types';

const card = (id: string, x: number, y: number, more: Partial<CanvasCard> = {}): CanvasCard => ({
  id,
  label: id,
  content: id,
  position: { x, y },
  exits: [{ id: 'on' }],
  ...more,
});

/** a → frame → (b → c inside) → d, and a second exit of a to e. */
const drawing = (): Drawing => ({
  cards: [
    card('d', 600, 0),
    card('a', 0, 0, { exits: [{ id: 'on' }, { id: 'no', label: 'no', tone: 'failed' }] }),
    card('c', 20, 120, { frame: 'f' }),
    card('b', 20, 40, { frame: 'f' }),
    card('e', 200, 200),
  ],
  frames: [{ id: 'f', label: 'f', head: 'f', position: { x: 200, y: 0 }, size: { width: 220, height: 100 }, exits: [{ id: 'on' }] }],
  connections: [
    { id: 'a:no', from: 'a', exit: 'no', to: 'e' },
    { id: 'a:on', from: 'a', exit: 'on', to: 'f' },
    { id: 'b:on', from: 'b', exit: 'on', to: 'c' },
    { id: 'f:on', from: 'f', exit: 'on', to: 'd' },
  ],
});

describe('readingOrder', () => {
  it('goes along the exits in their order and into a frame as it is reached', () => {
    // e is drawn lower than the frame, but the frame's exit comes first of a's.
    expect(readingOrder(drawing())).toEqual(['a', 'f', 'b', 'c', 'd', 'e']);
  });

  it('starts a circle without a way in at its top', () => {
    const ring: Drawing = {
      cards: [card('low', 0, 100), card('high', 0, 0)],
      frames: [],
      connections: [
        { id: '1', from: 'low', exit: 'on', to: 'high' },
        { id: '2', from: 'high', exit: 'on', to: 'low' },
      ],
    };
    expect(readingOrder(ring)).toEqual(['high', 'low']);
  });

  it('reaches every card of a chain of thousands', () => {
    const cards = Array.from({ length: 20000 }, (_, i) => card(`n${i}`, i, 0));
    const connections = cards.slice(1).map((c, i) => ({ id: c.id, from: `n${i}`, exit: 'on', to: c.id }));
    expect(readingOrder({ cards, frames: [], connections })).toHaveLength(20000);
  });
});

describe('keyOf', () => {
  it('leaves only letters, digits and _, and reads back as it was', () => {
    const ids = ['', 'plain', 'a b', 'say "hi"', 'a/b\\c', '1-2', 'a:b', 'x]y', 'under_score', '_22_', '🙂', 'ü', '\ud800'];
    for (const id of ids) {
      expect(keyOf(id)).toMatch(/^k[A-Za-z0-9_]*$/);
      expect(idOf(keyOf(id))).toBe(id);
    }
    expect(new Set(ids.map(keyOf)).size).toBe(ids.length);
  });
});

describe('mayConnect', () => {
  const items = itemsOf(drawing());

  it('never crosses the border of a frame, whatever the owner says', () => {
    const yes = () => true;
    expect(mayConnect({ from: 'a', exit: 'on', to: 'b' }, items, yes)).toBe(false);
    expect(mayConnect({ from: 'b', exit: 'on', to: 'd' }, items, yes)).toBe(false);
    expect(mayConnect({ from: 'b', exit: 'on', to: 'f' }, items, yes)).toBe(false);
    expect(mayConnect({ from: 'b', exit: 'on', to: 'c' }, items, yes)).toBe(true);
    expect(mayConnect({ from: 'a', exit: 'on', to: 'd' }, items, yes)).toBe(true);
  });

  it('asks the owner for the rest', () => {
    expect(mayConnect({ from: 'a', exit: 'on', to: 'd' }, items, () => false)).toBe(false);
    expect(mayConnect({ from: 'd', exit: 'on', to: 'd' }, items)).toBe(false);
    expect(mayConnect({ from: 'd', exit: 'on', to: 'd' }, items, () => true)).toBe(true);
  });

  it('needs the exit, and an entry at the other end', () => {
    expect(mayConnect({ from: 'a', exit: 'other', to: 'd' }, items, () => true)).toBe(false);
    const shut = itemsOf({ cards: [card('x', 0, 0), card('y', 0, 0, { entry: false })], frames: [] });
    expect(mayConnect({ from: 'x', exit: 'on', to: 'y' }, shut, () => true)).toBe(false);
    expect(mayConnect({ from: 'y', exit: 'on', to: 'x' }, shut)).toBe(true);
  });
});

describe('removal', () => {
  it('takes what a frame holds and every connection that loses an end', () => {
    expect(removal(drawing(), ['f'])).toEqual({ cards: ['f', 'c', 'b'], connections: ['a:on', 'b:on', 'f:on'] });
  });

  it('takes a connection alone', () => {
    expect(removal(drawing(), [], ['a:no'])).toEqual({ cards: [], connections: ['a:no'] });
  });
});

describe('applyCanvasChanges', () => {
  it('keeps what does not change as the same object', () => {
    const before = drawing();
    const after = applyCanvasChanges(before, [{ type: 'move', id: 'a', position: { x: 8, y: 0 }, dragging: true }]);
    expect(after.cards).not.toBe(before.cards);
    expect(after.cards[1].position).toEqual({ x: 8, y: 0 });
    expect(after.cards[0]).toBe(before.cards[0]);
    expect(after.frames).toBe(before.frames);
    expect(after.connections).toBe(before.connections);
    expect(applyCanvasChanges(before, [{ type: 'move', id: 'a', position: { x: 0, y: 0 }, dragging: false }])).toBe(before);
  });

  it('leads an exit to one place: a new connection replaces the old one', () => {
    const after = applyCanvasChanges(drawing(), [{ type: 'connect', from: 'a', exit: 'no', to: 'd' }]);
    const from = after.connections.filter((c) => c.from === 'a' && c.exit === 'no');
    expect(from).toEqual([{ id: 'a:no', from: 'a', exit: 'no', to: 'd', tone: 'failed' }]);
  });

  it('gives two connections two ids, however their ids spell', () => {
    const start = { cards: [card('a:b', 0, 0, { exits: [{ id: 'c' }] }), card('a', 0, 100, { exits: [{ id: 'b:c' }] })] };
    const after = applyCanvasChanges<Drawing>({ ...start, frames: [], connections: [] }, [
      { type: 'connect', from: 'a:b', exit: 'c', to: 'a' },
      { type: 'connect', from: 'a', exit: 'b:c', to: 'a:b' },
    ]);
    expect(after.connections).toHaveLength(2);
    expect(new Set(after.connections.map((c) => c.id)).size).toBe(2);
  });

  it('selects, resizes and removes', () => {
    const after = applyCanvasChanges(drawing(), [
      { type: 'select', of: 'card', id: 'f', selected: true },
      { type: 'select', of: 'connection', id: 'b:on', selected: true },
      { type: 'resize', id: 'f', size: { width: 300, height: 200 } },
      { type: 'remove', cards: ['e'], connections: ['a:no'] },
    ]);
    expect(after.frames[0]).toMatchObject({ selected: true, size: { width: 300, height: 200 } });
    expect(after.connections.find((c) => c.id === 'b:on')?.selected).toBe(true);
    expect(after.cards.map((c) => c.id)).toEqual(['d', 'a', 'c', 'b']);
    expect(after.connections.map((c) => c.id)).toEqual(['a:on', 'b:on', 'f:on']);
  });
});

describe('frames', () => {
  it('are drawn as large as what they hold needs, with room around it', () => {
    const d = drawing();
    const sizes = frameSizes(d, new Map([['c', { width: 168, height: 80 }]]));
    // b and c are 168 wide at 20: 188 + 16 fits in 220; c ends at 120 + 80, + 16.
    expect(sizes.get('f')).toEqual({ width: 220, height: 216 });
    expect(resizes(d, new Map())).toEqual([{ type: 'resize', id: 'f', size: { width: 220, height: 198 } }]);
  });

  it('keep what they hold clear of the head and the sides', () => {
    expect(keptInFrame({ x: -5, y: 0 }, true)).toEqual({ x: 8, y: 34 });
    expect(keptInFrame({ x: -5, y: 0 }, false)).toEqual({ x: -5, y: 0 });
  });
});

describe('the lines', () => {
  it('lead back through the gap between their ends, or above them and never over a frame’s head', () => {
    const card = (y: number) => ({ y, height: 60 });
    expect(backLane(card(0), card(100))).toBe(80);
    expect(backLane(card(100), card(0))).toBe(80);
    expect(backLane(card(0), card(20))).toBe(-24);
    expect(backLane(card(48), card(60), 40)).toBe(40);
  });

  it('curve forward and go around backwards', () => {
    expect(connectionPath(0, 0, 100, 40)).toBe('M0 0C50 0 50 40 100 40');
    expect(leadsBack(0, 100)).toBe(false);
    expect(leadsBack(100, 0)).toBe(true);
    const back = connectionPath(100, 50, 0, 50, 10);
    expect(back.startsWith('M100 50H112Q120 50 120 42V18')).toBe(true);
    expect(back.endsWith('H0')).toBe(true);
    expect(back).not.toContain('NaN');
  });
});
