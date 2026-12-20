import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import { loadAbout } from '../../../redux/modules/assets';
import { getWipErr } from '../../shared/WipErr/WipErr';
import { settingsGetContentLanguagesSelector, assetsGetAboutSelector } from '../../../redux/selectors';

const AboutPage = () => {

  const contentLanguages              = useSelector(settingsGetContentLanguagesSelector);
  const { wip, err, data, languages } = useSelector(assetsGetAboutSelector);

  // Asked once per set of content languages: not again on every visit, nor after the server render.
  const needFetch = !wip && (languages?.join() !== contentLanguages?.join() || (!data && !err));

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
      <div className="flex flex-wrap">
        <div className="w-full">
          <div className="readable-width" dangerouslySetInnerHTML={{ __html: data.content }}/>
        </div>
      </div>
    </div>
  );
};

export default AboutPage;
