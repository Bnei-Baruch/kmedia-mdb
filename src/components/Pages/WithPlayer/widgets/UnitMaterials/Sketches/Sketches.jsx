import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import { selectSuitableLanguage } from '../../../../../../helpers/language';
import MediaHelper from '../../../../../../helpers/media';
import { isEmpty, strCmp } from '../../../../../../helpers/utils';
import { loadZipIndexes } from '../../../../../../redux/modules/assets';
import { assetsNestedGetZipByIdSelector, settingsGetContentLanguagesSelector } from '../../../../../../redux/selectors';
import MenuLanguageSelector from '../../../../../Language/Selector/MenuLanguageSelector';
import NotFound from '../../../../../shared/NotFound';
import { getWipErr } from '../../../../../shared/WipErr/WipErr';
import SketchesGallery from './SketchesGallery';
import { imageGalleryItem, isZipFile } from './helper';

const findFiles = (files = [], language) => {
  const _files = files
    .filter(MediaHelper.IsImage)
    .filter(f => f.language === language);

  const zipId = _files.find(isZipFile)?.id;
  const imgs = _files.filter(f => !isZipFile(f));
  return { zipId, imgs };
};

const Sketches = ({ unit }) => {
  const dispatch = useDispatch();

  // A unit known only from a list or collection has no files until the full unit loads.
  const files    = unit.files || [];
  const imgFiles = files.filter(f => f.type === 'image');
  const contentLanguages = useSelector(settingsGetContentLanguagesSelector);
  const languages = imgFiles.map(file => file.language);
  const _language = selectSuitableLanguage(contentLanguages, languages, unit.original_language, languages[0]);
  // The reader's choice; until then the suitable language, picked again when the files arrive.
  const [chosenLanguage, setLanguage] = useState(null);
  const language = chosenLanguage || _language || '';
  const { zipId, imgs } = findFiles(files, language);
  const { wip, err, data } = useSelector(assetsNestedGetZipByIdSelector)(zipId) || {};

  const _needFetch = !wip && !err && !data;
  useEffect(() => {
    if (zipId && _needFetch) {
      dispatch(loadZipIndexes([zipId]));
    }
  }, [zipId, _needFetch, dispatch]);

  const wipErr = getWipErr(wip, err);
  if (wipErr) return wipErr;

  const handleLanguageChanged = l => setLanguage(l);

  const items = (
    zipId ?
      data?.full.filter(x => !x.path?.toUpperCase().includes('MACOSX')) || []
      : imgs
  ).map(imageGalleryItem).sort((a, b) => strCmp(a.original, b.original));

  return (
    <>
      {
        languages.length > 1 && (
          <div className="w-full text-right ">
            <MenuLanguageSelector
              languages={languages}
              selected={language}
              onLanguageChange={handleLanguageChanged}
            />
          </div>
        )
      }
      {
        isEmpty(items) ? <NotFound textKey="messages.no-images" /> : <SketchesGallery items={items} />
      }
    </>
  );
};

export default Sketches;
