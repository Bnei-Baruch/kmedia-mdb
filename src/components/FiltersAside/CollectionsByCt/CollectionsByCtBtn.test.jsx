import { fireEvent, screen, waitFor, within } from '@testing-library/react';

import CollectionsByCtBtn from './CollectionsByCtBtn';
import { renderPage } from '../../../testing/renderPage';
import { mockServer } from '../../../testing/server';
import { CT_CONGRESS, CT_FRIENDS_GATHERING, FN_COLLECTION_MULTI, FN_CONTENT_TYPE } from '../../../helpers/consts';
import { values } from '../testing';

const collections = [
  { id: 'c2', name: 'Zurich 2025', content_type: CT_CONGRESS },
  { id: 'c1', name: 'Arava 2026', content_type: CT_CONGRESS },
];

const render = () => renderPage(
  <CollectionsByCtBtn namespace="events" ct={CT_FRIENDS_GATHERING} modalCt={CT_CONGRESS} />,
  { preloadedState: { filtersAside: { events: { [FN_CONTENT_TYPE]: { tree: [CT_FRIENDS_GATHERING], byId: { [CT_FRIENDS_GATHERING]: 6 } } } } } }
);

const typeBox = () => screen.getByRole('checkbox', { name: `filters.content-types.${CT_FRIENDS_GATHERING}` });

describe('CollectionsByCtBtn', () => {
  let server;
  beforeEach(() => {
    server = mockServer([
      [/\/collections\?/, { collections, total: 2 }],
      [/stats\/cu_class/, { collections: { c1: 4, c2: 0 } }],
    ]);
  });
  afterEach(() => server.close());

  it('selects its content type, and clears the chosen collections', () => {
    const { store } = render();
    expect(screen.getByText('(6)')).toBeInTheDocument();

    fireEvent.click(typeBox());
    expect(values(store, 'events', FN_CONTENT_TYPE)).toEqual([CT_FRIENDS_GATHERING]);
    expect(values(store, 'events', FN_COLLECTION_MULTI)).toEqual([]);

    fireEvent.click(typeBox());
    expect(values(store, 'events', FN_CONTENT_TYPE)).toEqual([]);
  });

  it('opens the collections of its type, sorted by name, with counts; the search box narrows them', async () => {
    render();
    fireEvent.click(document.querySelector('[data-icon^="arrow_"]'));

    const dialog = within(screen.getByRole('dialog'));
    await waitFor(() => expect(dialog.getAllByRole('checkbox').map(x => x.parentElement.textContent)).toEqual(['Arava 2026', 'Zurich 2025']));
    expect(server.calls.find(u => /\/collections\?/.test(u))).toMatch(`content_type=${CT_CONGRESS}`);
    await waitFor(() => expect(dialog.getByText('(4)')).toBeInTheDocument());
    expect(dialog.getByRole('checkbox', { name: 'Zurich 2025' })).toBeDisabled();

    fireEvent.change(dialog.getByPlaceholderText('sources-library.filter'), { target: { value: 'ara' } });
    expect(dialog.getAllByRole('checkbox')).toHaveLength(1);

    // taken literally
    fireEvent.change(dialog.getByPlaceholderText('sources-library.filter'), { target: { value: '2026)' } });
    expect(dialog.queryAllByRole('checkbox')).toEqual([]);
    fireEvent.change(dialog.getByPlaceholderText('sources-library.filter'), { target: { value: 'a 2' } });
    expect(dialog.getAllByRole('checkbox').map(x => x.parentElement.textContent)).toEqual(['Arava 2026']);
  });

  it('a chosen collection makes the type half-checked', async () => {
    const { store } = render();
    fireEvent.click(document.querySelector('[data-icon^="arrow_"]'));
    const dialog = within(screen.getByRole('dialog'));
    await waitFor(() => expect(dialog.getByText('(4)')).toBeInTheDocument());

    fireEvent.click(dialog.getByRole('checkbox', { name: 'Arava 2026' }));
    expect(values(store, 'events', FN_COLLECTION_MULTI)).toEqual(['c1']);
    fireEvent.click(dialog.getAllByRole('button', { name: 'buttons.close' })[0]);

    expect(typeBox().indeterminate).toBe(true);
  });
});
