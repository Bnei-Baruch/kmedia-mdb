import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { loadAbout } from '../../../redux/modules/assets';
import { getWipErr } from '../../shared/WipErr/WipErr';
import { settingsGetContentLanguagesSelector, assetsGetAboutSelector } from '../../../redux/selectors';
import { usePrevious } from '../../../helpers/utils';
import Helmets from '../../shared/Helmets';

// The page text without its headings, or the footer's site description when the CMS text is empty.
const aboutDescription = (content, t) => {
  const text = (content || '').replace(/<h[1-6][^>]*>[\s\S]*?<\/h[1-6]>/gi, ' ');
  if (text.replace(/<[^>]*>/g, '').trim()) return text;
  const start = t('nav.footer.bottomTextStart');
  return start ? `${start} ${t('nav.footer.bottomTextLink')} ${t('nav.footer.bottomTextEnd')}` : '';
};

const AboutPage = () => {
  const { t } = useTranslation();

  const contentLanguages   = useSelector(settingsGetContentLanguagesSelector);
  const { wip, err, data } = useSelector(assetsGetAboutSelector);

  const prevLangs = usePrevious(contentLanguages);
  const needFetch = !wip && !err && (!data || prevLangs?.length !== contentLanguages?.length);

  const dispatch = useDispatch();
  useEffect(() => {
    if (needFetch) {
      dispatch(loadAbout());
    }
  }, [contentLanguages, dispatch, needFetch]);

  const wipErr = getWipErr(wip || !data, err);
  if (wipErr) {
    return wipErr;
  }

  return (
    <div className=" px-4 ">
      <Helmets.Basic title={t('nav.sidebar.about')} description={aboutDescription(data.content, t)} />
      <div className="flex flex-wrap">
        <div className="w-full">
          <div className="readable-width" dangerouslySetInnerHTML={{ __html: data.content }}/>
        </div>
      </div>
    </div>
  );
};

export default AboutPage;
