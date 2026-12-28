/**
 * @nalet/design-system/canvas — a drawing of cards, frames and connections.
 *
 * An entry of its own: it brings the graph library underneath it, and an app
 * that doesn't import it carries none of that. The app imports the canvas's
 * stylesheet once, beside styles.css:
 *
 *   import '@nalet/design-system/styles.css';
 *   import '@nalet/design-system/canvas.css';
 */
export { Canvas, CANVAS_DRAG_TYPE } from './Canvas';
export { CanvasText } from './CanvasText';
export type { CanvasTextProps } from './CanvasText';
export { applyCanvasChanges } from './model';
export { canvasEnglish, canvasGerman } from './words';
export type {
  CanvasAttempt,
  CanvasCard,
  CanvasChange,
  CanvasConnection,
  CanvasDrop,
  CanvasExit,
  CanvasFrame,
  CanvasHandle,
  CanvasItem,
  CanvasItemMark,
  CanvasMark,
  CanvasMarkTone,
  CanvasOpenEnd,
  CanvasPoint,
  CanvasProps,
  CanvasSize,
  CanvasTone,
  CanvasWords,
} from './types';
