// The canvas's own words. They live with the canvas, not in lib/words.ts, so
// that an app without a canvas doesn't carry them. A page's language chooses
// the set, and `<Language words={{ canvas: … }}>` or the canvas's `words`
// replaces single texts.
import type { Counted } from '../../lib/words';

export interface CanvasWords {
  /** The buttons over the drawing, and their group's name. */
  view: string;
  zoomIn: string;
  zoomOut: string;
  /** The zoom as it is shown: "{n} %". */
  zoom: string;
  allInView: string;
  overview: string;
  /** What a card and a frame are called by a screen reader. */
  card: string;
  frame: string;
  /** The marks' words. */
  done: string;
  failed: string;
  running: string;
  waiting: string;
  unreached: string;
  selected: string;
  /** The name of an exit without a label. */
  next: string;
  /** Where an exit leads, read with the card: "{exit}: {target}". */
  leads: string;
  /** The keys of a card that can be changed, read with it. */
  keys: string;
  /** The same for a canvas that is read only. */
  readKeys: string;
  /** Said after the arrows moved something: "{name} at {x}, {y}". */
  moved: string;
  /** Said after something was deleted: "{n} deleted". */
  removed: Counted;
  /** Said when the selection changes by a key: "{name}, selected". */
  isSelected: string;
  isUnselected: string;
}

export const canvasEnglish: CanvasWords = {
  view: 'view',
  zoomIn: 'zoom in',
  zoomOut: 'zoom out',
  zoom: '{n} %',
  allInView: 'all in view',
  overview: 'overview',
  card: 'card',
  frame: 'frame',
  done: 'done',
  failed: 'failed',
  running: 'running',
  waiting: 'waiting',
  unreached: 'not reached',
  selected: 'selected',
  next: 'next',
  leads: '{exit}: {target}',
  keys: 'keys: enter open, space select, arrows move, delete remove, a add after',
  readKeys: 'keys: enter open, space select',
  moved: '{name} at {x}, {y}',
  removed: { one: '{n} deleted', other: '{n} deleted' },
  isSelected: '{name}, selected',
  isUnselected: '{name}, not selected',
};

export const canvasGerman: CanvasWords = {
  view: 'ansicht',
  zoomIn: 'vergrößern',
  zoomOut: 'verkleinern',
  zoom: '{n} %',
  allInView: 'alles zeigen',
  overview: 'übersicht',
  card: 'karte',
  frame: 'rahmen',
  done: 'fertig',
  failed: 'fehlgeschlagen',
  running: 'läuft',
  waiting: 'wartet',
  unreached: 'nicht erreicht',
  selected: 'ausgewählt',
  next: 'weiter',
  leads: '{exit}: {target}',
  keys: 'tasten: eingabe öffnen, leertaste auswählen, pfeile verschieben, entfernen löschen, a danach einfügen',
  readKeys: 'tasten: eingabe öffnen, leertaste auswählen',
  moved: '{name} bei {x}, {y}',
  removed: { one: '{n} gelöscht', other: '{n} gelöscht' },
  isSelected: '{name}, ausgewählt',
  isUnselected: '{name}, nicht ausgewählt',
};

/** The built-in set for a language tag, English where there is none. */
export function canvasWordsFor(lang: string): CanvasWords {
  return lang.toLowerCase().split('-')[0] === 'de' ? canvasGerman : canvasEnglish;
}
