import type { Meta, StoryObj } from '@storybook/react-vite';
import { DataTable, Stack, Table, Text, TextLink, type TextLinkProps } from '../../src';

const meta: Meta<TextLinkProps> = {
  title: 'Components/navigation/text link',
  component: TextLink,
  args: { href: 'https://example.com/report', children: 'the report' },
  argTypes: {
    href: { control: 'text' },
    children: { control: 'text' },
  },
  parameters: {
    docs: {
      description: {
        component:
          'A link in running text, in a list or in a table: the link blue, an underline, the text colour on hover and the focus ring on keyboard focus. The class is `nc-link`.',
      },
    },
  },
};
export default meta;

type Story = StoryObj<TextLinkProps>;

export const Playground: Story = {};

export const InText: Story = {
  name: 'in a sentence',
  render: () => (
    <Text as="p" variant="body">
      Read <TextLink href="https://example.com/report">the report</TextLink> before the review, or open{' '}
      <TextLink href="https://example.com/notes">the notes</TextLink>.
    </Text>
  ),
};

/** a link made by a page's router: it carries the class itself. */
export const OwnLink: Story = {
  name: 'a router’s link takes the class',
  render: () => {
    // stands for a router's link component: it renders an anchor and takes a className.
    const RouterLink = ({ className, children }: { className?: string; children: React.ReactNode }) => (
      <a className={className} href="https://example.com/volumes">
        {children}
      </a>
    );
    return (
      <Text as="p" variant="body">
        Go to <RouterLink className="nc-link">the volumes</RouterLink>.
      </Text>
    );
  },
};

interface Volume {
  id: string;
  name: string;
  owner: string;
}
const VOLUMES: Volume[] = [
  { id: 'v1', name: 'volume-1', owner: 'team a' },
  { id: 'v2', name: 'volume-2', owner: 'team b' },
];

const column = { display: 'grid', gap: 'var(--s-6)', width: 420 } as const;

export const SameEverywhere: Story = {
  name: 'in a plain table, a data table and outside a table',
  parameters: {
    docs: {
      description: {
        story:
          'The same link three times: a plain link in a plain table’s cell, a plain link in a data table’s cell and a `TextLink` outside a table. The three have the same colours, underline and focus ring.',
      },
    },
  },
  render: () => (
    <div style={column}>
      <div data-place="plain-table">
        <Table<Volume>
          aria-label="volumes in a plain table"
          rows={VOLUMES}
          rowKey={(r) => r.id}
          columns={[
            { key: 'name', header: 'volume', render: (r) => <a href={`https://example.com/${r.id}`}>{r.name}</a> },
            { key: 'owner', header: 'owner' },
          ]}
        />
      </div>
      <div data-place="data-table">
        <DataTable<Volume>
          aria-label="volumes in a data table"
          stickyHeader={false}
          rows={VOLUMES}
          rowKey={(r) => r.id}
          columns={[
            { id: 'name', header: 'volume', cell: (r) => <a href={`https://example.com/${r.id}`}>{r.name}</a> },
            { id: 'owner', header: 'owner', cell: (r) => r.owner },
          ]}
        />
      </div>
      <Stack data-place="outside" direction="horizontal" gap={8}>
        <Text variant="muted">outside a table:</Text>
        <TextLink href="https://example.com/volume-1">volume-1</TextLink>
      </Stack>
    </div>
  ),
};
