import { fireEvent, screen } from '@testing-library/react';

import ContentType from './ContentType';
import { renderPage } from '../../../testing/renderPage';
import { CT_ARTICLE, CT_EVENT_PART, CT_LESSON_PART, CT_MEAL, CT_SOURCE, CT_WOMEN_LESSON, FN_CONTENT_TYPE } from '../../../helpers/consts';
import { asideState, values } from '../testing';

const counts = { [CT_LESSON_PART]: 10, [CT_WOMEN_LESSON]: 2, [CT_EVENT_PART]: 3, [CT_MEAL]: 0, [CT_SOURCE]: 4, OTHER_TYPE: 1 };
const render = () => renderPage(<ContentType namespace="search" />, { preloadedState: asideState('search', FN_CONTENT_TYPE, counts) });

const group = key => screen.getByRole('checkbox', { name: `nav.sidebar.${key}` });
const item  = ct => screen.getByRole('checkbox', { name: `filters.content-types.${ct}` });

describe('ContentType filter', () => {
  it('groups types in a fixed order, with the group’s total; types of no group come last', () => {
    render();
    const names = screen.getAllByRole('checkbox').map(x => x.parentElement.textContent);
    expect(names).toEqual([
      'nav.sidebar.sources', `filters.content-types.${CT_SOURCE}`,
      'nav.sidebar.lessons', `filters.content-types.${CT_LESSON_PART}`, `filters.content-types.${CT_WOMEN_LESSON}`,
      'nav.sidebar.events', `filters.content-types.${CT_EVENT_PART}`, `filters.content-types.${CT_MEAL}`,
      'filters.content-types.OTHER_TYPE'
    ]);
    expect(screen.getByText('(12)')).toBeInTheDocument();
    expect(item(CT_MEAL)).toBeDisabled();
    // no publications came back: no group
    expect(screen.queryByRole('checkbox', { name: 'nav.sidebar.publications' })).not.toBeInTheDocument();
  });

  it('a group selects all its types; one type makes the group half-checked', () => {
    const { store } = render();

    fireEvent.click(group('lessons'));
    expect(values(store, 'search', FN_CONTENT_TYPE)).toEqual([CT_LESSON_PART, CT_WOMEN_LESSON]);
    expect(group('lessons')).toBeChecked();
    expect(group('lessons').indeterminate).toBe(false);

    fireEvent.click(item(CT_WOMEN_LESSON));
    expect(values(store, 'search', FN_CONTENT_TYPE)).toEqual([CT_LESSON_PART]);
    expect(group('lessons')).not.toBeChecked();
    expect(group('lessons').indeterminate).toBe(true);

    fireEvent.click(group('lessons'));
    expect(values(store, 'search', FN_CONTENT_TYPE)).toEqual([CT_LESSON_PART, CT_WOMEN_LESSON]);
    fireEvent.click(group('lessons'));
    expect(values(store, 'search', FN_CONTENT_TYPE)).toEqual([]);
  });

  it('types add to the selection one by one, also outside the groups', () => {
    const { store } = render();
    fireEvent.click(item(CT_EVENT_PART));
    fireEvent.click(item('OTHER_TYPE'));
    expect(values(store, 'search', FN_CONTENT_TYPE)).toEqual([CT_EVENT_PART, 'OTHER_TYPE']);
    expect(group('events').indeterminate).toBe(true);
  });

  it('a group leaves the other groups’ values alone', () => {
    const { store } = render();
    fireEvent.click(item(CT_EVENT_PART));
    fireEvent.click(item('OTHER_TYPE'));

    fireEvent.click(group('sources'));
    expect(values(store, 'search', FN_CONTENT_TYPE)).toEqual([CT_EVENT_PART, 'OTHER_TYPE', CT_SOURCE]);

    fireEvent.click(group('sources'));
    expect(values(store, 'search', FN_CONTENT_TYPE)).toEqual([CT_EVENT_PART, 'OTHER_TYPE']);
  });
});
