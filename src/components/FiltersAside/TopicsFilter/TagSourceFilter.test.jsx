import { fireEvent, screen, within } from '@testing-library/react';

import TagSourceFilter from './TagSourceFilter';
import { renderPage } from '../../../testing/renderPage';
import { FN_TOPICS_MULTI } from '../../../helpers/consts';
import tags, { actions as tagsActions } from '../../../redux/modules/tags';
import { values } from '../testing';

const tag = (id, label, children = []) => ({ id, label, children });

// study > kabbalah > (ten, free); study > rabash; life > love
const tree = [
  tag('study', 'Study', [
    { ...tag('kab', 'Kabbalah', [{ ...tag('ten', 'Ten Sefirot'), parent_id: 'kab' }, { ...tag('free', 'Freedom'), parent_id: 'kab' }]), parent_id: 'study' },
    { ...tag('rb', 'Rabash'), parent_id: 'study' }
  ]),
  tag('life', 'Life', [{ ...tag('love', 'Love'), parent_id: 'life' }])
];

// Kabbalah has no count of its own: it shows its children's sum
const stats = { study: 9, ten: 3, free: 2, rb: 4, love: 0 };

const render = () => renderPage(<TagSourceFilter namespace="lessons" filterName={FN_TOPICS_MULTI} />, {
  preloadedState: {
    tags        : tags(undefined, tagsActions.receiveTags(tree)),
    filtersAside: { lessons: { [FN_TOPICS_MULTI]: { tree: Object.keys(stats), byId: stats } } }
  }
});

// the checkbox has no label of its own: find it by its row
const row = (name, scope = screen) => scope.getByText(name).closest('.flex.items-center.no-wrap');
const box = (name, scope) => within(row(name, scope)).getByRole('checkbox');

describe('Topics filter', () => {
  it('shows the tree down from the roots that have counted topics, with the sums of their children', () => {
    render();
    const rows = screen.getAllByRole('checkbox').map(x => x.parentElement.textContent.replace(/arrow_\w+/, ''));
    expect(rows).toEqual(['Study(9)', 'Kabbalah(5)', 'Rabash(4)', 'Life(0)', 'Love(0)']);
    expect(box('Life')).toBeDisabled();
    // the third level opens in a dialog
    expect(screen.queryByText('Ten Sefirot')).not.toBeInTheDocument();
  });

  it('opens the third level in a dialog', () => {
    render();
    fireEvent.click(row('Kabbalah').querySelector('[data-icon^="arrow_"]'));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Ten Sefirot')).toBeInTheDocument();
    expect(within(dialog).getByText('Freedom')).toBeInTheDocument();
  });

  it('selecting a topic replaces its selected children', () => {
    const { store } = render();
    const openKabbalah = () => {
      fireEvent.click(row('Kabbalah').querySelector('[data-icon^="arrow_"]'));
      return within(screen.getByRole('dialog'));
    };
    // the page behind an open dialog is inert
    const close = dialog => fireEvent.click(dialog.getAllByRole('button', { name: 'buttons.close' })[0]);

    const dialog = openKabbalah();
    fireEvent.click(box('Ten Sefirot', dialog));
    expect(values(store, 'lessons', FN_TOPICS_MULTI)).toEqual(['ten']);
    close(dialog);
    expect(box('Kabbalah').indeterminate).toBe(true);
    expect(box('Study').indeterminate).toBe(true);

    fireEvent.click(box('Kabbalah'));
    expect(values(store, 'lessons', FN_TOPICS_MULTI)).toEqual(['kab']);
  });

  it('unchecking a child of a selected topic selects its siblings instead', () => {
    const { store } = render();
    fireEvent.click(box('Study'));
    expect(box('Rabash')).toBeChecked();

    fireEvent.click(box('Rabash'));
    expect(values(store, 'lessons', FN_TOPICS_MULTI)).toEqual(['kab']);
  });

  it('the search box lists matching topics flat', () => {
    render();
    fireEvent.change(screen.getByPlaceholderText('sources-library.filter'), { target: { value: 'ra' } });
    expect(screen.getAllByRole('checkbox').map(x => x.parentElement.textContent)).toEqual(['Rabash(4)']);

    fireEvent.change(screen.getByPlaceholderText('sources-library.filter'), { target: { value: '' } });
    expect(screen.getAllByRole('checkbox')).toHaveLength(5);
  });

  it('the search box takes characters such as ( literally', () => {
    renderPage(<TagSourceFilter namespace="lessons" filterName={FN_TOPICS_MULTI} />, {
      preloadedState: {
        tags        : tags(undefined, tagsActions.receiveTags([...tree, tag('ari', 'Ari (Luria)')])),
        filtersAside: { lessons: { [FN_TOPICS_MULTI]: { tree: [...Object.keys(stats), 'ari'], byId: { ...stats, ari: 1 } } } }
      }
    });
    fireEvent.change(screen.getByPlaceholderText('sources-library.filter'), { target: { value: 'ari (' } });
    expect(screen.getAllByRole('checkbox').map(x => x.parentElement.textContent)).toEqual(['Ari (Luria)(1)']);
  });

  it('shows nothing without counted topics', () => {
    const { container } = renderPage(<TagSourceFilter namespace="lessons" filterName={FN_TOPICS_MULTI} />);
    expect(container).toBeEmptyDOMElement();
  });
});
