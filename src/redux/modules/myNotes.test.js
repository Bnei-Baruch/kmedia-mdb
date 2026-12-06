import { createMemoryHistory } from 'history';

import { createStore } from '../createStore';
import { actions as authActions } from './auth';
import { addNote, editNote, loadNotes, removeNote } from './myNotes';
import { mockServer } from '../../testing/server';

const NOTES = 'http://personal.test/rest/notes';

const store = (token = 'tkn') => {
  const s = createStore(undefined, createMemoryHistory());
  s.dispatch(authActions.updateToken(token));
  return s;
};

const notes = s => s.getState().myNotes;

describe('myNotes thunks', () => {
  let server;
  // Failed requests are logged.
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}));
  afterEach(() => server.close());

  it('loadNotes keeps the notes of a text', async () => {
    server = mockServer([[/rest\/notes\?/, { items: [{ id: 1, content: 'a' }, { id: 2, content: 'b' }] }]]);
    const s = store();

    await s.dispatch(loadNotes({ subject_uid: 's1', language: 'en' }));

    expect(server.calls).toEqual([`${NOTES}?subject_uid=s1&language=en`]);
    expect(notes(s).ids).toEqual([1, 2]);
    expect(notes(s).byId[2]).toEqual({ id: 2, content: 'b' });
    expect(notes(s).wip).toBe(false);
    expect(notes(s).errors).toBe(false);
  });

  it('loadNotes marks a failure', async () => {
    server = mockServer([[/rest\/notes\?/, () => ({ status: 500, body: {} })]]);
    const s = store();

    await s.dispatch(loadNotes({ subject_uid: 's1', language: 'en' }));

    expect(notes(s).errors).toBe(true);
    expect(notes(s).wip).toBe(false);
  });

  it('add puts the new note first, edit replaces it, remove drops it', async () => {
    let answer = { id: 7, content: 'new' };
    server     = mockServer([
      [/rest\/notes\?/, { items: [{ id: 1, content: 'a' }] }],
      [/rest\/notes(\/7)?$/, () => answer]
    ]);
    const s = store();
    await s.dispatch(loadNotes({ subject_uid: 's1', language: 'en' }));

    await s.dispatch(addNote('new', { subject_uid: 's1', language: 'en' }));
    expect(notes(s).ids).toEqual([7, 1]);

    answer = { id: 7, content: 'changed' };
    await s.dispatch(editNote('changed', 7));
    expect(notes(s).byId[7].content).toBe('changed');

    answer = undefined;
    await s.dispatch(removeNote(7));
    expect(notes(s).ids).toEqual([1]);

    expect(server.calls.slice(1)).toEqual([NOTES, `${NOTES}/7`, `${NOTES}/7`]);
  });

  it('a failed change keeps the notes as they were', async () => {
    server = mockServer([
      [/rest\/notes\?/, { items: [{ id: 1, content: 'a' }] }],
      [/rest\/notes(\/1)?$/, () => ({ status: 500, body: {} })]
    ]);
    const s = store();
    await s.dispatch(loadNotes({ subject_uid: 's1', language: 'en' }));

    await s.dispatch(addNote('new', { subject_uid: 's1' }));
    await s.dispatch(editNote('changed', 1));
    await s.dispatch(removeNote(1));

    expect(notes(s).ids).toEqual([1]);
    expect(notes(s).byId[1].content).toBe('a');
  });

  it('does not call the personal API without a token', async () => {
    server = mockServer([]);
    const s = store(null);

    await s.dispatch(loadNotes({ subject_uid: 's1', language: 'en' }));
    await s.dispatch(addNote('new', {}));
    await s.dispatch(removeNote(1));

    expect(server.calls).toEqual([]);
  });
});
