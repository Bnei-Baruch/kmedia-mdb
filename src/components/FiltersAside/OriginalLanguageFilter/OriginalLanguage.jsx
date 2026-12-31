import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { ALL_LANGUAGES, FN_ORIGINAL_LANGUAGES, POPULAR_LANGUAGES } from '../../../helpers/consts';
import FilterHeader from '../FilterHeader';
import OriginalLanguageItem from './OriginalLanguageItem';
import { filtersAsideGetTreeSelector, filtersGetFilterByNameSelector } from '../../../redux/selectors';

const OriginalLanguage = ({ namespace }) => {
  const { t } = useTranslation();
  const itemsAll        = useSelector(state => filtersAsideGetTreeSelector(state, namespace, FN_ORIGINAL_LANGUAGES));
  const items           = itemsAll.filter(id => ALL_LANGUAGES.includes(id));
  const selectedFilters = useSelector(state => filtersGetFilterByNameSelector(state, namespace, FN_ORIGINAL_LANGUAGES));
  const selected        = useMemo(() => selectedFilters?.values || [], [selectedFilters]);

  const [showAll, setShowAll] = useState(false);

  if (!(items?.length > 0)) return null;

  const toggleShowAll = () => setShowAll(!showAll);

  return (
    <FilterHeader
      filterName={FN_ORIGINAL_LANGUAGES}
      children={
        <>
          {
            items.filter(id => POPULAR_LANGUAGES.includes(id)).map(id =>
              <OriginalLanguageItem namespace={namespace} id={id} key={id}/>
            )
          }
          {
            items
              .filter(id => !POPULAR_LANGUAGES.includes(id))
              // a selected language shows also when the list is short (it may come from a link)
              .filter(id => showAll || selected.includes(id))
              .map(id =>
                <OriginalLanguageItem namespace={namespace} id={id} key={id}/>
              )
          }
          {
            items.length > POPULAR_LANGUAGES.length &&
            <button
              className="clear_button text-[#2185d0] leading-[14px] inline-flex items-center"
              onClick={toggleShowAll}
            >
              <span className="material-symbols-outlined text-[14px]! leading-[14px]! -ms-[3px] me-[6px] [font-variation-settings:'wght'_700]" data-icon={showAll ? 'remove' : 'add'} aria-hidden="true" />
              {t(`topics.show-${showAll ? 'less' : 'more'}`)}
            </button>
          }
        </>
      }
    />
  );
};

export default OriginalLanguage;
