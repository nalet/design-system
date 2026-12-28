import type { Meta, StoryObj } from '@storybook/react-vite';
import { useRef, useState } from 'react';
import { Hash, MessageCircle, MessageSquare, Phone, TriangleAlert, Voicemail, X } from 'lucide-react';
import { Button, EmptyState, IconButton, Language } from '../../src';
import {
  applyCanvasChanges,
  Canvas,
  CANVAS_DRAG_TYPE,
  CanvasText,
  type CanvasCard,
  type CanvasConnection,
  type CanvasDrop,
  type CanvasFrame,
  type CanvasHandle,
  type CanvasItemMark,
  type CanvasProps,
} from '../../src/patterns/Canvas';
import '../../src/patterns/Canvas/canvas.css';

// the drawing every story starts from: what a phone line does with a call.

const text = (icon: React.ReactNode, kind: string, title: string, detail?: string) => (
  <CanvasText icon={icon} kind={kind} title={title} detail={detail} />
);
const hash = <Hash />;
const message = <MessageSquare />;
const phone = <Phone />;
const tape = <Voicemail />;

interface Drawing {
  cards: CanvasCard[];
  frames: CanvasFrame[];
  connections: CanvasConnection[];
}

const phoneLine: Drawing = {
  cards: [
    {
      id: 'greeting',
      label: 'welcome',
      position: { x: 0, y: 72 },
      accent: true,
      exits: [{ id: 'on' }],
      content: text(message, 'greeting', 'welcome', 'plays 8 s'),
    },
    {
      id: 'menu',
      label: 'press a key',
      position: { x: 234, y: 72 },
      exits: [
        { id: 'one', label: '1 hours' },
        { id: 'two', label: '2 a person' },
        { id: 'none', label: 'no key', tone: 'failed' },
      ],
      content: text(hash, 'menu', 'press a key', 'waits 5 s'),
    },
    { id: 'hours', label: 'opening hours', position: { x: 486, y: 0 }, exits: [{ id: 'on' }], content:text(message, 'message', 'opening hours', 'plays 12 s') },
    { id: 'ring', label: 'ring the desk', position: { x: 16, y: 48 }, frame: 'desk', exits: [{ id: 'on' }], content: text(phone, 'phone', 'ring the desk', '30 s') },
    { id: 'hand', label: 'hand over', position: { x: 232, y: 48 }, frame: 'desk', content: text(phone, 'phone', 'hand over', 'to whoever answers') },
    { id: 'voicemail', label: 'voicemail', position: { x: 954, y: 190 }, content: text(tape, 'recording', 'voicemail', '2 min at most') },
  ],
  frames: [
    {
      id: 'desk',
      label: 'front desk',
      position: { x: 486, y: 144 },
      size: { width: 416, height: 160 },
      head: <CanvasText inline icon={phone} kind="group" title="front desk" detail="weekdays" />,
      exits: [{ id: 'missed', label: 'no answer', tone: 'failed' }],
    },
  ],
  connections: [
    { id: 'greeting:on', from: 'greeting', exit: 'on', to: 'menu' },
    { id: 'menu:one', from: 'menu', exit: 'one', to: 'hours' },
    { id: 'menu:two', from: 'menu', exit: 'two', to: 'desk' },
    { id: 'menu:none', from: 'menu', exit: 'none', to: 'greeting', tone: 'failed' },
    { id: 'ring:on', from: 'ring', exit: 'on', to: 'hand' },
    { id: 'desk:missed', from: 'desk', exit: 'missed', to: 'voicemail', tone: 'failed' },
  ],
};

/** A canvas needs a place with a height: it fills what it is given. */
function Place({ height = '32rem', children }: { height?: string; children: React.ReactNode }) {
  return <div style={{ width: '100%', minWidth: 'min(20rem, 90vw)', height }}>{children}</div>;
}

/** A canvas whose owner is this component: it keeps the drawing and applies every change. */
function Held({ start = phoneLine, ...props }: Partial<CanvasProps> & { start?: Drawing }) {
  const [drawing, setDrawing] = useState(start);
  return <Canvas label="phone menu" {...drawing} onChange={(changes) => setDrawing((d) => applyCanvasChanges(d, changes))} {...props} />;
}

const meta: Meta<CanvasProps> = {
  title: 'Components/data display/canvas',
  component: Canvas,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Cards, frames and the connections between their exits, on a ground a person arranges with a mouse, a finger or the keys. It keeps nothing of the drawing: every change goes to its owner. An entry of its own, `@nalet/design-system/canvas`, with its own stylesheet, `@nalet/design-system/canvas.css`.',
      },
      story: { inline: true },
    },
  },
  argTypes: {
    cards: { control: false },
    frames: { control: false },
    connections: { control: false },
    onChange: { control: false },
    onOpen: { control: false },
    onAdd: { control: false },
    onDrop: { control: false },
    onOpenEnd: { control: false },
    canConnect: { control: false },
    tools: { control: false },
    empty: { control: false },
    words: { control: false },
    style: { control: false },
    readOnly: { control: 'boolean' },
    overview: { control: 'boolean' },
    label: { control: 'text' },
  },
};
export default meta;

type Story = StoryObj<CanvasProps>;

let made = 0;
const newCard = (x: number, y: number, frame?: string): CanvasCard => {
  made += 1;
  const title = `message ${made}`;
  return { id: `new-${made}`, label: title, position: { x, y }, frame, exits: [{ id: 'on' }], content: text(message, 'message', title, 'silent') };
};

function Arrange(args: Partial<CanvasProps>) {
  const [drawing, setDrawing] = useState(phoneLine);
  const [opened, setOpened] = useState('');
  const canvas = useRef<CanvasHandle>(null);

  /** Adds a card at a place, and a connection to it from an exit where one is named. */
  const add = (card: CanvasCard, from?: { from: string; exit: string }) => {
    setDrawing((d) => {
      const with_ = { ...d, cards: [...d.cards, card] };
      return from ? applyCanvasChanges(with_, [{ type: 'connect', ...from, to: card.id }]) : with_;
    });
  };
  const onDrop = ({ position, frame, connection }: CanvasDrop) => {
    const card = newCard(position.x - 84, position.y - 30, frame);
    const line = drawing.connections.find((c) => c.id === connection);
    add(card, line);
    // on a connection: the new card takes its place in it.
    if (line) setDrawing((d) => applyCanvasChanges(d, [{ type: 'connect', from: card.id, exit: 'on', to: line.to }]));
  };
  const addAfter = (after: string) => {
    const at = [...drawing.cards, ...drawing.frames].find((c) => c.id === after)!;
    const card = newCard(at.position.x + 40, at.position.y + 90, at.frame);
    add(card, at.exits?.length ? { from: at.id, exit: at.exits[0].id } : undefined);
  };

  return (
    <div style={{ display: 'grid', gap: 'var(--s-3)', width: '100%' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-3)', alignItems: 'center' }}>
        <Button
          size="sm"
          draggable
          onDragStart={(e) => e.dataTransfer.setData(CANVAS_DRAG_TYPE, 'message')}
          onClick={() => add(newCard(0, 280))}
          leading={<MessageSquare size={14} aria-hidden="true" />}
        >
          add message
        </Button>
        <span style={{ fontFamily: 'var(--ff-mono)', fontSize: '0.75rem', color: 'var(--fg-muted)' }}>opened → {opened || 'none'}</span>
      </div>
      <Place>
        <Canvas
          ref={canvas}
          {...args}
          label="phone menu"
          {...drawing}
          onChange={(changes) => setDrawing((d) => applyCanvasChanges(d, changes))}
          onDrop={onDrop}
          onOpenEnd={({ from, exit, position, frame }) => add(newCard(position.x, position.y - 30, frame), { from, exit })}
          onAdd={addAfter}
          onOpen={setOpened}
        />
      </Place>
    </div>
  );
}

export const Playground: Story = {
  render: (args) => <Arrange {...args} />,
};

export const States: Story = {
  render: () => {
    const card = (id: string, x: number, y: number, more: Partial<CanvasCard>): CanvasCard => ({
      id,
      label: id,
      position: { x, y },
      exits: [{ id: 'on' }],
      content: text(message, 'message', id, 'plays 8 s'),
      ...more,
    });
    return (
      <Place height="24rem">
        <Held
          overview={false}
          label="card states"
          start={{
            cards: [
              card('at rest', 0, 0, {}),
              card('accent', 210, 0, { accent: true }),
              card('selected', 420, 0, { selected: true }),
              card('dimmed', 630, 0, { dimmed: true }),
              card('done', 0, 110, { mark: 'done', markText: '8 s' }),
              card('failed', 210, 110, { mark: 'failed', markText: '2 s' }),
              card('running', 420, 110, { mark: 'running' }),
              card('waiting', 630, 110, { mark: 'waiting' }),
              card('not reached', 0, 220, { mark: 'unreached' }),
              card('failed, selected', 210, 220, { mark: 'failed', selected: true }),
            ],
            frames: [],
            connections: [],
          }}
        />
      </Place>
    );
  },
};

export const Marks: Story = {
  name: 'marks of the product’s own',
  render: () => {
    const remark: CanvasItemMark = { label: 'remark', icon: <MessageCircle /> };
    const card = (id: string, x: number, y: number, more: Partial<CanvasCard>): CanvasCard => ({
      id,
      label: id,
      position: { x, y },
      exits: [{ id: 'on' }],
      content: text(message, 'message', id, 'plays 8 s'),
      ...more,
    });
    return (
      <Place height="17rem">
        <Held
          overview={false}
          label="cards with marks"
          start={{
            cards: [
              card('problem', 0, 0, { marks: [{ label: 'not offered', tone: 'error', icon: <TriangleAlert /> }] }),
              card('with a remark', 210, 0, { marks: [remark] }),
              card('several', 420, 0, { mark: 'done', markText: '8 s', marks: [{ label: '2 problems', tone: 'error', icon: <TriangleAlert />, text: '2' }, remark] }),
              card('added', 0, 120, { marks: [{ label: 'new', tone: 'success' }] }),
              card('edited', 210, 120, { marks: [{ label: 'changed', tone: 'warning' }] }),
              card('removed', 420, 120, { dimmed: true, marks: [{ label: 'gone', tone: 'error' }] }),
            ],
            frames: [],
            connections: [],
          }}
        />
      </Place>
    );
  },
};

export const Exits: Story = {
  name: 'entry and exits',
  render: () => {
    const named = [
      { id: 'yes', label: 'open' },
      { id: 'no', label: 'closed', tone: 'failed' as const },
    ];
    const card = (id: string, x: number, more: Partial<CanvasCard>): CanvasCard => ({
      id,
      label: id,
      position: { x, y: 0 },
      content: text(hash, 'card', id),
      ...more,
    });
    return (
      <Place height="14rem">
        <Held
          overview={false}
          label="cards and their exits"
          start={{
            cards: [
              card('unnamed exit', 0, { exits: [{ id: 'on' }] }),
              card('named exits', 210, { exits: named }),
              card('both', 420, { exits: [{ id: 'on' }, ...named] }),
              card('no exit', 630, {}),
              card('no entry', 840, { entry: false, exits: [{ id: 'on' }] }),
            ],
            frames: [],
            connections: [],
          }}
        />
      </Place>
    );
  },
};

export const Connections: Story = {
  render: () => {
    const card = (id: string, x: number, y: number): CanvasCard => ({
      id,
      label: id,
      position: { x, y },
      width: 120,
      exits: [{ id: 'on' }],
      content: text(undefined, 'card', id),
    });
    const names = ['plain', 'failed', 'selected', 'taken', 'dimmed', 'back'];
    return (
      <Place height="30rem">
        <Held
          overview={false}
          label="connections"
          start={{
            cards: names.flatMap((name, i) => [card(`${name} from`, name === 'back' ? 240 : 0, i * 76), card(`${name} to`, name === 'back' ? 0 : 240, i * 76 + (name === 'back' ? 20 : 0))]),
            frames: [],
            connections: names.map((name) => ({
              id: name,
              from: `${name} from`,
              exit: 'on',
              to: `${name} to`,
              tone: name === 'failed' ? 'failed' : undefined,
              selected: name === 'selected',
              taken: name === 'taken',
              dimmed: name === 'dimmed',
            })),
          }}
        />
      </Place>
    );
  },
};

export const Frames: Story = {
  render: () => (
    <Place height="24rem">
      <Held
        overview={false}
        label="a frame"
        start={{
          cards: [
            { id: 'ring', label: 'ring the desk', position: { x: 16, y: 58 }, frame: 'both', exits: [{ id: 'on' }], content: text(phone, 'phone', 'ring the desk', '30 s') },
            { id: 'music', label: 'hold music', position: { x: 16, y: 158 }, frame: 'both', exits: [{ id: 'on' }], content: text(message, 'message', 'hold music', 'loops') },
            { id: 'after', label: 'thank you', position: { x: 340, y: 60 }, content: text(message, 'message', 'thank you', '3 s') },
          ],
          frames: [
            {
              id: 'both',
              label: 'at the same time',
              position: { x: 0, y: 0 },
              size: { width: 240, height: 250 },
              head: <CanvasText inline kind="group" title="at the same time" />,
              tools: <IconButton size="sm" variant="ghost" label="remove the group"><X size={14} aria-hidden="true" /></IconButton>,
              captions: [
                { id: 'a', text: 'for the caller', position: { x: 16, y: 40 } },
                { id: 'b', text: 'for the desk', position: { x: 16, y: 140 } },
              ],
              exits: [
                { id: 'on' },
                { id: 'no', label: 'no answer', tone: 'failed' },
              ],
            },
          ],
          connections: [{ id: 'both:on', from: 'both', exit: 'on', to: 'after' }],
        }}
      />
    </Place>
  ),
};

const taken: Drawing = {
  cards: phoneLine.cards.map((c) => {
    const marks: Record<string, Partial<CanvasCard>> = {
      greeting: { mark: 'done', markText: '8 s' },
      menu: { mark: 'done', markText: '2 s' },
      ring: { mark: 'failed', markText: '30 s' },
      voicemail: { mark: 'running' },
    };
    return { ...c, ...(marks[c.id] ?? { mark: 'unreached' }) };
  }),
  frames: phoneLine.frames.map((f) => ({ ...f, mark: 'failed' })),
  connections: phoneLine.connections.map((c) => (['greeting:on', 'menu:two', 'desk:missed'].includes(c.id) ? { ...c, taken: true } : { ...c, dimmed: true })),
};

export const WhatHappened: Story = {
  name: 'what happened, drawn on it',
  render: () => (
    <Place>
      <Held start={taken} readOnly label="one call" />
    </Place>
  ),
};

export const ReadOnly: Story = {
  name: 'read only',
  render: () => (
    <Place>
      <Canvas label="phone menu" {...phoneLine} />
    </Place>
  ),
};

export const Empty: Story = {
  render: () => (
    <Place height="20rem">
      <Held
        label="an empty phone menu"
        start={{ cards: [], frames: [], connections: [] }}
        empty={<EmptyState title="no card" description="Drag a card here, or add one." />}
      />
    </Place>
  ),
};

export const German: Story = {
  name: 'in German',
  render: () => (
    <Language lang="de">
      <Place>
        <Held label="telefonmenü" start={taken} readOnly />
      </Place>
    </Language>
  ),
};

export const OnTouch: Story = {
  name: 'on a touch screen',
  render: () => (
    <div data-nc-screen="touch">
      <Place>
        <Held />
      </Place>
    </div>
  ),
};
