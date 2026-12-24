import { Children, cloneElement } from 'react';

import { copyText } from '../../helpers/clipboard';

/**
 * Copies text when its only child is clicked, then calls onCopy(text, copied).
 * Same props as react-copy-to-clipboard, which it replaces.
 */
const CopyToClipboard = ({ text, onCopy, children }) => {
  const child = Children.only(children);

  const onClick = event => {
    child.props.onClick?.(event);
    copyText(text).then(copied => onCopy?.(text, copied));
  };

  return cloneElement(child, { onClick });
};

export default CopyToClipboard;
