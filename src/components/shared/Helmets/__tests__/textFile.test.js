import { describe, expect, it } from 'vitest';
import { textFileLinks } from '../TextFile';

describe('textFileLinks', () => {
  it('links the clean html and the original docx', () => {
    // The text page keeps ext, not mimetype.
    const file  = { id: 'JUV08Vhm', language: 'en', name: 'a.docx', ext: 'docx' };
    const links = textFileLinks(file);
    expect(links.map(l => l.type)).toEqual(['text/html', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']);
    expect(links[0].href).toMatch(/api\/doc2html\/JUV08Vhm$/);
    expect(links[1].href).toMatch(/JUV08Vhm\.docx$/);
    // hreflang belongs to the page's own alternates (server), not to these files
    links.forEach(l => expect(l).not.toHaveProperty('hreflang'));
  });

  it('links only the pdf when the text is a pdf', () => {
    const links = textFileLinks({ id: 'vXsQGaXi', language: 'he', name: 'a.pdf', ext: 'pdf', isPdf: true });
    expect(links).toHaveLength(1);
    expect(links[0]).toEqual({ type: 'application/pdf', href: expect.stringMatching(/vXsQGaXi\.pdf$/) });
  });

  it('has nothing without a file', () => {
    expect(textFileLinks(undefined)).toEqual([]);
    expect(textFileLinks({})).toEqual([]);
  });
});
