import type { Meta, StoryObj } from '@storybook/react-vite';
import { SpacesBar, type SpacesBarProps } from '../../src';
import { FIVE, HomeScreen, SPACES, TWO, useHome } from '../_data/spaces';

const meta: Meta<SpacesBarProps> = {
  title: 'Components/navigation/spaces bar',
  component: SpacesBar,
  args: {
    spaces: SPACES,
    current: '?space=apps',
  },
  argTypes: {
    spaces: { control: 'object' },
    current: { control: 'text' },
    label: { control: 'text' },
    onNavigate: { control: false },
  },
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          "The spaces of a portal's home page as words in a bar under the top bar. Each space is a link to its own address; the current one is brighter, with a blue line under it. With fewer than two spaces it renders nothing.",
      },
    },
  },
};
export default meta;

type Story = StoryObj<SpacesBarProps>;

// a home page in three spaces: the bar right under the top bar. type in the
// search, and no space is current until it is cleared.
export const Playground: Story = {
  render: function SpacesBarOnTheHomePage(args) {
    const home = useHome(args.current);
    return (
      <HomeScreen home={home} spaces={args.spaces} bar={<SpacesBar {...args} current={home.current} onNavigate={home.onNavigate} />} />
    );
  },
};

// someone who looks after the content may open two spaces: the bar lists those two.
export const TwoSpaces: Story = {
  name: 'two spaces',
  render: function SpacesBarWithTwoSpaces() {
    const home = useHome('?space=apps');
    return <HomeScreen home={home} spaces={TWO} bar={<SpacesBar spaces={TWO} current={home.current} onNavigate={home.onNavigate} />} />;
  },
};

// five spaces, the most a bar holds.
export const FiveSpaces: Story = {
  name: 'five spaces',
  render: function SpacesBarWithFiveSpaces() {
    const home = useHome('?space=manage');
    return <HomeScreen home={home} spaces={FIVE} bar={<SpacesBar spaces={FIVE} current={home.current} onNavigate={home.onNavigate} />} />;
  },
};

// a bar under 600 wide: each of the five spaces takes an equal share of it.
export const Narrow: Story = {
  name: 'a narrow bar',
  render: function NarrowSpacesBar() {
    const home = useHome('?space=apps');
    return (
      <HomeScreen
        home={home}
        spaces={FIVE}
        width="390px"
        bar={<SpacesBar spaces={FIVE} current={home.current} onNavigate={home.onNavigate} />}
      />
    );
  },
};

// a phone held upright, a screen made for touch: the spaces share the width, each 48 high.
export const OnATouchScreen: Story = {
  name: 'on a touch screen',
  render: function SpacesBarOnATouchScreen() {
    const home = useHome('?space=apps');
    return (
      <HomeScreen
        home={home}
        spaces={SPACES}
        width="390px"
        screen="touch"
        bar={<SpacesBar spaces={SPACES} current={home.current} onNavigate={home.onNavigate} />}
      />
    );
  },
};

// the same phone held sideways: wider than the spaces need, so each is as wide as its name, and still 48 high.
export const OnAPhoneHeldSideways: Story = {
  name: 'on a phone held sideways',
  render: function SpacesBarOnAPhoneHeldSideways() {
    const home = useHome('?space=apps');
    return (
      <HomeScreen
        home={home}
        spaces={SPACES}
        width="844px"
        screen="touch"
        bar={<SpacesBar spaces={SPACES} current={home.current} onNavigate={home.onNavigate} />}
      />
    );
  },
};

// the top bar's search holds a word: the page shows tiles from every space, and no space is current.
export const NoneCurrent: Story = {
  name: 'no current space',
  render: function SpacesBarWhileSearching() {
    const home = useHome('?space=manage', 'log');
    return (
      <HomeScreen home={home} spaces={SPACES} bar={<SpacesBar spaces={SPACES} current={home.current} onNavigate={home.onNavigate} />} />
    );
  },
};
