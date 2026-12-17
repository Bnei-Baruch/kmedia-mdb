import { clsx } from 'clsx';
import PropTypes from 'prop-types';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import 'react-day-picker/style.css';
import { useDispatch, useSelector } from 'react-redux';
import { FN_DATE_FILTER } from '../../helpers/consts';
import { isLanguageRtl } from '../../helpers/i18n-utils';
import { actions } from '../../redux/modules/filters';
import { filtersAsideGetMultipleStatsSelector, filtersGetFilterByNameSelector, settingsGetUILangSelector } from '../../redux/selectors';
import FastDayPicker from './Date/FastDayPicker';
import {
  CUSTOM_DAY,
  CUSTOM_RANGE,
  datePresets,
  isValidDateRange,
  presetToRange,
  rangeToPreset,
  TODAY
} from './Date/helper';
import FilterHeader from './FilterHeader';

const ENABLED_STATS_NAMESPACE = ['search'];

const DateFilter = ({ namespace }) => {
  const { t } = useTranslation();
  const [to, setTo]               = useState();
  const [from, setFrom]           = useState();
  const [preset, setPreset]       = useState();
  const [showRange, setShowRange] = useState(false);
  const [showDay, setShowDay]     = useState(false);

  const selected = useSelector(state => filtersGetFilterByNameSelector(state, namespace, FN_DATE_FILTER));

  const uiLang = useSelector(settingsGetUILangSelector);

  const stats = useSelector(state => filtersAsideGetMultipleStatsSelector(state, namespace, FN_DATE_FILTER, datePresets));

  const dispatch = useDispatch();

  useEffect(() => {
    const r = selected?.values?.[0];
    const p = rangeToPreset(r?.from, r?.to);
    setFrom(r?.from);
    setTo(r?.to);
    setPreset(r ? p : null);
    setShowRange(p === CUSTOM_RANGE);
    setShowDay(p === CUSTOM_DAY);
  }, [selected]);

  const updateFilter = (_preset, _from, _to) => {
    const r = buildRange(_preset, _from, _to);
    dispatch(actions.setFilterValue(namespace, FN_DATE_FILTER, r));
  };

  const buildRange = (_preset, _from = from, _to = to) => {
    if (!_preset) return null;
    // calculate range with regard to the date preset
    if (_preset === CUSTOM_RANGE || _preset === CUSTOM_DAY) {
      return { from: _from, to: _to };
    }

    return (presetToRange[_preset] || presetToRange[TODAY])();

  };

  const handleDatePresetsChange = event => {
    let { value } = event.target;
    const { checked } = event.target;
    setShowRange(false);
    setShowDay(false);
    if (!checked) value = null;
    updateFilter(value);
  };

  const handleDayInputChange = value => {
    if (!value) {
      return;
    }

    updateFilter(CUSTOM_DAY, value, value);
  };

  const handleFromInputChange = value => {
    if (!value) {
      return;
    }

    if (isValidDateRange(value, to)) {
      updateFilter(CUSTOM_RANGE, value, to);
    } else {
      setFrom(value);
    }
  };

  const handleToInputChange = value => {
    if (!value) {
      return;
    }

    if (isValidDateRange(from, value)) {
      updateFilter(CUSTOM_RANGE, from, value);
    } else {
      setTo(value);
    }
  };

  const toggleRange = () => {
    setShowRange(!showRange);
    setShowDay(false);
  };

  const toggleDay = () => {
    setShowRange(false);
    setShowDay(!showDay);
  };

  const iconName      = isLanguageRtl(uiLang) ? 'arrow_left' : 'arrow_right';
  const withStats     = ENABLED_STATS_NAMESPACE.includes(namespace);
  const renderContent = () => (
    <div className="filter-popup__wrapper mt-[14px]">
      <div className="flex flex-col leading-[17px]">
        {datePresets.map((x, i) => (
          <div key={`${FN_DATE_FILTER}_${i}`} className={clsx('flex items-center justify-between', { 'min-h-5': withStats })}>
            <label className="flex items-center gap-[9px] cursor-pointer">
              <input
                type="checkbox"
                checked={preset === x}
                value={x}
                onChange={handleDatePresetsChange}
              />
              {t(`filters.date-filter.presets.${x}`)}
            </label>
            {withStats && <span className="stat leading-5">{`(${stats[i]})`}</span>}
          </div>
        ))}
        <div className="pt-[10.5px] pb-[3.5px] ps-[7px]">
          <div className="pb-[2px]">
            <div className="cursor-pointer flex items-center gap-1 leading-5" onClick={toggleDay}>
              {t('filters.date-filter.presets.CUSTOM_DAY')}
              <span className="material-symbols-outlined text-[#2185d0] text-[20px]! leading-5! h-5" data-icon={iconName} aria-hidden="true" />
            </div>
            {showDay && (
              <div className="mt-2">
                <FastDayPicker
                  label={null}
                  value={from}
                  language={uiLang}
                  onDayChange={handleDayInputChange}
                />
              </div>
            )}
          </div>
          <div className="pt-[2px]">
            <div className="cursor-pointer flex items-center gap-1 leading-5" onClick={toggleRange}>
              {t('filters.date-filter.presets.CUSTOM_RANGE')}
              <span className="material-symbols-outlined text-[#2185d0] text-[20px]! leading-5! h-5" data-icon={iconName} aria-hidden="true" />
            </div>
            {showRange && (
              <div className="mt-2 flex flex-col gap-2">
                <FastDayPicker
                  label={t('filters.date-filter.start')}
                  value={from}
                  language={uiLang}
                  onDayChange={handleFromInputChange}
                />
                <FastDayPicker
                  label={t('filters.date-filter.end')}
                  value={to}
                  language={uiLang}
                  onDayChange={handleToInputChange}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
  return (
    <FilterHeader
      filterName={FN_DATE_FILTER}
      children={renderContent()}
    />

  );
};

DateFilter.propTypes = {
  namespace: PropTypes.string.isRequired,
};

export default DateFilter;
