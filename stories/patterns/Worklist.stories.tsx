import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button, DataTable, Facts, Toaster, Worklist, type WorklistProps } from '../../src';
import { BacklogWorklist } from './BacklogWorklist';

const meta: Meta<WorklistProps> = {
  title: 'Patterns/worklist',
  component: Worklist,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'The page layout for the things that need doing: header, key-figure filter tabs, one banner, a filter bar, a toolbar with one emphasized action, and the table or its empty state.',
      },
    },
  },
  argTypes: {
    title: { control: false },
    subtitle: { control: false },
    tabs: { control: false },
    messages: { control: false },
    filterBar: { control: false },
    toolbar: { control: false },
    children: { control: false },
    headerInfo: { control: false },
    headerActions: { control: false },
  },
  decorators: [
    // one toaster per page: a docs page, or a page that embeds the story
    // (parameters.embedded, the guidelines site), mounts its own.
    (Story, context) => {
      const embedded = context.viewMode === 'docs' || !!context.parameters.embedded;
      return (
        <div style={{ padding: 'var(--s-5)', background: 'var(--bg)', boxSizing: 'border-box', minHeight: embedded ? undefined : '100vh' }}>
          <div style={{ maxWidth: 1180, margin: '0 auto' }}>
            <Story />
          </div>
          {embedded ? null : <Toaster />}
        </div>
      );
    },
  ],
};
export default meta;

type Story = StoryObj<WorklistProps>;

/** 2,644 made-up items across 120 invented series and 140 movies. */
export const FullExample: Story = {
  name: 'full example',
  render: () => <BacklogWorklist />,
};

export const NothingMissing: Story = {
  name: 'nothing missing',
  render: () => <BacklogWorklist variant="empty" />,
};

const HEADER_FACTS = [
  { name: 'items', value: 8 },
  { name: 'missing', value: 3 },
  { name: 'needs attention', value: 0 },
  { name: 'on their way', value: 2 },
  { name: 'last checked', value: '3h ago' },
  { name: 'sweep', value: 'search only' },
  { name: 'grabbing', value: 'off' },
  { name: 'holdings', value: 'known' },
];

export const FactsInTheHeader: Story = {
  name: 'facts in the header',
  render: () => (
    <Worklist
      title="missing"
      subtitle="Aired, monitored and not in the library"
      headerInfo={<Facts aria-label="state of the list" items={HEADER_FACTS} columns={3} />}
      headerActions={<Button size="sm">refresh</Button>}
    >
      <DataTable<{ id: string; name: string }>
        aria-label="missing items"
        columns={[{ id: 'name', header: 'name', cell: (r) => r.name }]}
        rows={[
          { id: 'a', name: 'item a' },
          { id: 'b', name: 'item b' },
        ]}
        rowKey={(r) => r.id}
      />
    </Worklist>
  ),
};

export const HoldingsUnknown: Story = {
  name: 'holdings unknown for everything',
  render: () => <BacklogWorklist variant="unknown" />,
};
