import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import { loadAbout } from '../../../redux/modules/assets';
import { getWipErr } from '../../shared/WipErr/WipErr';
import { settingsGetContentLanguagesSelector, assetsGetAboutSelector } from '../../../redux/selectors';

const AboutPage = () => {

  const contentLanguages              = useSelector(settingsGetContentLanguagesSelector);
  const { wip, err, data, languages } = useSelector(assetsGetAboutSelector);

  // Asked once per set of content languages (their order matters: the CMS answers in the first
  // one it has): not again on every visit, nor after the server render, nor after a failure.
  // loadAbout stores the languages before it asks; a later answer for older ones is dropped.
  const needFetch = languages?.join() !== contentLanguages?.join();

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
