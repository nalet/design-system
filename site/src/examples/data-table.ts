import * as stories from '@stories/components/DataTable.stories';
import { compose } from './site';

export const { Playground, Sorting, Selection, Grouped, Growing, GrowingBroughtBack, PopIn, PopInEarlier, TwoWordStatus, RowDetails, LinksInCells, LongHeadersOnOneLine, LongHeadersWrapping, ThreeWordHeader, LongFirstWord, Loading, Empty } = compose(stories);
