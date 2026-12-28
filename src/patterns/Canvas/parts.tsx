// What is drawn on the canvas: a card, a frame and a connection, with their
// ports. These are the graph library's node and edge components; nothing here
// is part of the interface.
import * as React from 'react';
import { Handle, Position, useInternalNode, type Edge, type EdgeProps, type Node, type NodeProps } from '@xyflow/react';
import { Status } from '../../components/Status/Status';
import { cx } from '../../lib/cx';
import { fill } from '../../lib/language';
import type { State } from '../../lib/StateGlyph';
import { backLane, CARD_HEIGHT, connectionPath, FRAME_HEAD, keyOf, leadsBack, tipPath } from './model';
import type { CanvasCard, CanvasConnection, CanvasExit, CanvasFrame, CanvasItem, CanvasMark, CanvasSize } from './types';
import type { CanvasWords } from './words';

export interface CanvasContextValue {
  words: CanvasWords;
  connectable: boolean;
  /** The id that starts the ids of what only a screen reader reads. */
  uid: string;
}

export const CanvasContext = React.createContext<CanvasContextValue | null>(null);
const useCanvas = () => React.useContext(CanvasContext) as CanvasContextValue;

export type CardNodeType = Node<{ card: CanvasCard; leads: string }, 'nc-card'>;
export type FrameNodeType = Node<{ frame: CanvasFrame; leads: string; size: CanvasSize }, 'nc-frame'>;
export type ConnectionEdgeType = Edge<
  { connection: CanvasConnection; level: { x: number; y: number }; framed: boolean; over: boolean },
  'nc-connection'
>;

const MARK_STATE: Record<Exclude<CanvasMark, 'unreached'>, State> = {
  done: 'success',
  failed: 'error',
  running: 'information',
  waiting: 'information',
};

/** A card's name as it is read out: what it is, its marks and whether it is selected. */
export function nameOf(item: CanvasItem, words: CanvasWords): string {
  const parts = [item.label];
  if (item.mark) parts.push(item.markText ? `${words[item.mark]}, ${item.markText}` : words[item.mark]);
  for (const mark of item.marks ?? []) parts.push(mark.label);
  if (item.selected) parts.push(words.selected);
  return parts.join(', ');
}

export const exitName = (exit: CanvasExit, words: CanvasWords) => exit.label ?? exit.name ?? words.next;

function PortGlyph() {
  return (
    <svg className="nc-canvas__portglyph" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false">
      <circle cx="6" cy="6" r="3.75" />
    </svg>
  );
}

function Entry() {
  const { connectable } = useCanvas();
  return (
    <Handle
      type="target"
      position={Position.Left}
      className="nc-canvas__still nc-canvas__port nc-canvas__port--in"
      isConnectable={connectable}
      isConnectableStart={false}
    >
      <PortGlyph />
    </Handle>
  );
}

function Exit({ exit, head = false }: { exit: CanvasExit; head?: boolean }) {
  const { connectable, words } = useCanvas();
  return (
    <Handle
      type="source"
      id={keyOf(exit.id)}
      position={Position.Right}
      // a drag from a port draws a connection; it doesn't move the card.
      className={cx('nc-canvas__still nc-canvas__port', head ?'nc-canvas__port--head' : 'nc-canvas__port--line', exit.tone === 'failed' && 'nc-canvas__port--failed')}
      isConnectable={connectable}
      isConnectableEnd={false}
      data-exit={exitName(exit, words)}
    >
      <PortGlyph />
    </Handle>
  );
}

function Mark({ item }: { item: CanvasItem }) {
  const { words } = useCanvas();
  if (!item.mark || item.mark === 'unreached') return null;
  return (
    <Status className="nc-canvas__mark" appearance="text" state={MARK_STATE[item.mark]} stateLabel={false}>
      {item.markText ?? words[item.mark]}
    </Status>
  );
}

/** The app's own marks. The card's name says their labels, so they are not read twice. */
function Marks({ item }: { item: CanvasItem }) {
  if (!item.marks?.length) return null;
  return (
    <span className="nc-canvas__notes" aria-hidden="true">
      {item.marks.map((mark, at) => {
        const text = mark.text ?? (mark.icon ? undefined : mark.label);
        return (
          <span key={at} className={cx('nc-canvas__note', `nc-canvas__note--${mark.tone ?? 'plain'}`)} title={mark.label}>
            {mark.icon ? <span className="nc-canvas__noteicon">{mark.icon}</span> : null}
            {text ? <span className="nc-canvas__notetext">{text}</span> : null}
          </span>
        );
      })}
    </span>
  );
}

/** The named exits, a line each. */
function Lines({ exits }: { exits: CanvasExit[] }) {
  return (
    <>
      {exits.map((exit) => (
        <div key={exit.id} className={cx('nc-canvas__exit', exit.tone === 'failed' && 'nc-canvas__exit--failed')}>
          <span className="nc-canvas__exitname">{exit.label}</span>
          <Exit exit={exit} />
        </div>
      ))}
    </>
  );
}

/** Where the exits lead and which keys there are, for a screen reader: read with the card. */
function Told({ id, leads }: { id: string; leads: string }) {
  const { uid, words, connectable } = useCanvas();
  const keys = connectable ? words.keys : words.readKeys;
  return (
    <span className="nc-sr-only" id={`${uid}-told-${keyOf(id)}`}>
      {leads ? `${leads}. ${keys}` : keys}
    </span>
  );
}

const stateClasses = (item: CanvasItem) =>
  cx(
    item.selected && 'is-selected',
    item.mark && `is-${item.mark}`,
    (item.dimmed || item.mark === 'unreached') && 'is-dimmed',
  );

export const CardNode = React.memo(function CardNode({ data }: NodeProps<CardNodeType>) {
  const { card, leads } = data;
  const head = card.exits?.find((e) => e.label === undefined);
  const lines = card.exits?.filter((e) => e.label !== undefined) ?? [];
  return (
    <div className={cx('nc-canvas__card', card.accent && 'nc-canvas__card--accent', stateClasses(card))}>
      {card.entry === false ? null : <Entry />}
      {head ? <Exit exit={head} head /> : null}
      {/* before the content: they float at the end of the first line, which makes way for them. */}
      <Mark item={card} />
      <Marks item={card} />
      <div className="nc-canvas__content">{card.content}</div>
      <Lines exits={lines} />
      <Told id={card.id} leads={leads} />
    </div>
  );
});

export const FrameNode = React.memo(function FrameNode({ data }: NodeProps<FrameNodeType>) {
  const { frame, leads, size } = data;
  const head = frame.exits?.find((e) => e.label === undefined);
  const lines = frame.exits?.filter((e) => e.label !== undefined) ?? [];
  return (
    <div className={cx('nc-canvas__frame', stateClasses(frame))} style={{ width: size.width, height: size.height }}>
      {frame.entry === false ? null : <Entry />}
      {head ? <Exit exit={head} head /> : null}
      <div className="nc-canvas__framehead">
        <div className="nc-canvas__content">{frame.head}</div>
        {frame.tools ? <div className="nc-canvas__frametools nc-canvas__still">{frame.tools}</div> : null}
        <Marks item={frame} />
        <Mark item={frame} />
      </div>
      {frame.captions?.map((caption) => (
        <span key={caption.id} className="nc-canvas__caption" style={{ left: caption.position.x, top: caption.position.y }}>
          {caption.text}
        </span>
      ))}
      {lines.length ? (
        <div className="nc-canvas__framefoot">
          <Lines exits={lines} />
        </div>
      ) : null}
      <Told id={frame.id} leads={leads} />
    </div>
  );
});

export const ConnectionEdge = React.memo(function ConnectionEdge(props: EdgeProps<ConnectionEdgeType>) {
  const { sourceX, sourceY, targetX, targetY, source, target, data, selected } = props;
  const from = useInternalNode(source);
  const to = useInternalNode(target);
  if (!data) return null;
  const { connection, level, framed, over } = data;
  let lane = connection.lane === undefined ? undefined : connection.lane + level.y;
  // a way back goes around its ends.
  if (lane === undefined && leadsBack(sourceX, targetX)) {
    const end = (node: typeof from, y: number) => ({
      y: node?.internals.positionAbsolute.y ?? y,
      height: node?.measured.height ?? CARD_HEIGHT,
    });
    lane = backLane(end(from, sourceY), end(to, targetY), framed ? level.y + FRAME_HEAD + 6 : undefined);
  }
  const line = connectionPath(sourceX, sourceY, targetX, targetY, lane);
  return (
    <g
      className={cx(
        'nc-canvas__wire',
        connection.tone === 'failed' && 'nc-canvas__wire--failed',
        connection.taken && 'is-taken',
        connection.dimmed && 'is-dimmed',
        (selected || over) && 'is-selected',
      )}
      data-nc-connection={connection.id}
    >
      <path className="nc-canvas__line" d={line} />
      <path className="nc-canvas__tip" d={tipPath(targetX, targetY)} />
      {/* wider than the line: what a press or a drop meets. */}
      <path className="nc-canvas__hit" d={line} />
    </g>
  );
});

/** "{exit}: {target}" for each connection that starts here, in the order of the exits. */
export function leadsOf(
  item: CanvasItem,
  connections: readonly CanvasConnection[],
  items: ReadonlyMap<string, CanvasItem>,
  words: CanvasWords,
): string {
  return (item.exits ?? [])
    .flatMap((exit) =>
      connections
        .filter((c) => c.from === item.id && c.exit === exit.id && items.has(c.to))
        .map((c) => fill(words.leads, { exit: exitName(exit, words), target: (items.get(c.to) as CanvasItem).label })),
    )
    .join(', ');
}
