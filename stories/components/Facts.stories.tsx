import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button, DateCell, Facts, type Fact, type FactsProps, Status } from '../../src';

const NOW = new Date('2026-10-17T12:00:00Z');

/** what is known about one volume: each fact a name and one value. */
const VOLUME: Fact[] = [
  { name: 'status', value: <Status state="success">healthy</Status> },
  { name: 'size', value: '2.2 TB' },
  { name: 'used', value: '1.4 TB' },
  { name: 'free', value: '0.8 TB' },
  { name: 'disks', value: 4 },
  { name: 'checked', value: <DateCell value="2026-10-12T20:00:00Z" now={NOW} relative={false} /> },
];

const meta: Meta<FactsProps> = {
  title: 'Components/data display/facts',
  component: Facts,
  args: {
    items: VOLUME,
    layout: 'beside',
    columns: 1,
  },
  argTypes: {
    items: { control: false },
    layout: { control: 'inline-radio', options: ['beside', 'above'] },
    columns: { control: 'inline-radio', options: [1, 2, 3] },
  },
  parameters: {
    // the list fills its place, as a table does.
    layout: 'padded',
    docs: {
      description: {
        component:
          'What is known about one thing, outside a table: a list of names and their values, one fact a pair.',
      },
    },
  },
};
export default meta;

type Story = StoryObj<FactsProps>;

export const Playground: Story = {};

export const Volume: Story = {
  name: 'names beside values',
  render: () => <Facts aria-label="volume 2" items={VOLUME} />,
};

export const SideBySide: Story = {
  name: 'facts side by side',
  render: () => <Facts aria-label="volume 2" items={VOLUME} columns={3} />,
};

export const Above: Story = {
  name: 'names above values',
  render: () => <Facts aria-label="volume 2" items={VOLUME} layout="above" columns={3} />,
};

export const StatusAndCounts: Story = {
  name: 'a status and its counts',
  parameters: {
    docs: {
      description: {
        story: 'The status is one value. Each count is a fact of its own beside it, never a part of the status.',
      },
    },
  },
  render: () => (
    <Facts
      aria-label="last run"
      columns={2}
      items={[
        { name: 'status', value: <Status state="error">failed</Status> },
        { name: 'started', value: <DateCell value="2026-10-17T09:12:00Z" now={NOW} relative={false} /> },
        { name: 'checked', value: '4,826' },
        { name: 'passed', value: '4,545' },
        { name: 'failed', value: 281 },
        { name: 'retries', value: 2 },
      ]}
    />
  ),
};

export const EmptyValues: Story = {
  name: 'a fact without a value',
  render: () => (
    <Facts
      aria-label="volume 3"
      items={[
        { name: 'status', value: <Status>not checked</Status> },
        { name: 'size', value: '2.2 TB' },
        { name: 'used', value: null },
        { name: 'checked', value: null },
      ]}
    />
  ),
};

export const InARow: Story = {
  name: 'in a row beside something else',
  parameters: {
    docs: {
      description: {
        story: 'A row sizes its parts by what is in them, and a list of facts has no width from what is in it. Say how much of the row it takes, here all that the button leaves; left alone it is 256px wide.',
      },
    },
  },
  render: () => (
    <div style={{ display: 'flex', alignItems: 'start', gap: 'var(--s-5)' }}>
      <Facts aria-label="volume 2" items={VOLUME.slice(0, 3)} style={{ flex: 1 }} />
      <Button>check now</Button>
    </div>
  ),
};

export const Narrow: Story = {
  name: 'in a narrow place',
  parameters: {
    docs: {
      description: {
        story: 'Side by side where there is room; one fact a line at 384px or less; the name above its value at 224px or less.',
      },
    },
  },
  render: () => (
    <div style={{ display: 'grid', gap: 'var(--s-5)' }}>
      {[520, 320, 200].map((width) => (
        <div key={width} style={{ width, border: '1px dashed var(--border-2)', padding: 'var(--s-3)' }}>
          <Facts aria-label={`volume 2 at ${width}`} items={VOLUME} columns={3} />
        </div>
      ))}
    </div>
  ),
};

export const LongName: Story = {
  name: 'with a long name',
  parameters: {
    docs: {
      description: {
        story: 'A name takes at most two fifths of the list and wraps where it is longer; the values keep the rest and stay readable.',
      },
    },
  },
  render: () => (
    <div style={{ width: 300, border: '1px dashed var(--border-2)', padding: 'var(--s-3)' }}>
      <Facts
        aria-label="volume 2, long name"
        items={[
          { name: 'a name that is rather long for a fact', value: '2.2 TB' },
          ...VOLUME.slice(1, 3),
        ]}
      />
    </div>
  ),
};

export const LongNamesInColumns: Story = {
  name: 'with a long name in every pair, in columns',
  parameters: {
    docs: {
      description: {
        story: 'With several columns a name takes at most two fifths of its own pair\'s share of the list, so every value keeps more than half of its pair.',
      },
    },
  },
  render: () => (
    <div style={{ display: 'grid', gap: 'var(--s-5)' }}>
      <div style={{ width: 560, border: '1px dashed var(--border-2)', padding: 'var(--s-3)' }} data-case="three-560">
        <Facts
          aria-label="three columns, long names"
          columns={3}
          items={[
            { name: 'a name that is rather long for a fact', value: '2.2 TB' },
            { name: 'another name that is rather long too', value: '1.4 TB' },
            { name: 'a third name that is rather long as well', value: '0.8 TB' },
          ]}
        />
      </div>
      <div style={{ width: 400, border: '1px dashed var(--border-2)', padding: 'var(--s-3)' }} data-case="two-400">
        <Facts
          aria-label="two columns, long names"
          columns={2}
          items={[
            { name: 'a name that is rather long for a fact', value: '2.2 TB' },
            { name: 'another name that is rather long too', value: '1.4 TB' },
          ]}
        />
      </div>
    </div>
  ),
};
