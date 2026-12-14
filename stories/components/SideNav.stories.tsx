import type { Meta, StoryObj } from '@storybook/react-vite';
import { SideNav, type SideNavProps } from '../../src';
import { AppScreen, Beside, FIRST, GROUPS, NEEDS_SETUP, ViewPage, WITHOUT_SETUP, useWhere } from '../_data/app';

const meta: Meta<SideNavProps> = {
  title: 'Components/navigation/side navigation',
  component: SideNav,
  args: {
    groups: GROUPS,
    current: FIRST,
    inside: false,
    shrunk: false,
  },
  argTypes: {
    // the views hold icons, which the controls can't edit.
    groups: { control: false },
    current: { control: 'text' },
    inside: { control: 'boolean' },
    shrunk: { control: 'boolean' },
    label: { control: 'text' },
    onNavigate: { control: false },
  },
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          "An app's views listed down the side, in groups. Each view is a link with its icon, its name and, where it helps, a number; the current one has a blue bar on the list's edge toward the content, a tinted row and heavier text. Shrunk, it shows the icons alone, and the current one is its blue icon and its bar. An `AppLayout` places it beside the app's content and shrinks it by its own width.",
      },
    },
  },
};
export default meta;

type Story = StoryObj<SideNavProps>;

// a downloads app under the top bar: its views in work, find and setup. 3
// things need attention, and 12 are on their way.
export const Playground: Story = {
  render: function SideNavUnderTheTopBar(args) {
    const where = useWhere(args.current, args.groups);
    return (
      <AppScreen>
        <Beside list={<SideNav {...args} current={where.current} onNavigate={where.onNavigate} />}>
          <ViewPage title={where.title} />
        </Beside>
      </AppScreen>
    );
  },
};

// someone who may not change the app's setup: the app leaves the group out.
export const WithoutSetup: Story = {
  name: 'without the setup group',
  render: function SideNavWithoutSetup() {
    const where = useWhere(FIRST, WITHOUT_SETUP);
    return (
      <AppScreen height="26rem">
        <Beside list={<SideNav groups={WITHOUT_SETUP} current={where.current} onNavigate={where.onNavigate} />}>
          <ViewPage title={where.title} rows={8} />
        </Beside>
      </AppScreen>
    );
  },
};

// shrunk to its icons: rest the pointer on one, or move to it with the keyboard, to read its name.
export const Shrunk: Story = {
  name: 'shrunk to its icons',
  render: function ShrunkSideNav() {
    const where = useWhere(FIRST);
    return (
      <AppScreen height="30rem">
        <Beside list={<SideNav groups={GROUPS} current={where.current} onNavigate={where.onNavigate} shrunk />}>
          <ViewPage title={where.title} rows={10} />
        </Beside>
      </AppScreen>
    );
  },
};

// a page that belongs to none of the views, such as the app's help: no view is current.
export const NoneCurrent: Story = {
  name: 'no current view',
  render: function SideNavWithoutACurrentView() {
    const where = useWhere(undefined);
    return (
      <AppScreen>
        <Beside list={<SideNav groups={GROUPS} current={where.current} onNavigate={where.onNavigate} />}>
          <ViewPage title={where.title} />
        </Beside>
      </AppScreen>
    );
  },
};

// the app can't work yet: two setup views still need setup, and carry the mark without a number.
export const NeedsSetup: Story = {
  name: 'views that need setup',
  render: function SideNavThatNeedsSetup() {
    const where = useWhere(FIRST, NEEDS_SETUP);
    return (
      <AppScreen>
        <Beside list={<SideNav groups={NEEDS_SETUP} current={where.current} onNavigate={where.onNavigate} />}>
          <ViewPage title={where.title} />
        </Beside>
      </AppScreen>
    );
  },
};

// a screen made for touch: every view is a row 48 high.
export const OnATouchScreen: Story = {
  name: 'on a touch screen',
  render: function SideNavOnATouchScreen() {
    const where = useWhere(FIRST);
    return (
      <AppScreen screen="touch" height="42rem">
        <Beside list={<SideNav groups={GROUPS} current={where.current} onNavigate={where.onNavigate} />}>
          <ViewPage title={where.title} />
        </Beside>
      </AppScreen>
    );
  },
};
