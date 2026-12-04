import React, { useState, useContext, useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button, Icon, Input, Loader, Search } from 'semantic-ui-react';
import { withTranslation } from 'react-i18next';
import moment from 'moment';

import ButtonDayPicker from '../Filters/components/Date/ButtonDayPicker';
import { ClientChroniclesContext, DeviceInfoContext } from '../../helpers/app-contexts';
import { SuggestionsHelper } from '../../helpers/search';
import { isLanguageRtl } from '../../helpers/i18n-utils';
import { getQuery, stringify } from '../../helpers/url';
import { useLazyAutocompleteQuery } from '../../redux/api/search';
import { actions as filtersActions } from '../../redux/modules/filters';
import { SEARCH_NAMESPACE } from './searchArgs';
import { settingsGetContentLanguagesSelector, settingsGetUILangSelector } from '../../redux/selectors';

const AUTOCOMPLETE_DEBOUNCE = 100;

const makeResult = (uiLang, result) => ({
  ...result,
  className: isLanguageRtl(uiLang) ? 'search-result-rtl' : ''
});

const isSearchPage = pathname => /\/search\/?$/.test(pathname);

// The url is the search state: submitting navigates to /:lang/search?q=...
// and the results page searches from there.
const OmniBox = ({ isHomePage = false, t }) => {
  const uiLang           = useSelector(settingsGetUILangSelector);
  const contentLanguages = useSelector(settingsGetContentLanguagesSelector);

  const { isMobileDevice } = useContext(DeviceInfoContext);
  const chronicles         = useContext(ClientChroniclesContext);

  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const urlQ = isSearchPage(location.pathname) ? (getQuery(location).q || '') : '';

  const [query, setQuery]               = useState(urlQ);
  const [typing, setTyping]             = useState(false);
  const [inputFocused, setInputFocused] = useState(!isMobileDevice);
  const [userInteracted, setUserInteracted] = useState(false);

  const [fetchSuggestions, { data: suggestions, isFetching: wip }] = useLazyAutocompleteQuery();

  // Follow the url (back/forward, links) unless the user is typing.
  useEffect(() => {
    if (!typing) setQuery(urlQ);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlQ]);

  useEffect(() => {
    if (!typing || !query.trim()) return undefined;
    const timer = setTimeout(
      () => fetchSuggestions({ q: query, uiLanguage: uiLang, contentLanguages }, false),
      AUTOCOMPLETE_DEBOUNCE
    );
    return () => clearTimeout(timer);
  }, [typing, query, uiLang, contentLanguages, fetchSuggestions]);

  const { autocompleteId, autocompleteResults } = useMemo(() => {
    if (!typing || !query.trim() || !suggestions) return { autocompleteId: '', autocompleteResults: [] };
    const helper = new SuggestionsHelper(suggestions);
    return {
      autocompleteId     : helper.autocompleteId,
      autocompleteResults: helper.getSuggestions().map(s => makeResult(uiLang, { key: s, title: s }))
    };
  }, [typing, query, suggestions, uiLang]);

  const doSearch = (text = query) => {
    setUserInteracted(true);
    setInputFocused(false);
    setTyping(false);

    const q = text.trim();
    const onSearch = isSearchPage(location.pathname);
    const current  = onSearch ? getQuery(location) : {};
    if (onSearch && q === (current.q || '')) {
      // Same query: keep page, sort and filters as they are.
      navigate({ search: stringify(current) }, { replace: true });
      return;
    }

    // A new query starts from page 1 with no filters; sort and debug mode stay.
    const { sort_by, deb } = current;
    navigate(`/${uiLang}/search?${stringify({ q, sort_by, deb })}`);
    if (onSearch) {
      dispatch(filtersActions.setHydratedFilterValues(SEARCH_NAMESPACE, {}));
    }
  };

  const keyDown = e => {
    if (e.keyCode === 13) {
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

  const handleResultSelect = (e, data) => {
    const { title } = data.result;
    chronicles.autocompleteSelected(title, autocompleteId);
    setQuery(title);
    doSearch(title);
  };

  const handleFromInputChange = value => {
    navigate(`/${uiLang}/simple-mode?date=${moment(value).format('YYYY-MM-DD')}`);
  };

  const renderInput = () => isHomePage ?
    <Input
      autoFocus={inputFocused}  // auto focus on desktop only.
      onFocus={onFocus}
      onBlur={onBlur}
      onChange={inputChange}
      onKeyDown={keyDown}
      className={'right action'}
      icon={null}
      input={null}
      placeholder={`${t('buttons.search')}...`}
      style={{ width: '100%' }}
      type="text">
      <input/>
      <Button type="submit" className="searchButton" onClick={() => doSearch()}>
        {/* fix isLanguageRtl for style below */}
        {wip ? <Loader active size="tiny" style={{ position: 'relative', left: '0', marginLeft: '4px' }}/> :
          <Icon name="search" size={isMobileDevice ? 'large' : null}/>
        }
        {!isMobileDevice ? t('buttons.search').toUpperCase() : null}
      </Button>
      <ButtonDayPicker
        label={t('filters.date-filter.presets.CUSTOM_DAY')}
        onDayChange={handleFromInputChange}/>

    </Input> :
    <Input
      autoFocus={inputFocused}  // auto focus on desktop only.
      onChange={inputChange}
      onKeyDown={keyDown}
      onFocus={onFocus}
      onBlur={onBlur}
    />;

  return <Search
    fluid
    className="search-omnibox"
    size="small"
    results={autocompleteResults}
    open={userInteracted && inputFocused && !!autocompleteResults.length}
    value={query}
    input={renderInput()}
    icon={<Icon link name="search" onClick={() => doSearch()}/>}
    showNoResults={false}
    loading={wip}
    onResultSelect={handleResultSelect}
  />;
};

export default withTranslation()(OmniBox);
