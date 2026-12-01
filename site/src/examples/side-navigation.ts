import * as stories from '@stories/components/SideNav.stories';
import { compose } from './site';

export const { Playground, WithoutSetup, Shrunk, NoneCurrent, NeedsSetup, OnATouchScreen } = compose(stories);
