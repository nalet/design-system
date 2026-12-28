// The canvas's own types. An app builds its drawing from these alone: the graph
// library underneath is not part of the interface and can be exchanged.
import type * as React from 'react';
import type { WordsOverride } from '../../lib/language';
import type { CanvasWords } from './words';

/** A place on the canvas, or in a frame counted from its top left corner. */
export interface CanvasPoint {
  x: number;
  y: number;
}

export interface CanvasSize {
  width: number;
  height: number;
}

export type CanvasTone = 'plain' | 'failed';

/** What became of a card or a frame: its mark. */
export type CanvasMark = 'done' | 'failed' | 'running' | 'waiting' | 'unreached';

export type CanvasMarkTone = 'plain' | 'information' | 'success' | 'warning' | 'error';

/**
 * A mark of the app's own on a card or a frame, beside the one for what became
 * of it: a problem, a remark, how it differs from another version.
 */
export interface CanvasItemMark {
  /** What it says. Read out with the name of what it is on. */
  label: string;
  tone?: CanvasMarkTone;
  /** A line icon, drawn at 12px. */
  icon?: React.ReactNode;
  /** Shown beside the icon. With neither, the label is shown. */
  text?: string;
}

/** A way out of a card or a frame, where a connection starts. */
export interface CanvasExit {
  id: string;
  /**
   * The exit's name, drawn beside it. Without one the exit sits at the top of
   * the card: one exit of a card may do so, the way on that needs no name.
   */
  label?: string;
  /** What is read out for an exit without a label. Default "next". */
  name?: string;
  tone?: CanvasTone;
}

/** What cards and frames have in common. Their ids are one namespace. */
export interface CanvasItem {
  id: string;
  /** Top left corner: on the canvas, or in its frame. */
  position: CanvasPoint;
  /** The frame it is in. */
  frame?: string;
  /** Its name, read out: what it shows, in words. */
  label: string;
  exits?: CanvasExit[];
  /** Whether connections may lead to it. Default true. */
  entry?: boolean;
  mark?: CanvasMark;
  /** What the mark shows instead of the state's word, such as how long it took. */
  markText?: string;
  /** Further marks, in this order. */
  marks?: CanvasItemMark[];
  selected?: boolean;
  /** Greyed, for what is not part of the story told. */
  dimmed?: boolean;
}

export interface CanvasCard extends CanvasItem {
  /** What the card shows. `CanvasText` draws a kind, a title and a detail line. */
  content: React.ReactNode;
  /** In the canvas's units. Default 168. */
  width?: number;
  /** A bar along the card's start edge. */
  accent?: boolean;
}

/** A box that holds cards and frames. No connection crosses its border. */
export interface CanvasFrame extends CanvasItem {
  /** The size it has at least: it is drawn larger where what it holds needs it. */
  size: CanvasSize;
  /** The head's line. */
  head: React.ReactNode;
  /** Controls at the end of the head. A press there doesn't drag the frame. */
  tools?: React.ReactNode;
  /** Small names inside the frame, such as one for each of its lanes. */
  captions?: { id: string; text: string; position: CanvasPoint }[];
}

export interface CanvasConnection {
  id: string;
  /** The card or frame it starts at. */
  from: string;
  /** Which of its exits. */
  exit: string;
  /** The card or frame it leads to. */
  to: string;
  tone?: CanvasTone;
  selected?: boolean;
  dimmed?: boolean;
  /** Bright: the way that was gone. */
  taken?: boolean;
  /**
   * Draw it in straight lines through this height, counted like the positions
   * of its ends. A connection that leads back goes around above its ends
   * without being told.
   */
  lane?: number;
}

/** A connection somebody wants to make. */
export interface CanvasAttempt {
  from: string;
  exit: string;
  to: string;
}

/**
 * What the person on the canvas did to the drawing. The canvas keeps none of
 * it: the owner of the data applies each change, or doesn't.
 * `applyCanvasChanges` applies all of them.
 */
export type CanvasChange =
  | { type: 'move'; id: string; position: CanvasPoint; dragging: boolean }
  | { type: 'resize'; id: string; size: CanvasSize }
  | { type: 'select'; of: 'card' | 'connection'; id: string; selected: boolean }
  | { type: 'remove'; cards: string[]; connections: string[] }
  | ({ type: 'connect' } & CanvasAttempt);

/** Something from outside, dropped on the canvas. */
export interface CanvasDrop {
  /** What the drag carried under `CANVAS_DRAG_TYPE`. */
  data: string;
  /** Where the pointer was: in `frame` where there is one. */
  position: CanvasPoint;
  frame?: string;
  /** The connection it was dropped on. */
  connection?: string;
}

/** A connection drawn from an exit and let go over nothing. */
export interface CanvasOpenEnd {
  from: string;
  exit: string;
  position: CanvasPoint;
  frame?: string;
}

/** What the canvas can be asked through its ref. */
export interface CanvasHandle {
  /**
   * What a point of the window is on the canvas: for a drag the app makes
   * itself, such as with a finger. Null outside the canvas.
   */
  placeAt(clientX: number, clientY: number): Omit<CanvasDrop, 'data'> | null;
  /** All cards in view. */
  fit(): void;
  /** Moves the view to a card or a frame. */
  reveal(id: string): void;
  /**
   * Reveals it and gives it the focus. One that is just being added gets it
   * once it is drawn.
   */
  focus(id: string): void;
  /** How large a card or a frame is drawn, in the canvas's units; undefined until it is. */
  sizeOf(id: string): CanvasSize | undefined;
}

export interface CanvasProps {
  /** The canvas's name, read out. */
  label: string;
  cards: CanvasCard[];
  frames?: CanvasFrame[];
  connections?: CanvasConnection[];
  /** Every change the person makes. Without it nothing can be changed. */
  onChange?: (changes: CanvasChange[]) => void;
  /** Enter or a double press on a card or a frame. */
  onOpen?: (id: string) => void;
  /** The key A on a card or a frame: add one after it. */
  onAdd?: (after: string) => void;
  onDrop?: (drop: CanvasDrop) => void;
  onOpenEnd?: (end: CanvasOpenEnd) => void;
  /**
   * Whether a connection may be made, asked while one is drawn. Never asked for
   * one that would cross a frame's border or end at what takes none. Without it
   * anything but the card itself will do.
   */
  canConnect?: (attempt: CanvasAttempt) => boolean;
  /** Look, select and open, but change nothing. */
  readOnly?: boolean;
  /** The overview in the corner. Default true. */
  overview?: boolean;
  /** More buttons beside the zoom. */
  tools?: React.ReactNode;
  /** Shown in the middle while there is no card and no frame. */
  empty?: React.ReactNode;
  /** The canvas's own words, over the built-in ones and those of `<Language>`. */
  words?: Partial<CanvasWords>;
  className?: string;
  style?: React.CSSProperties;
}

export type { CanvasWords, WordsOverride };
