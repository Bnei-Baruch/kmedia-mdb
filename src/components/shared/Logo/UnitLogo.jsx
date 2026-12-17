import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';

import { assetUrl, cLogoUrl, imaginary } from '../../../helpers/urls';
import FallbackImage from '../FallbackImage';

import { sourcesGetPathByIDSelector } from '../../../redux/selectors';

import portraitBS from '../../../images/portrait_bs.png';
import portraitML from '../../../images/portrait_ml.png';
import portraitRB from '../../../images/portrait_rb.png';

const portraits = { bs: portraitBS, rb: portraitRB, ml: portraitML };

const makeImaginary = (cuId, cId, width, height) => {
  if (cuId) {
    const src = imaginary('thumbnail', { url: assetUrl(`api/thumbnail/${cuId}`), width, stripmeta: true });
    return { src, fallbacks: [] };
  }

  if (cId) {
    const srcParams = { url: cLogoUrl(`${cId}.jpg`), width, height, stripmeta: true };
    const src       = imaginary('thumbnail', srcParams);
    srcParams.url   = assetUrl(`logos/collections/${cId}.jpg`);
    const fallbacks = [imaginary('thumbnail', srcParams)];

    return { src, fallbacks };
  }

  return null;
};

const UnitLogo = props => {
  const
    {
      unitId       = null,
      collectionId = null,
      sourceId     = null,
      width        = 120,
      height,
      className    = '',
      fallbackImg  = 'default',
      showImg      = true,
      ...rest
    } = props;

  const sourcePath = useSelector(sourcesGetPathByIDSelector)(sourceId);

  const fallback = (sourceId !== null && sourcePath?.length ? portraits[sourcePath[0].id] : fallbackImg) || 'default';

  // Without an id there is nothing to ask imaginary for: show the fallback right away.
  const { src, fallbacks } = (showImg && makeImaginary(unitId, collectionId, width, height))
    || { src: fallback, fallbacks: ['default'] };
  const force16x9 = sourceId !== null ? 'true' : undefined;

  return (
    <FallbackImage
      {...rest}
      src={src}
      width={width}
      height={height}
      className={`unit-logo ${className} image`}
      fallbackImage={src === fallback ? fallbacks : [...fallbacks, fallback]}
      force16x9={force16x9}
    />
  );
};

UnitLogo.propTypes = {
  unitId      : PropTypes.string,
  collectionId: PropTypes.string,
  width       : PropTypes.number,
  className   : PropTypes.string,
  fallbackImg : PropTypes.any
};

export default UnitLogo;
