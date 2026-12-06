import { findPlayedFile } from '../helper';
import { hasPlayableFile, playableItem } from '../../../helpers/player';

// Lesson FduWHj1e on prod: only a WMV video and a DOC transcript
const wmvOnly = playableItem({
  id   : 'FduWHj1e',
  files: [
    { id: 'KtfAtvXV', language: 'en', type: 'video', mimetype: 'video/x-ms-wmv', name: 'lesson.wmv' },
    { id: 'oWVglbh4', language: 'en', type: 'text', mimetype: 'application/msword', name: 'lesson.doc' }
  ]
});

describe('unit with no playable file (only WMV)', () => {
  it('findPlayedFile returns nothing instead of looping forever', () => {
    expect(findPlayedFile(wmvOnly, { isReady: true, mediaType: 'video', language: 'en', quality: 'HD' })).toEqual({});
  });

  it('hasPlayableFile is false', () => {
    expect(hasPlayableFile(wmvOnly)).toBe(false);
  });
});
