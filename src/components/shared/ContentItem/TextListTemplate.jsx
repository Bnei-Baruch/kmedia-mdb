import { clsx } from 'clsx';
import PropTypes from 'prop-types';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

import { iconByContentTypeMap } from '../../../helpers/consts';
import { SectionLogo } from '../../../helpers/images';
import Link from '../../Language/MultiLanguageLink';
import { buildTextItemInfo, textPartLink } from './helper';

import {
  sourcesAreLoadedSelector,
  mdbGetDenormContentUnitSelector,
  mdbGetDenormLabelSelector,
  sourcesGetPathByIDSelector
} from '../../../redux/selectors';
import { canonicalCollection } from '../../../helpers/utils';
import { canonicalLink } from '../../../helpers/links';

const TextListTemplate = ({ cuID, lID, withCCUInfo = false }) => {
  const { t } = useTranslation();
  const cu = useSelector(state => mdbGetDenormContentUnitSelector(state, cuID));
  const label = useSelector(state => mdbGetDenormLabelSelector(state))(lID);
  const areSourcesLoaded = useSelector(sourcesAreLoadedSelector);
  const getPathByID = useSelector(sourcesGetPathByIDSelector);

  if (!cu) return null;

  const icon = label ? 'label' : iconByContentTypeMap.get(cu.content_type) || null;
  const to = textPartLink(label?.properties, cu);
  const { subTitle, title, description } = buildTextItemInfo(cu, label, t, areSourcesLoaded && getPathByID);

  if (withCCUInfo) {
    // canonicalLink(null) is a link too: check the collection itself.
    const _ccu = canonicalCollection(cu);
    if (_ccu) {
      description.push(<Link to={canonicalLink(_ccu)} key="ccu">{_ccu.name}</Link>);
    }
  }

  return (
    <div
      key={cuID}
      className="text_item"
    >
      <div className="text_item__icon">
        <SectionLogo name={icon} height="60" width="60" />
      </div>
      <div className="text_item__content">
        <Link to={to} className="text_item__title" as="span">
          <span>{title}</span>
          {subTitle && <div className="text_item__subtitle">{subTitle}</div>}
        </Link>
        <div className={clsx('description', { 'is_single': !(description?.length > 1) })}>
          {description.map((d, i) => (<span key={i}>{d}</span>))}
        </div>
      </div>
    </div>
  );
};

TextListTemplate.propTypes = {
  cuID: PropTypes.string,
  lID: PropTypes.string

};

export default TextListTemplate;
