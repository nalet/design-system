import * as stories from '@stories/components/Canvas.stories';
import { compose } from './site';

export const { Playground, States, Marks, Exits,Connections, Frames, WhatHappened, ReadOnly, Empty, OnTouch } = compose(stories);
