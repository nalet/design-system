import type { Meta, StoryObj } from '@storybook/react-vite';
import { AppLayout, type AppLayoutProps } from '../../src';
import { AppScreen, FIRST, GROUPS, ViewPage, WITHOUT_SETUP, useWhere } from '../_data/app';

const meta: Meta<AppLayoutProps> = {
  title: 'Components/navigation/app layout',
  component: AppLayout,
  args: {
    app: 'downloads',
    groups: GROUPS,
    current: FIRST,
    inside: false,
    defaultMenuOpen: false,
  },
  argTypes: {
    app: { control: 'text' },
    // the views hold icons, which the controls can't edit.
    groups: { control: false },
    current: { control: 'text' },
    inside: { control: 'boolean' },
    navLabel: { control: 'text' },
    defaultMenuOpen: { control: 'boolean' },
    onNavigate: { control: false },
    onMenuOpenChange: { control: false },
    children: { control: false },
  },
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          "The frame of an app under the top bar: the side navigation down the left and the app's content beside it, each scrolling by itself. It measures its own width: wide, the list shows its names; narrower, it shrinks to its icons; as narrow as a phone, the views open as a menu from the app's name.",
      },
    },
  },
};
export default meta;

type Story = StoryObj<AppLayoutProps>;

// a downloads app in the portal: the top bar, and under it the app's frame.
// narrow the window, and the list shrinks to its icons, then moves behind the app's name.
export const Playground: Story = {
  render: function AppUnderTheTopBar(args) {
    const where = useWhere(args.current, args.groups);
    return (
      // high enough that the views, opened in a narrow window, end inside the screen.
      <AppScreen height="38rem">
        <AppLayout {...args} current={where.current} onNavigate={where.onNavigate}>
          <ViewPage title={where.title} />
        </AppLayout>
      </AppScreen>
    );
  },
};

// a layout 896 wide, whatever room the page has: the list with its names.
export const Wide: Story = {
  name: 'a wide layout',
  render: function AppInAWideLayout() {
    const where = useWhere(FIRST);
    return (
      <AppScreen width="56rem" pinned>
        <AppLayout app="downloads" groups={GROUPS} current={where.current} onNavigate={where.onNavigate}>
          <ViewPage title={where.title} />
        </AppLayout>
      </AppScreen>
    );
  },
};

// someone who may not change the app's setup: the app leaves the group out.
export const WithoutSetup: Story = {
  name: 'without the setup group',
  render: function AppWithoutSetup() {
    const where = useWhere(FIRST, WITHOUT_SETUP);
    return (
      <AppScreen height="26rem">
        <AppLayout app="downloads" groups={WITHOUT_SETUP} current={where.current} onNavigate={where.onNavigate}>
          <ViewPage title={where.title} rows={8} />
        </AppLayout>
      </AppScreen>
    );
  },
};

// a layout 800 wide at the most, under 840: the list is shrunk to its icons.
export const Shrunk: Story = {
  name: 'a medium-sized layout',
  render: function AppInAMediumSizedLayout() {
    const where = useWhere(FIRST);
    return (
      <AppScreen width="800px" height="30rem">
        <AppLayout app="downloads" groups={GROUPS} current={where.current} onNavigate={where.onNavigate}>
          <ViewPage title={where.title} rows={10} />
        </AppLayout>
      </AppScreen>
    );
  },
};

// a layout 390 wide at the most, a phone held upright: no list down the side. the button
// under the top bar names the app and the view, and opens the views. a view needs
// attention here, so the button shows the list's mark too.
export const OnAPhone: Story = {
  name: 'on a phone',
  render: function AppOnAPhone() {
    const where = useWhere(FIRST);
    return (
      <AppScreen width="390px" height="46rem" screen="touch">
        <AppLayout app="downloads" groups={GROUPS} current={where.current} onNavigate={where.onNavigate}>
          <ViewPage title={where.title} rows={12} />
        </AppLayout>
      </AppScreen>
    );
  },
};

// the same phone with the views open, as the button opens them.
export const MenuOpen: Story = {
  name: 'on a phone, the views open',
  render: function AppOnAPhoneWithTheViewsOpen() {
    const where = useWhere(FIRST);
    return (
      <AppScreen width="390px" height="46rem" screen="touch">
        <AppLayout app="downloads" groups={GROUPS} current={where.current} onNavigate={where.onNavigate} defaultMenuOpen>
          <ViewPage title={where.title} rows={12} />
        </AppLayout>
      </AppScreen>
    );
  },
};

// a tablet held upright, a screen made for touch, 768 wide at the most: the shrunk list, each view 48 by 48.
export const OnATouchScreen: Story = {
  name: 'on a touch screen',
  render: function AppOnATouchScreen() {
    const where = useWhere(FIRST);
    return (
      <AppScreen width="768px" height="42rem" screen="touch">
        <AppLayout app="downloads" groups={GROUPS} current={where.current} onNavigate={where.onNavigate}>
          <ViewPage title={where.title} />
        </AppLayout>
      </AppScreen>
    );
  },
};
