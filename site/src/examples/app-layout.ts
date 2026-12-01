import * as stories from '@stories/components/AppLayout.stories';
import { compose } from './site';

export const { Playground, Wide, WithoutSetup, Shrunk, OnAPhone, MenuOpen, OnATouchScreen } = compose(stories);
