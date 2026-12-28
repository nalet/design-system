// The canvas's sums, without a screen: where things are, how large a frame has
// to be, in which order the keyboard reaches the cards, what may be connected,
// what goes with a removal, and the lines the connections are drawn along.
import type {
  CanvasAttempt,
  CanvasCard,
  CanvasChange,
  CanvasConnection,
  CanvasFrame,
  CanvasItem,
  CanvasPoint,
  CanvasSize,
} from './types';

export const CARD_WIDTH = 168;
/** A card's height until it is measured. */
export const CARD_HEIGHT = 62;
/** The room a frame keeps around what it holds, and for its head. */
export const FRAME_PAD = 16;
export const FRAME_HEAD = 34;
/** The height of one named exit's line. */
export const EXIT_LINE = 18;
/** The dots of the ground are this far apart; the arrows move by MOVE, with shift by MOVE_FAR. */
export const DOTS = 18;
export const MOVE = 8;
export const MOVE_FAR = 48;

export interface Drawing {
  cards: CanvasCard[];
  frames: CanvasFrame[];
  connections: CanvasConnection[];
}

export type Sizes = ReadonlyMap<string, CanvasSize>;

/**
 * An id as the graph library is given it. The library writes ids into
 * selectors, into attributes it splits at a dash and into lists split at a
 * space, so only letters, digits and `_` are left; every other character is its
 * number. An empty id keeps the `k`. `idOf` reads it back.
 */
export const keyOf = (id: string) => 'k' + id.replace(/[^A-Za-z0-9]/gu, (c) => `_${(c.codePointAt(0) as number).toString(16)}_`);
export const idOf = (key: string) =>
  key.slice(1).replace(/_([0-9a-f]+)_/g, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)));

export function itemsOf(d: Pick<Drawing, 'cards' | 'frames'>): Map<string, CanvasItem> {
  const out = new Map<string, CanvasItem>();
  for (const f of d.frames) out.set(f.id, f);
  for (const c of d.cards) out.set(c.id, c);
  return out;
}

/** The frames it is in, the nearest first. A circle of frames ends at its first repeat. */
export function framesAround(id: string, items: ReadonlyMap<string, CanvasItem>): string[] {
  const out: string[] = [];
  let at = items.get(id)?.frame;
  while (at !== undefined && at !== id && items.has(at) && !out.includes(at)) {
    out.push(at);
    at = items.get(at)?.frame;
  }
  return out;
}

/** The frame it is in, if the drawing has that frame. */
export function frameOf(item: CanvasItem, items: ReadonlyMap<string, CanvasItem>): string | undefined {
  return item.frame !== undefined && item.frame !== item.id && items.has(item.frame) ? item.frame : undefined;
}

/** A card's size: its own width, and the height measured on screen. */
export function cardSize(card: CanvasCard, measured: Sizes): CanvasSize {
  return { width: card.width ?? CARD_WIDTH, height: measured.get(card.id)?.height ?? CARD_HEIGHT };
}

/** The size each frame is drawn at: its own, or what it holds needs. */
export function frameSizes(d: Pick<Drawing, 'cards' | 'frames'>, measured: Sizes): Map<string, CanvasSize> {
  const items = itemsOf(d);
  const deepest = [...d.frames].sort((a, b) => framesAround(b.id, items).length - framesAround(a.id, items).length);
  const out = new Map<string, CanvasSize>();
  for (const frame of deepest) {
    let { width, height } = frame.size;
    const foot = (frame.exits?.filter((e) => e.label !== undefined).length ?? 0) * EXIT_LINE;
    const hold = (at: CanvasPoint, size: CanvasSize) => {
      width = Math.max(width, at.x + size.width + FRAME_PAD);
      height = Math.max(height, at.y + size.height + FRAME_PAD + foot);
    };
    for (const card of d.cards) if (card.frame === frame.id) hold(card.position, cardSize(card, measured));
    for (const inner of d.frames) {
      if (inner.frame === frame.id && inner.id !== frame.id) hold(inner.position, out.get(inner.id) ?? inner.size);
    }
    out.set(frame.id, { width, height });
  }
  return out;
}

/** Where a card or a frame is on the canvas, whatever frames it is in. */
export function absolutePosition(id: string, items: ReadonlyMap<string, CanvasItem>): CanvasPoint {
  let x = 0;
  let y = 0;
  for (const at of [id, ...framesAround(id, items)]) {
    const item = items.get(at);
    if (!item) continue;
    x += item.position.x;
    y += item.position.y;
  }
  return { x, y };
}

/** A position inside a frame keeps clear of its head and its sides. */
export function keptInFrame(position: CanvasPoint, inFrame: boolean): CanvasPoint {
  return inFrame ? { x: Math.max(FRAME_PAD / 2, position.x), y: Math.max(FRAME_HEAD, position.y) } : position;
}

/**
 * The order the keyboard reaches everything in: from what nothing leads to, the
 * top one first, along the exits in their order, and into each frame as it is
 * reached. A frame comes before what it holds.
 */
export function readingOrder(d: Drawing): string[] {
  const items = itemsOf(d);
  const out: string[] = [];
  const seen = new Set<string>();
  const byPlace = (a: CanvasItem, b: CanvasItem) => a.position.y - b.position.y || a.position.x - b.position.x;
  const from = new Map<string, CanvasConnection[]>();
  const led = new Set<string>();
  for (const c of d.connections) {
    const source = items.get(c.from);
    const target = items.get(c.to);
    if (!source || !target || frameOf(source, items) !== frameOf(target, items)) continue;
    from.set(c.from, [...(from.get(c.from) ?? []), c]);
    if (c.from !== c.to) led.add(c.to);
  }
  const inside = new Map<string | undefined, CanvasItem[]>();
  for (const item of items.values()) {
    const level = frameOf(item, items);
    inside.set(level, [...(inside.get(level) ?? []), item]);
  }
  const level = (frame: string | undefined) => {
    const here = [...(inside.get(frame) ?? [])].sort(byPlace);
    // what nothing leads to first; a circle without a way in starts at its top.
    for (const item of [...here.filter((i) => !led.has(i.id)), ...here]) visit(item);
  };
  const visit = (first: CanvasItem) => {
    // a long chain is walked with a stack of its own, not the engine's.
    const todo: CanvasItem[] = [first];
    while (todo.length) {
      const item = todo.pop() as CanvasItem;
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      out.push(item.id);
      if (inside.has(item.id)) level(item.id);
      const exits = item.exits?.map((e) => e.id) ?? [];
      const next = [...(from.get(item.id) ?? [])].sort((a, b) => exits.indexOf(a.exit) - exits.indexOf(b.exit));
      for (let i = next.length - 1; i >= 0; i--) {
        const target = items.get(next[i].to);
        if (target) todo.push(target);
      }
    }
  };
  level(undefined);
  // frames that hold each other in a circle are in no level: they come last.
  for (const item of items.values()) if (!seen.has(item.id)) out.push(item.id);
  return out;
}

/**
 * Whether a connection may be made: both ends there, the exit too, the target
 * takes connections, no frame's border is crossed, and then what the owner says.
 */
export function mayConnect(
  attempt: CanvasAttempt,
  items: ReadonlyMap<string, CanvasItem>,
  canConnect?: (attempt: CanvasAttempt) => boolean,
): boolean {
  const source = items.get(attempt.from);
  const target = items.get(attempt.to);
  if (!source || !target || target.entry === false) return false;
  if (!source.exits?.some((e) => e.id === attempt.exit)) return false;
  if (frameOf(source, items) !== frameOf(target, items)) return false;
  return canConnect ? canConnect(attempt) : attempt.from !== attempt.to;
}

/** All that goes when these are deleted: what frames among them hold, and every connection that loses an end. */
export function removal(d: Drawing, cards: Iterable<string>, connections: Iterable<string> = []) {
  const items = itemsOf(d);
  const gone = new Set(cards);
  for (const item of items.values()) {
    if (framesAround(item.id, items).some((f) => gone.has(f))) gone.add(item.id);
  }
  const lines = new Set(connections);
  for (const c of d.connections) if (gone.has(c.from) || gone.has(c.to)) lines.add(c.id);
  return { cards: [...items.keys()].filter((id) => gone.has(id)), connections: [...lines] };
}

const within = (p: CanvasPoint, at: CanvasPoint, size: CanvasSize) =>
  p.x >= at.x && p.y >= at.y && p.x <= at.x + size.width && p.y <= at.y + size.height;

/** The card or frame under a point of the canvas: a card over a frame, an inner frame over its outer one. */
export function itemAt(point: CanvasPoint, d: Drawing, measured: Sizes): CanvasItem | undefined {
  const items = itemsOf(d);
  for (let i = d.cards.length - 1; i >= 0; i--) {
    const card = d.cards[i];
    if (within(point, absolutePosition(card.id, items), cardSize(card, measured))) return card;
  }
  return frameAt(point, d, measured);
}

/** The innermost frame under a point of the canvas. */
export function frameAt(point: CanvasPoint, d: Drawing, measured: Sizes): CanvasFrame | undefined {
  const items = itemsOf(d);
  const sizes = frameSizes(d, measured);
  let found: CanvasFrame | undefined;
  let depth = -1;
  for (const frame of d.frames) {
    const deep = framesAround(frame.id, items).length;
    if (deep > depth && within(point, absolutePosition(frame.id, items), sizes.get(frame.id) ?? frame.size)) {
      found = frame;
      depth = deep;
    }
  }
  return found;
}

/** The changes that make frames as large as they are drawn, where that is more than they say. */
export function resizes(d: Drawing, measured: Sizes): CanvasChange[] {
  const sizes = frameSizes(d, measured);
  return d.frames.flatMap((f): CanvasChange[] => {
    const size = sizes.get(f.id);
    return size && (size.width > f.size.width || size.height > f.size.height) ? [{ type: 'resize', id: f.id, size }] : [];
  });
}

/**
 * The changes applied to a drawing's data. What doesn't change stays the same
 * object, so that only what did is drawn again. An exit leads to one place: a
 * new connection from it replaces the one that was there.
 */
export function applyCanvasChanges<
  D extends { cards: CanvasCard[]; frames?: CanvasFrame[]; connections?: CanvasConnection[] },
>(data: D, changes: readonly CanvasChange[]): D {
  let cards: CanvasCard[] = data.cards;
  let frames: CanvasFrame[] = data.frames ?? [];
  let connections: CanvasConnection[] = data.connections ?? [];
  const patch = <T extends { id: string }>(list: T[], id: string, differs: (t: T) => boolean, next: (t: T) => T): T[] => {
    const at = list.findIndex((t) => t.id === id);
    if (at < 0 || !differs(list[at])) return list;
    const out = list.slice();
    out[at] = next(list[at]);
    return out;
  };
  for (const change of changes) {
    switch (change.type) {
      case 'move': {
        const moved = (t: CanvasItem) => t.position.x !== change.position.x || t.position.y !== change.position.y;
        cards = patch(cards, change.id, moved, (t) => ({ ...t, position: change.position }));
        frames = patch(frames, change.id, moved, (t) => ({ ...t, position: change.position }));
        break;
      }
      case 'resize':
        frames = patch(
          frames,
          change.id,
          (t) => t.size.width !== change.size.width || t.size.height !== change.size.height,
          (t) => ({ ...t, size: change.size }),
        );
        break;
      case 'select': {
        const differs = (t: { selected?: boolean }) => !!t.selected !== change.selected;
        const next = <T extends { selected?: boolean }>(t: T): T => ({ ...t, selected: change.selected });
        if (change.of === 'connection') connections = patch(connections, change.id, differs, next);
        else {
          cards = patch(cards, change.id, differs, next);
          frames = patch(frames, change.id, differs, next);
        }
        break;
      }
      case 'remove': {
        const items = new Set(change.cards);
        const lines = new Set(change.connections);
        cards = cards.filter((c) => !items.has(c.id));
        frames = frames.filter((f) => !items.has(f.id));
        connections = connections.filter((c) => !lines.has(c.id));
        break;
      }
      case 'connect': {
        const source = cards.find((c) => c.id === change.from) ?? frames.find((f) => f.id === change.from);
        const tone = source?.exits?.find((e) => e.id === change.exit)?.tone;
        const others = connections.filter((c) => !(c.from === change.from && c.exit === change.exit));
        // ids with a colon in them can spell the same: "a:b" + "c" and "a" + "b:c".
        let id = `${change.from}:${change.exit}`;
        while (others.some((c) => c.id === id)) id += "'";
        const made: CanvasConnection = {
          id,
          from: change.from,
          exit: change.exit,
          to: change.to,
          ...(tone ? { tone } : null),
        };
        connections = [...others, made];
        break;
      }
    }
  }
  if (cards === data.cards && frames === (data.frames ?? frames) && connections === (data.connections ?? connections)) {
    return data;
  }
  return {
    ...data,
    cards,
    ...(data.frames || frames.length ? { frames } : null),
    ...(data.connections || connections.length ? { connections } : null),
  };
}

const CORNER = 8;
const STUB = 20;

/**
 * The line of a connection from an exit at (x1, y1) to an entry at (x2, y2):
 * a curve, or with a lane, straight runs through that height with round corners.
 */
export function connectionPath(x1: number, y1: number, x2: number, y2: number, lane?: number): string {
  if (lane === undefined) {
    const bend = Math.max(STUB, Math.abs(x2 - x1) / 2);
    return `M${x1} ${y1}C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}`;
  }
  const a = x1 + STUB;
  const b = x2 - STUB;
  const along = b > a ? 1 : -1;
  const first = lane > y1 ? 1 : -1;
  const last = y2 > lane ? 1 : -1;
  // a corner is never longer than half of a run it sits on.
  const r = Math.min(CORNER, Math.abs(lane - y1) / 2, Math.abs(y2 - lane) / 2, Math.abs(b - a) / 2);
  return (
    `M${x1} ${y1}H${a - r}Q${a} ${y1} ${a} ${y1 + first * r}V${lane - first * r}Q${a} ${lane} ${a + along * r} ${lane}` +
    `H${b - along * r}Q${b} ${lane} ${b} ${lane + last * r}V${y2 - last * r}Q${b} ${y2} ${b + r} ${y2}H${x2}`
  );
}

/** A connection leads back when its end is not clearly ahead of its start. */
export const leadsBack = (x1: number, x2: number) => x2 < x1 + CORNER * 2;

/**
 * The height a way back runs through: the gap between its two ends where one is
 * clearly below the other, else above both. `floor` is as high as it may go,
 * which inside a frame is just under the frame's head.
 */
export function backLane(from: { y: number; height: number }, to: { y: number; height: number }, floor = -Infinity): number {
  if (from.y + from.height + CORNER <= to.y) return (from.y + from.height + to.y) / 2;
  if (to.y + to.height + CORNER <= from.y) return (to.y + to.height + from.y) / 2;
  return Math.max(floor, Math.min(from.y, to.y) - 24);
}

/** The arrow at a connection's end. */
export const tipPath = (x: number, y: number) => `M${x - 7} ${y - 4}L${x} ${y}L${x - 7} ${y + 4}`;
