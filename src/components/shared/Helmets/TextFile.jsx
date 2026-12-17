import { Helmet } from './helmetESM';
import { assetUrl } from '../../../helpers/urls';
import { physicalFile } from '../../../helpers/utils';
import { bcp47 } from '../../../helpers/seo';

// Direct links to the text shown on the page, for agents and crawlers that don't run the app:
// the clean HTML of the text (doc2html, not for PDF) and the original file (docx / pdf).
export const textFileLinks = file => {
  if (!file?.id) return [];

  const hreflang = file.language ? bcp47(file.language) : undefined;
  const links    = [];
  if (!file.isPdf) {
    links.push({ type: 'text/html', href: assetUrl(`api/doc2html/${file.id}`), hreflang });
  }

  if (file.mimetype) {
    links.push({ type: file.mimetype, href: physicalFile(file, true), hreflang });
  }

  return links;
};

const TextFile = ({ file }) => {
  const links = textFileLinks(file);
  if (!links.length) return null;

  return (
    <Helmet>
      {links.map(l => <link key={l.href} rel="alternate" {...l} />)}
    </Helmet>
  );
};

export default TextFile;
