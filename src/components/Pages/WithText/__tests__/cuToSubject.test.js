import { cuToSubject, selectTextFile } from '../helper';

describe('cuToSubject', () => {
  const cu = {
    id   : '8SncGPLY',
    content_type: 'SOURCE',
    files: [
      { id: 'M4qyBwUf', name: '0056_ukr_t_rb-1984-19-atem-nitzavim.docx', language: 'ua', type: 'text', insert_type: 'source', updated_at: '2026-12-08' },
      { id: 'zTGbHseI', name: '0056_eng_t_rb-1984-19-atem-nitzavim.docx', language: 'en', type: 'text', insert_type: 'source' },
    ]
  };

  test('keeps each file\'s updated_at, so the page shows the date of the language read', () => {
    const { files } = cuToSubject(cu);
    expect(selectTextFile(files, cu.id, 'ua').updated_at).toBe('2026-12-08');
    expect(selectTextFile(files, cu.id, 'en').updated_at).toBeUndefined();
  });
});
