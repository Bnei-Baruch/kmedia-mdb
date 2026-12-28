import { memo } from 'react';
import isEqual from 'react-fast-compare';

import { NO_NAME } from '../../../helpers/consts';
import { canonicalLink } from '../../../helpers/links';
import Link from '../../Language/MultiLanguageLink';

const renderCollection = collection => {
  const { id, name } = collection;

  return (
    <tr className="no-thumbnail align-top" key={id}>
      <td>
        <Link className="index__title" to={canonicalLink(collection)}>
          {name || NO_NAME}
        </Link>
      </td>
    </tr>
  );
};

const MusicList = ({ items = [] }) => {
  if (!Array.isArray(items) || items.length === 0) {
    return null;
  }

  return (
    <table className="w-full index">
      <tbody>
        {items.map(renderCollection)}
      </tbody>
    </table>
  );
};

const areEqual = (prevProps, nextProps) => isEqual(prevProps.items, nextProps.items);

export default memo(MusicList, areEqual);
