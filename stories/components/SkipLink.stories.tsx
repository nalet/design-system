import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { FilterBar, Icon, SkipLink, type SkipLinkProps, Stack, Table, type TableColumn, Text, Toolbar } from '../../src';

const meta: Meta<SkipLinkProps> = {
  title: 'Components/navigation/skip link',
  component: SkipLink,
  args: { to: 'results', children: 'skip to results' },
  argTypes: {
    to: { control: 'text' },
    children: { control: 'text' },
  },
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'A link a page places before a long run of controls. Seen only while it has the focus; a press moves the focus to its target. Not drawn while the target is not on the page.',
      },
    },
  },
};
export default meta;

type Story = StoryObj<SkipLinkProps>;

interface Run {
  name: string;
  state: string;
  size: string;
}

const runs: Run[] = [
  { name: 'run-1543', state: 'done', size: '412 GB' },
  { name: 'run-1502', state: 'running', size: '38 GB' },
  { name: 'run-1388', state: 'failed', size: '0 GB' },
];

const columns: TableColumn<Run>[] = [
  { key: 'name', header: 'run' },
  { key: 'state', header: 'state' },
  { key: 'size', header: 'size', align: 'right' },
];

const noop = () => undefined;

/** a filter bar and a toolbar over a table: the page's own link goes straight to the table. */
function PageWithAFilterBar({ skip, ...link }: { skip: boolean } & Partial<SkipLinkProps>) {
  const [q, setQ] = useState('');
  const [state, setState] = useState('');
  const [kind, setKind] = useState('');
  return (
    <div style={{ position: 'relative', paddingBlockStart: 'var(--s-6)' }}>
      {skip ? (
        <SkipLink to="results" {...link}>
          {link.children ?? 'skip to results'}
        </SkipLink>
      ) : null}
      <Stack gap={16}>
        <FilterBar
          label="filter runs"
          search={{ value: q, onChange: setQ, placeholder: 'search runs', label: 'search runs' }}
          filters={[
            {
              type: 'select',
              id: 'state',
              label: 'state',
              value: state,
              onChange: setState,
              options: [
                { value: '', label: 'all' },
                { value: 'done', label: 'done' },
                { value: 'failed', label: 'failed' },
              ],
            },
            {
              type: 'select',
              id: 'kind',
              label: 'kind',
              value: kind,
              onChange: setKind,
              options: [
                { value: '', label: 'all' },
                { value: 'backup', label: 'backup' },
                { value: 'restore', label: 'restore' },
              ],
            },
          ]}
          onClearAll={() => {
            setQ('');
            setState('');
            setKind('');
          }}
          resultCount="3"
        />
        <Toolbar
          label="run actions"
          heading="runs"
          actions={[
            { id: 'start', label: 'start run', emphasized: true, icon: <Icon icon={Download} size={14} />, onSelect: noop },
            { id: 'refresh', label: 'refresh', icon: <Icon icon={RefreshCw} size={14} />, onSelect: noop },
            { id: 'export', label: 'export csv', onSelect: noop },
          ]}
        />
        <div id="results">
          <Table<Run> aria-label="runs" columns={columns} rows={runs} rowKey={(r) => r.name} />
        </div>
      </Stack>
    </div>
  );
}

// press tab once to see the link, then enter: the focus moves to the table.
export const Playground: Story = {
  render: (args) => <PageWithAFilterBar skip {...args} />,
};

export const AboveATable: Story = {
  name: 'a page with a filter bar and a toolbar above a table',
  render: () => <PageWithAFilterBar skip />,
};

export const WithoutTarget: Story = {
  name: 'target not on the page',
  render: () => (
    <div style={{ position: 'relative', paddingBlockStart: 'var(--s-6)' }}>
      <SkipLink to="nothing-here">skip to results</SkipLink>
      <Text variant="muted">Nothing on this page has the id “nothing-here”, so the link above is not drawn.</Text>
    </div>
  ),
};
