import { findPlayedFile } from '../helper';
import { playableItem } from '../../../helpers/player';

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

  it('has no playable files', () => {
    expect(wmvOnly.files).toEqual([]);
  });
});

describe('unit with WMV in one language and mp4 in another', () => {
  const mixed = playableItem({
    id   : 'mixed',
    files: [
      { id: 'en1', language: 'en', type: 'video', mimetype: 'video/x-ms-wmv', name: 'a.wmv' },
      { id: 'he1', language: 'he', type: 'video', mimetype: 'video/mp4', name: 'a.mp4', video_size: 'HD' }
    ]
  });

  it('plays the mp4 of the other language', () => {
    expect(findPlayedFile(mixed, { isReady: true, mediaType: 'video', language: 'en', quality: 'HD' }).id).toBe('he1');
  });
});
