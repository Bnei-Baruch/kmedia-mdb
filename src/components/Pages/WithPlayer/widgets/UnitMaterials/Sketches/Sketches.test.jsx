import { useState } from 'react';
import { fireEvent, screen } from '@testing-library/react';

import { renderPage } from '../../../../../../testing/renderPage';
import Sketches from './Sketches';

vi.mock('./SketchesGallery', () => ({
  default: ({ items }) => <ul data-testid="gallery">{items.map(i => <li key={i.original}>{i.originalAlt}</li>)}</ul>
}));

const image = (id, language) => ({ id, name: `${id}.jpg`, type: 'image', language, mimetype: 'image/jpeg' });

// The lesson page can show a unit from its collection (no files) before the full unit arrives.
const UnitArrives = ({ files }) => {
  const [unit, setUnit] = useState({ id: 'u1' });
  return (
    <>
      <button onClick={() => setUnit({ id: 'u1', files })}>arrive</button>
      <Sketches unit={unit} />
    </>
  );
};

describe('Sketches', () => {
  it('shows "no sketches" for a unit whose files have not arrived, instead of crashing', () => {
    renderPage(<Sketches unit={{ id: 'u1' }} />);
    expect(screen.getByText('messages.no-images')).toBeTruthy();
  });

  // Sketches only in Hebrew, reader on English: the language is picked from the files that arrived,
  // not kept from the first render (when there were none).
  it('shows the images once the files arrive, in the language they have', () => {
    renderPage(<UnitArrives files={[image('a', 'he'), image('b', 'he')]} />);
    fireEvent.click(screen.getByText('arrive'));
    expect(screen.getByTestId('gallery').textContent).toBe('a.jpgb.jpg');
  });

  it('shows the images in the reader\'s content language', () => {
    renderPage(<Sketches unit={{ id: 'u1', original_language: 'he', files: [image('he1', 'he'), image('en1', 'en')] }} />);
    expect(screen.getByTestId('gallery').textContent).toBe('en1.jpg');
  });
});
