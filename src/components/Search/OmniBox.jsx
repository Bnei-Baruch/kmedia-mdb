import { faArrowRight, faSearch, faSpinner } from '@fortawesome/free-solid-svg-icons';
import { Combobox, ComboboxInput, ComboboxOption, ComboboxOptions } from '@headlessui/react';
import dayjs from '../../helpers/dayjs';
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';

import { ClientChroniclesContext, DeviceInfoContext } from '../../helpers/app-contexts';
import { isLanguageRtl } from '../../helpers/i18n-utils';
import { SuggestionsHelper } from '../../helpers/search';
import { getQuery, stringify } from '../../helpers/url';
import { useLazyAutocompleteQuery } from '../../redux/api/search';
import { actions as filtersActions } from '../../redux/modules/filters';
import { SEARCH_NAMESPACE } from './searchArgs';
import ButtonDayPicker from '../shared/DayPicker/ButtonDayPicker';

import { clsx } from 'clsx';
import {
  availableSearchType,
  DEFAULT_AGENTIC_SEARCH_TYPE,
  isAgenticSearchType,
  REASONING_QUERY_TOO_LONG_ERROR
} from '../../redux/modules/search';
import {
  searchGetReasoningRequestKindSelector,
  searchGetReasoningStatusSelector,
  searchGetSearchTypeSelector,
  settingsGetContentLanguagesSelector,
  settingsGetUILangSelector,
} from '../../redux/selectors';
import Icon from '../Icon';

const makeResult = (uiLang, result) => ({
  ...result,
  className: isLanguageRtl(uiLang) ? 'search-result-rtl' : '',
});

const AUTOCOMPLETE_DEBOUNCE = 100;

const isSearchPage = pathname => /(^|\/)search\/?$/.test(pathname || '');

// The url is the search state: submitting navigates to /:lang/search?q=...
// and the results page searches from there.
const OmniBox = ({ isHomePage = false }) => {
  const { t } = useTranslation();
  const reasoningRequestKind = useSelector(searchGetReasoningRequestKindSelector);
  const reasoningStatus = useSelector(searchGetReasoningStatusSelector);
  const lastSearchType = useSelector(searchGetSearchTypeSelector);
  const uiLang = useSelector(settingsGetUILangSelector);
  const contentLanguages = useSelector(settingsGetContentLanguagesSelector);

  const { isMobile } = useContext(DeviceInfoContext);
  const chronicles = useContext(ClientChroniclesContext);

  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const onSearchPage = isSearchPage(location.pathname);
  const urlQuery = onSearchPage ? getQuery(location) : {};
  const urlQ = urlQuery.q || '';
  // The results page's type; elsewhere the last one picked there.
  const searchType = onSearchPage ? availableSearchType(urlQuery.search_type) : lastSearchType;

  const [query, setQuery] = useState(urlQ);
  const [typing, setTyping] = useState(false);
  const [inputFocused, setInputFocused] = useState(!isMobile);
  const [userInteracted, setUserInteracted] = useState(false);

  const [fetchSuggestions, { data: suggestions, isFetching: wip }] = useLazyAutocompleteQuery();

  const queryInputRef = useRef(null);

  // Follow the url (back/forward, links, a follow-up that starts over with
  // a combined query) unless the user is typing.
  useEffect(() => {
    if (!typing) {
      setQuery(urlQ);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlQ]);

  useEffect(() => {
    if (!typing || !query.trim()) {
      return undefined;
    }

    const timer = setTimeout(
      () => fetchSuggestions({ q: query, uiLanguage: uiLang, contentLanguages }, false),
      AUTOCOMPLETE_DEBOUNCE
    );
    return () => clearTimeout(timer);
  }, [typing, query, uiLang, contentLanguages, fetchSuggestions]);

  const { autocompleteId, autocompleteResults } = useMemo(() => {
    if (!typing || !query.trim() || !suggestions) {
      return { autocompleteId: '', autocompleteResults: [] };
    }

    const helper = new SuggestionsHelper(suggestions);
    return {
      autocompleteId     : helper.autocompleteId,
      autocompleteResults: helper.getSuggestions().map(s => makeResult(uiLang, { key: s, title: s }))
    };
  }, [typing, query, suggestions, uiLang]);
  const agenticQuery = (query || '').trim();
  const agenticResult = agenticQuery && isAgenticSearchType(DEFAULT_AGENTIC_SEARCH_TYPE) ? makeResult(uiLang, {
    key: `agentic_${agenticQuery}`,
    title: t('search.agentic.autocompleteAsk', { query: agenticQuery }),
    description: t('search.agentic.autocompleteDescription'),
    agenticQuery
  }) : null;
  const displayedAutocompleteResults = agenticResult
    ? [agenticResult, ...autocompleteResults]
    : autocompleteResults;
  const isQueryTooLong = (
    isAgenticSearchType(searchType)
    && reasoningRequestKind !== 'followup'
    && reasoningStatus?.code === REASONING_QUERY_TOO_LONG_ERROR
  );

  useEffect(() => {
    if (isQueryTooLong && queryInputRef.current) {
      queryInputRef.current.focus();
      queryInputRef.current.select();
    }
  }, [isQueryTooLong]);

  const doSearch = (text = query, nextSearchType = searchType) => {
    setUserInteracted(true);
    setInputFocused(false);
    setTyping(false);

    const q = text.trim();
    const search_type = isAgenticSearchType(nextSearchType) ? nextSearchType : null;
    if (onSearchPage && q === urlQ && search_type === (urlQuery.search_type || null)) {
      // The same search again: keep page, sort, filters and session. A new
      // location all the same, so the results page logs a new search; its
      // state tells the page to retry a search that failed or was canceled.
      navigate({ search: stringify(urlQuery) }, { replace: true, state: { resubmit: Date.now() } });
      return;
    }

    // A new search starts from page 1 with no filters; sort and debug mode stay.
    const { sort_by, deb } = urlQuery;
    navigate(`/${uiLang}/search?${stringify({ q, sort_by, deb, search_type })}`);
    if (onSearchPage) {
      dispatch(filtersActions.setHydratedFilterValues(SEARCH_NAMESPACE, {}));
    }
  };

  const keyDown = e => {
    // Enter on a highlighted suggestion of the open list is the combobox's:
    // it picks it. Searching here too would run a second search.
    const input = e.currentTarget;
    const picksSuggestion = input.getAttribute('aria-expanded') === 'true' && !!input.getAttribute('aria-activedescendant');
    if (e.keyCode === 13 && !picksSuggestion) {
      doSearch();
    }
  };

  const inputChange = e => {
    setUserInteracted(true);
    setInputFocused(true);
    setTyping(true);
    setQuery(e.target.value);
  };

  const onFocus = () => {
    setInputFocused(true);
  };

  const onBlur = () => {
    setInputFocused(false);
    setUserInteracted(true);
  };

  const handleResultSelect = title => {
    if (!title) return;
    const isAgenticResult = !!agenticResult && title === agenticResult.title;
    const selectedQuery = isAgenticResult ? agenticResult.agenticQuery : title;
    chronicles.autocompleteSelected(selectedQuery, autocompleteId);
    setQuery(selectedQuery);
    doSearch(selectedQuery, isAgenticResult ? DEFAULT_AGENTIC_SEARCH_TYPE : searchType);
  };

  const renderAutocompleteResult = result => {
    if (result.agenticQuery) {
      return (
        <div className="search-omnibox__agentic-row">
          <span className="search-omnibox__agentic-sparkle" aria-hidden="true">&#10022;</span>
          <div className="search-omnibox__result-copy">
            <div className="title">{result.title}</div>
            <div className="text-[13px] text-black/60">{result.description}</div>
          </div>
          <Icon icon={faArrowRight} className="text-[#aab2bc] rtl:-scale-x-100" />
        </div>
      );
    }

    return result.title;
  };

  const handleFromInputChange = value => {
    navigate(`/${uiLang}/simple-mode?date=${dayjs(value).format('YYYY-MM-DD')}`);
  };

  return (
    <Combobox value={query ?? ''} onChange={handleResultSelect} className={clsx('mx-auto', { 'max-w-[800px]': !isHomePage })}>
      <div className={clsx('relative w-full search-omnibox', { 'homepage': isHomePage, 'search-omnibox--query-error': isQueryTooLong })}>
        <div className={clsx('flex items-stretch w-full')}>
          <ComboboxInput
            ref={queryInputRef}
            className={clsx(
              'flex-1 bg-white px-4 outline-none w-full border rounded-4xl',
              isHomePage
                ? 'py-[11px] leading-[1.21428571em] text-black/80 border-[rgba(34,36,38,0.15)] focus:border-[#7dcff5] rounded-e-none'
                : 'py-2 text-black border-gray-300'
            )}
            placeholder={isHomePage ? `${t('buttons.search')}...` : ''}
            aria-label={t('buttons.search')}
            onChange={inputChange}
            onKeyDown={keyDown}
            onFocus={onFocus}
            onBlur={onBlur}
            autoFocus={inputFocused}
            displayValue={item => item}
          />
          {isHomePage ? (
            <>
              <button
                type="button"
                onClick={() => doSearch()}
                aria-label={t('buttons.search')}
                className={clsx('flex items-center gap-1.5 ps-[15px] py-[11px] font-bold bg-[#e0e1e2] hover:bg-[#cacbcd] rounded-e text-[14px] leading-none text-black/60 whitespace-nowrap cursor-pointer', isMobile ? 'pe-[12px] me-[5px]' : 'pe-[21px] me-[45px]')}
              >
                {wip ? (
                  <Icon icon={faSpinner} className="animate-spin" />
                ) : (
                  <Icon icon={faSearch} />
                )}
                {!isMobile ? t('buttons.search').toUpperCase() : null}
              </button>
              <ButtonDayPicker
                label={t('filters.date-filter.presets.CUSTOM_DAY')}
                onDayChange={handleFromInputChange}
              />
            </>
          ) : (
            <button type="button" onClick={() => doSearch()} className="omnibox-inline-search" aria-label={t('buttons.search')}>
              {wip ? <Icon icon={faSpinner} className="animate-spin" /> : <Icon icon={faSearch} />}
            </button>
          )}
        </div>

        {userInteracted && inputFocused && displayedAutocompleteResults.length > 0 && (
          <ComboboxOptions
            static
            // Not modal: a modal list makes the search button inert, so its first click only closed the list.
            modal={false}
            className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded shadow-lg max-h-60 overflow-auto"
          >
            {displayedAutocompleteResults.map(result => (
              <ComboboxOption
                key={result.key}
                value={result.title}
                className={({ active }) =>
                  clsx(
                    'cursor-pointer select-none relative py-2 px-4',
                    active ? 'bg-gray-100 text-black' : 'text-gray-900',
                    result.className
                  )
                }
              >
                {renderAutocompleteResult(result)}
              </ComboboxOption>
            ))}
          </ComboboxOptions>
        )}
      </div>
    </Combobox>
  );
};

export default OmniBox;
