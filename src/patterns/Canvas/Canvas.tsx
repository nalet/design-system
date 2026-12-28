import * as React from 'react';
import {
  Background,
  BackgroundVariant,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  useUpdateNodeInternals,
  useViewport,
  type Connection,
  type EdgeChangeset,
  type EdgeTypes,
  type NodeChangeset,
  type NodeTypes,
  type OnConnectEnd,
} from '@xyflow/react';
import { Minus, Plus } from 'lucide-react';
import { Button } from '../../components/Button/Button';
import { IconButton } from '../../components/IconButton/IconButton';
import { cx } from '../../lib/cx';
import { fill, useLanguage } from '../../lib/language';
import '../../lib/a11y.css';
import {
  absolutePosition,
  applyCanvasChanges,
  CARD_WIDTH,
  cardSize,
  DOTS,
  frameAt,
  frameOf,
  framesAround,
  frameSizes,
  itemAt,
  itemsOf,
  keptInFrame,
  mayConnect,
  MOVE,
  MOVE_FAR,
  readingOrder,
  removal,
  resizes,
  type Drawing,
} from './model';
import {
  CanvasContext,
  CardNode,
  ConnectionEdge,
  FrameNode,
  leadsOf,
  nameOf,
  type CardNodeType,
  type ConnectionEdgeType,
  type FrameNodeType,
} from './parts';
import type {
  CanvasAttempt,
  CanvasChange,
  CanvasConnection,
  CanvasDrop,
  CanvasHandle,
  CanvasItem,
  CanvasPoint,
  CanvasProps,
  CanvasSize,
} from './types';
import { canvasWordsFor, type CanvasWords } from './words';

/** What a drag from outside carries so that the canvas takes it. */
export const CANVAS_DRAG_TYPE = 'application/x-nc-canvas';

const nodeTypes: NodeTypes = { 'nc-card': CardNode, 'nc-frame': FrameNode };
const edgeTypes: EdgeTypes = { 'nc-connection': ConnectionEdge };
type NodeOfCanvas = CardNodeType | FrameNodeType;

const NO_FRAMES: never[] = [];
const NO_CONNECTIONS: never[] = [];
const MULTI_SELECT = ['Meta', 'Control'];
/** Room around what is brought into view; below, for the bar with the zoom. */
const FIT_PADDING = { top: '24px', right: '24px', bottom: '64px', left: '24px' } as const;
/** The overview's size. */
const OVERVIEW = { width: 192, height: 96 };
const MIN_ZOOM = 0.1;
const MAX_ZOOM = 2;

/** How long a move of the view takes: none where the person asks for less motion. */
const moveTime = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : 200;

/** The page's text size against the usual one: the drawing starts that much larger. */
const textScale = () =>
  typeof document === 'undefined' ? 1 : parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1;

const sameKey = (a: unknown[], b: unknown[]) => a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
const rounded = (p: CanvasPoint): CanvasPoint => ({ x: Math.round(p.x), y: Math.round(p.y) });

function Zoom({ words, tools }: { words: CanvasWords; tools?: React.ReactNode }) {
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  const { zoom } = useViewport();
  return (
    <div className="nc-canvas__bar" role="group" aria-label={words.view}>
      <IconButton label={words.zoomOut} variant="ghost" size="sm" onClick={() => void zoomOut({ duration: moveTime() })}>
        <Minus size={14} aria-hidden="true" />
      </IconButton>
      <span className="nc-canvas__zoom">{fill(words.zoom, { n: Math.round(zoom * 100) })}</span>
      <IconButton label={words.zoomIn} variant="ghost" size="sm" onClick={() => void zoomIn({ duration: moveTime() })}>
        <Plus size={14} aria-hidden="true" />
      </IconButton>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => void fitView({ duration: moveTime(), padding: FIT_PADDING, maxZoom: textScale() })}
      >
        {words.allInView}
      </Button>
      {tools}
    </div>
  );
}

const Drawn = React.forwardRef<CanvasHandle, CanvasProps>(function Drawn(
  {
    label,
    cards,
    frames = NO_FRAMES,
    connections = NO_CONNECTIONS,
    onChange,
    onOpen,
    onAdd,
    onDrop,
    onOpenEnd,
    canConnect,
    readOnly = false,
    overview = true,
    tools,
    empty,
    words: ownWords,
    className,
    style,
  },
  ref,
) {
  const language = useLanguage();
  const words = React.useMemo<CanvasWords>(
    () => ({
      ...canvasWordsFor(language.lang),
      ...(language.words as { canvas?: Partial<CanvasWords> }).canvas,
      ...ownWords,
    }),
    [language, ownWords],
  );
  const flow = useReactFlow();
  const updateNodeInternals = useUpdateNodeInternals();
  const uid = React.useId();
  const root = React.useRef<HTMLDivElement>(null);
  const changeable = !readOnly && !!onChange;

  // the only thing the canvas holds of its own: how large the screen drew each
  // card, what a drag is over, and what it has to say.
  const [measured, setMeasured] = React.useState<ReadonlyMap<string, CanvasSize>>(() => new Map());
  const [over, setOver] = React.useState<string | null>(null);
  const [said, setSaid] = React.useState('');

  const drawing = React.useMemo<Drawing>(() => ({ cards, frames, connections }), [cards, frames, connections]);
  const items = React.useMemo(() => itemsOf(drawing), [drawing]);
  const sizes = React.useMemo(() => frameSizes(drawing, measured), [drawing, measured]);

  // what the callbacks of a gesture read: the drawing as it is now.
  const now = React.useRef({ drawing, items, measured, canConnect });
  now.current = { drawing, items, measured, canConnect };

  // ---- the order the keyboard goes in, kept while something is dragged -------
  const dragged = React.useRef(new Set<string>());
  const lastOrder = React.useRef<string[]>([]);
  const order = React.useMemo(() => {
    const keep = dragged.current.size > 0 && lastOrder.current.length === items.size;
    if (!keep || !lastOrder.current.every((id) => items.has(id))) lastOrder.current = readingOrder(drawing);
    return lastOrder.current;
  }, [drawing, items]);

  // ---- the library's nodes and edges, the same object while nothing changed --
  const nodeCache = React.useRef(new Map<string, { key: unknown[]; node: NodeOfCanvas }>());
  const nodes = React.useMemo(() => {
    const bySource = new Map<string, CanvasConnection[]>();
    for (const c of drawing.connections) {
      const list = bySource.get(c.from);
      if (list) list.push(c);
      else bySource.set(c.from, [c]);
    }
    const byId = new Map(drawing.frames.map((f) => [f.id, f]));
    const next = new Map<string, { key: unknown[]; node: NodeOfCanvas }>();
    const out = order.map((id) => {
      const frame = byId.get(id);
      const item = items.get(id) as CanvasItem;
      const leads = leadsOf(item, bySource.get(id) ?? [], items, words);
      const parent = frameOf(item, items);
      const size = frame ? sizes.get(id) : measured.get(id);
      const key = [item, leads, size?.width, size?.height, parent, words, uid];
      let kept = nodeCache.current.get(id);
      if (!kept || !sameKey(kept.key, key)) {
        const shared = {
          id,
          position: item.position,
          ...(parent === undefined ? null : { parentId: parent }),
          selected: !!item.selected,
          ariaLabel: nameOf(item, words),
          ariaRole: 'group' as const,
          domAttributes: {
            'data-nc-card': id,
            'aria-roledescription': frame ? words.frame : words.card,
            'aria-describedby': `${uid}-told-${id}`,
          } as React.HTMLAttributes<HTMLDivElement>,
        };
        const node: NodeOfCanvas = frame
          ? {
              ...shared,
              type: 'nc-frame',
              className: 'nc-canvas__node nc-canvas__node--frame',
              width: size?.width,
              height: size?.height,
              measured: size,
              // the frame's body lets a press through to the ground and the
              // connections; its head and its ports take it.
              style: { pointerEvents: 'none' },
              dragHandle: '.nc-canvas__framehead',
              data: { frame, leads, size: size as CanvasSize },
            }
          : {
              ...shared,
              type: 'nc-card',
              className: 'nc-canvas__node',
              width: (item as Drawing['cards'][number]).width ?? CARD_WIDTH,
              ...(size ? { measured: size } : null),
              data: { card: item as Drawing['cards'][number], leads },
            };
        kept = { key, node };
      }
      next.set(id, kept);
      return kept.node;
    });
    nodeCache.current = next;
    return out;
  }, [order, items, drawing, sizes, measured, words, uid]);

  const edgeCache = React.useRef(new Map<string, { key: unknown[]; edge: ConnectionEdgeType }>());
  const edges = React.useMemo(() => {
    const next = new Map<string, { key: unknown[]; edge: ConnectionEdgeType }>();
    const out: ConnectionEdgeType[] = [];
    for (const connection of drawing.connections) {
      const source = items.get(connection.from);
      const target = items.get(connection.to);
      // one without its two ends has no line.
      if (!source?.exits?.some((e) => e.id === connection.exit) || !target || target.entry === false) continue;
      const parent = frameOf(source, items);
      const level = parent === undefined ? { x: 0, y: 0 } : absolutePosition(parent, items);
      const isOver = over === connection.id;
      const key = [connection, parent, level.x, level.y, isOver];
      let kept = edgeCache.current.get(connection.id);
      if (!kept || !sameKey(kept.key, key)) {
        kept = {
          key,
          edge: {
            id: connection.id,
            type: 'nc-connection',
            source: connection.from,
            sourceHandle: connection.exit,
            target: connection.to,
            selected: !!connection.selected,
            data: { connection, level, framed: parent !== undefined, over: isOver },
            // the cards say where they lead; the line says nothing of its own.
            domAttributes: { 'aria-hidden': true },
          },
        };
      }
      next.set(connection.id, kept);
      out.push(kept.edge);
    }
    edgeCache.current = next;
    return out;
  }, [drawing, items, over]);

  // ports that moved without their card changing size are measured again.
  const ports = React.useRef(new Map<string, string>());
  React.useEffect(() => {
    const next = new Map<string, string>();
    const moved: string[] = [];
    for (const item of items.values()) {
      const key = `${item.entry !== false}|${(item.exits ?? []).map((e) => `${e.id}:${e.label ?? ''}`).join('|')}`;
      next.set(item.id, key);
      const before = ports.current.get(item.id);
      if (before !== undefined && before !== key) moved.push(item.id);
    }
    ports.current = next;
    if (moved.length) updateNodeInternals(moved);
  }, [items, updateNodeInternals]);

  // ---- changes --------------------------------------------------------------
  const emit = (changes: CanvasChange[]) => {
    if (changes.length) onChange?.(changes);
  };
  /** The moves, and the frames they make larger. */
  const withResizes = (moves: CanvasChange[]) => {
    const after = applyCanvasChanges(now.current.drawing, moves);
    return [...moves, ...resizes(after, now.current.measured)];
  };

  const onNodesChange = (changes: NodeChangeset<NodeOfCanvas>) => {
    const out: CanvasChange[] = [];
    let drawnAt: Map<string, CanvasSize> | null = null;
    let ended = false;
    for (const change of changes) {
      if (change.type === 'dimensions') {
        const size = change.dimensions;
        const before = now.current.measured.get(change.id);
        if (size && (before?.width !== size.width || before.height !== size.height)) {
          drawnAt ??= new Map(now.current.measured);
          drawnAt.set(change.id, size);
        }
        continue;
      }
      const item = change.type === 'position' || change.type === 'select' ? now.current.items.get(change.id) : undefined;
      if (!item) continue;
      if (change.type === 'select') {
        if (!!item.selected !== change.selected) out.push({ type: 'select', of: 'card', id: item.id, selected: change.selected });
      } else if (change.type === 'position' && change.position && changeable) {
        const position = keptInFrame(rounded(change.position), frameOf(item, now.current.items) !== undefined);
        const dragging = !!change.dragging;
        const wasDragged = dragged.current.has(item.id);
        const differs = position.x !== item.position.x || position.y !== item.position.y;
        if (dragging) dragged.current.add(item.id);
        else dragged.current.delete(item.id);
        // the end of a drag is told even where nothing moves any more: it is
        // where the owner remembers a step to go back to.
        if (differs || (wasDragged && !dragging)) {
          out.push({ type: 'move', id: item.id, position, dragging });
          ended ||= !dragging;
        }
      }
    }
    if (drawnAt) setMeasured(drawnAt);
    emit(ended ? withResizes(out) : out);
  };

  const onEdgesChange = (changes: EdgeChangeset<ConnectionEdgeType>) => {
    const out: CanvasChange[] = [];
    for (const change of changes) {
      if (change.type !== 'select') continue;
      const connection = now.current.drawing.connections.find((c) => c.id === change.id);
      if (connection && !!connection.selected !== change.selected) {
        out.push({ type: 'select', of: 'connection', id: connection.id, selected: change.selected });
      }
    }
    emit(out);
  };

  const allowed = React.useCallback((attempt: CanvasAttempt) => mayConnect(attempt, now.current.items, now.current.canConnect), []);
  const isValidConnection = React.useCallback(
    (c: Connection | ConnectionEdgeType) =>
      !!c.sourceHandle && allowed({ from: c.source, exit: c.sourceHandle, to: c.target }),
    [allowed],
  );
  const onConnect = (c: Connection) => {
    const attempt = { from: c.source, exit: c.sourceHandle ?? '', to: c.target };
    if (changeable && allowed(attempt)) emit([{ type: 'connect', ...attempt }]);
  };

  // ---- places ---------------------------------------------------------------
  const placeAt = (clientX: number, clientY: number): Omit<CanvasDrop, 'data'> | null => {
    const box = root.current?.getBoundingClientRect();
    if (!box || clientX < box.left || clientX > box.right || clientY < box.top || clientY > box.bottom) return null;
    const point = flow.screenToFlowPosition({ x: clientX, y: clientY });
    const { drawing: d, items: all, measured: at } = now.current;
    const under = document.elementsFromPoint?.(clientX, clientY) ?? [];
    const id = under.map((el) => el.closest('[data-nc-connection]')).find((el) => el && root.current?.contains(el))
      ?.getAttribute('data-nc-connection');
    const line = d.connections.find((c) => c.id === id);
    const source = line ? all.get(line.from) : undefined;
    const frame = source ? frameOf(source, all) : frameAt(point, d, at)?.id;
    const origin = frame === undefined ? { x: 0, y: 0 } : absolutePosition(frame, all);
    return {
      position: rounded({ x: point.x - origin.x, y: point.y - origin.y }),
      ...(frame === undefined ? null : { frame }),
      ...(line ? { connection: line.id } : null),
    };
  };

  /** A connection let go beside a port: on a card, or over nothing. */
  const onConnectEnd: OnConnectEnd = (event, state) => {
    if (!changeable || state.isValid || !state.fromNode || state.fromHandle?.type !== 'source') return;
    const touch = 'changedTouches' in event ? event.changedTouches[0] : null;
    const x = touch ? touch.clientX : (event as MouseEvent).clientX;
    const y = touch ? touch.clientY : (event as MouseEvent).clientY;
    const place = placeAt(x, y);
    if (!place) return;
    const { drawing: d, items: all, measured: at } = now.current;
    const from = state.fromNode.id;
    const exit = state.fromHandle.id ?? '';
    const source = all.get(from);
    if (!source) return;
    const level = frameOf(source, all);
    const hit = itemAt(flow.screenToFlowPosition({ x, y }), d, at);
    // the frames around its own start are the ground it is drawn on.
    if (hit && hit.id !== level && !framesAround(from, all).includes(hit.id)) {
      const attempt = { from, exit, to: hit.id };
      if (allowed(attempt)) emit([{ type: 'connect', ...attempt }]);
      return;
    }
    if (place.frame === level) onOpenEnd?.({ from, exit, position: place.position, ...(level ? { frame: level } : null) });
  };

  const reveal = React.useCallback(
    (id: string) => {
      const { items: all, measured: at, drawing: d } = now.current;
      const item = all.get(id);
      const box = root.current?.getBoundingClientRect();
      if (!item || !box) return;
      const card = d.cards.find((c) => c.id === id);
      const size = card ? cardSize(card, at) : (frameSizes(d, at).get(id) as CanvasSize);
      const corner = absolutePosition(id, all);
      const view = flow.getViewport();
      const left = corner.x * view.zoom + view.x;
      const top = corner.y * view.zoom + view.y;
      const seen = left >= 0 && top >= 0 && left + size.width * view.zoom <= box.width && top + size.height * view.zoom <= box.height;
      if (!seen) {
        void flow.setCenter(corner.x + size.width / 2, corner.y + size.height / 2, { zoom: view.zoom, duration: moveTime() });
      }
    },
    [flow],
  );
  const elementOf = (id: string) =>
    Array.from(root.current?.querySelectorAll<HTMLElement>('[data-nc-card]') ?? []).find((el) => el.dataset.ncCard === id);
  const focusOn = (id: string) => {
    reveal(id);
    elementOf(id)?.focus({ preventScroll: true });
  };

  React.useImperativeHandle(ref, () => ({
    placeAt,
    fit: () => void flow.fitView({ duration: moveTime(), padding: FIT_PADDING, maxZoom: textScale() }),
    reveal,
    focus: focusOn,
  }));

  // where the focus goes once what had it is deleted.
  const focusNext = React.useRef<string | null | undefined>(undefined);
  React.useEffect(() => {
    const id = focusNext.current;
    if (id === undefined) return;
    focusNext.current = undefined;
    const el = id === null ? null : elementOf(id);
    (el ?? root.current)?.focus({ preventScroll: true });
  });

  // ---- the keyboard ---------------------------------------------------------
  const selectOnly = (id: string | null): CanvasChange[] => [
    ...[...items.values()]
      .filter((i) => i.selected && i.id !== id)
      .map((i): CanvasChange => ({ type: 'select', of: 'card', id: i.id, selected: false })),
    ...connections
      .filter((c) => c.selected)
      .map((c): CanvasChange => ({ type: 'select', of: 'connection', id: c.id, selected: false })),
    ...(id !== null && !items.get(id)?.selected ? [{ type: 'select', of: 'card', id, selected: true } as CanvasChange] : []),
  ];

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    // only the keys of a card or of the canvas itself: what is inside a card keeps its own.
    const id = target.dataset.ncCard;
    if (id === undefined && target !== root.current) return;
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const focused = id === undefined ? undefined : items.get(id);
    const selected = [...items.values()].filter((i) => i.selected);

    if (event.key === 'Delete' || event.key === 'Backspace') {
      if (!changeable) return;
      const alone = focused && !focused.selected;
      const gone = removal(
        drawing,
        alone ? [focused.id] : selected.map((i) => i.id),
        alone ? [] : connections.filter((c) => c.selected).map((c) => c.id),
      );
      if (!gone.cards.length && !gone.connections.length) return;
      event.preventDefault();
      if (focused) {
        const at = order.indexOf(focused.id);
        const left = (i: string) => !gone.cards.includes(i);
        focusNext.current = order.slice(at).find(left) ?? order.slice(0, at).reverse().find(left) ?? null;
      } else focusNext.current = null;
      emit([{ type: 'remove', ...gone }]);
      const count = gone.cards.length || gone.connections.length;
      setSaid(fill(count === 1 ? words.removed.one ?? words.removed.other : words.removed.other, { n: count }));
    } else if (event.key.startsWith('Arrow')) {
      if (!changeable || !focused) return;
      event.preventDefault();
      const step = event.shiftKey ? MOVE_FAR : MOVE;
      const by = {
        ArrowLeft: { x: -step, y: 0 },
        ArrowRight: { x: step, y: 0 },
        ArrowUp: { x: 0, y: -step },
        ArrowDown: { x: 0, y: step },
      }[event.key];
      if (!by) return;
      const movers = focused.selected ? selected : [focused];
      const ids = new Set(movers.map((i) => i.id));
      // what is in a frame that moves goes with it.
      const moves = movers
        .filter((i) => !framesAround(i.id, items).some((f) => ids.has(f)))
        .map((i): CanvasChange => ({
          type: 'move',
          id: i.id,
          position: keptInFrame({ x: i.position.x + by.x, y: i.position.y + by.y }, frameOf(i, items) !== undefined),
          dragging: false,
        }));
      emit([...(focused.selected ? [] : selectOnly(focused.id)), ...withResizes(moves)]);
      const moved = moves.find((m) => m.type === 'move' && m.id === focused.id);
      if (moved?.type === 'move') {
        setSaid(fill(words.moved, { name: focused.label, x: moved.position.x, y: moved.position.y }));
      }
    } else if (event.key === 'Enter') {
      if (!focused) return;
      event.preventDefault();
      emit(selectOnly(focused.id));
      onOpen?.(focused.id);
    } else if (event.key === ' ') {
      if (!focused || !onChange) return;
      event.preventDefault();
      emit([{ type: 'select', of: 'card', id: focused.id, selected: !focused.selected }]);
      setSaid(fill(focused.selected ? words.isUnselected : words.isSelected, { name: focused.label }));
    } else if (event.key === 'Escape') {
      const off = selectOnly(null);
      if (!off.length || !onChange) return;
      event.preventDefault();
      emit(off);
    } else if (event.key.toLowerCase() === 'a') {
      if (!changeable || !focused || !onAdd) return;
      event.preventDefault();
      onAdd(focused.id);
    }
  };

  // ---- a drop from outside --------------------------------------------------
  const takes = (event: React.DragEvent) =>
    changeable && !!onDrop && Array.from(event.dataTransfer.types).includes(CANVAS_DRAG_TYPE);
  const onDragOver = (event: React.DragEvent) => {
    if (!takes(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    const line = (event.target as Element).closest('[data-nc-connection]')?.getAttribute('data-nc-connection') ?? null;
    if (line !== over) setOver(line);
  };
  const onDragLeave = (event: React.DragEvent) => {
    if (!root.current?.contains(event.relatedTarget as Node | null)) setOver(null);
  };
  const onDropped = (event: React.DragEvent) => {
    if (!takes(event)) return;
    event.preventDefault();
    setOver(null);
    const place = placeAt(event.clientX, event.clientY);
    if (place) onDrop?.({ data: event.dataTransfer.getData(CANVAS_DRAG_TYPE), ...place });
  };

  const context = React.useMemo(() => ({ words, connectable: changeable, uid }), [words, changeable, uid]);
  const [fitOptions] = React.useState(() => ({ padding: FIT_PADDING, maxZoom: textScale() }));
  const ariaLabels = React.useMemo(
    () => ({
      'node.a11yDescription.default': changeable ? words.keys : words.readKeys,
      'node.a11yDescription.keyboardDisabled': words.readKeys,
      'edge.a11yDescription.default': '',
      'minimap.ariaLabel': words.overview,
      'handle.ariaLabel': '',
    }),
    [words, changeable],
  );

  return (
    <div
      ref={root}
      className={cx('nc-canvas', !changeable && 'nc-canvas--readonly', className)}
      style={style}
      role="region"
      aria-label={label}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      onFocus={(event) => {
        const id = (event.target as HTMLElement).dataset.ncCard;
        // a press has the card in view already; the keyboard may not.
        if (id !== undefined && event.target.matches(':focus-visible')) reveal(id);
      }}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDropped}
    >
      <CanvasContext.Provider value={context}>
        <ReactFlow<NodeOfCanvas, ConnectionEdgeType>
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onConnectEnd={onConnectEnd}
          isValidConnection={isValidConnection}
          onNodeDoubleClick={(_, node) => onOpen?.(node.id)}
          nodesDraggable={changeable}
          nodesConnectable={changeable}
          elementsSelectable={!!onChange}
          edgesFocusable={false}
          edgesReconnectable={false}
          disableKeyboardA11y
          deleteKeyCode={null}
          panActivationKeyCode={null}
          multiSelectionKeyCode={MULTI_SELECT}
          elevateNodesOnSelect={false}
          zoomOnDoubleClick={false}
          connectionRadius={24}
          noDragClassName="nc-canvas__still"
          minZoom={MIN_ZOOM}
          maxZoom={MAX_ZOOM}
          fitView
          fitViewOptions={fitOptions}
          forceColorMode="dark"
          attributionPosition="top-right"
          ariaLabelConfig={ariaLabels}
        >
          <Background variant={BackgroundVariant.Dots} gap={DOTS} size={2} color="var(--border-2)" />
          {overview && nodes.length ? (
            <MiniMap<NodeOfCanvas>
              className="nc-canvas__overview"
              style={OVERVIEW}
              pannable
              zoomable
              nodeBorderRadius={0}
              nodeClassName={(node) => (node.type === 'nc-frame' ? 'nc-canvas__mini--frame' : 'nc-canvas__mini')}
              ariaLabel={words.overview}
            />
          ) : null}
        </ReactFlow>
      </CanvasContext.Provider>
      {!nodes.length && empty ? <div className="nc-canvas__empty">{empty}</div> : null}
      <Zoom words={words} tools={tools} />
      <div className="nc-sr-only" role="status">
        {said}
      </div>
    </div>
  );
});

/**
 * Canvas — a drawing of cards, frames and the connections between their exits,
 * that a person arranges and connects with a mouse, a finger or the keys. It
 * keeps nothing of the drawing: every change goes to `onChange`.
 */
export const Canvas = React.forwardRef<CanvasHandle, CanvasProps>(function Canvas(props, ref) {
  return (
    <ReactFlowProvider>
      <Drawn {...props} ref={ref} />
    </ReactFlowProvider>
  );
});
