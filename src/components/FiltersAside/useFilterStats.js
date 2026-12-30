import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { loadStats } from '../../redux/modules/filtersAside';
import {
  filtersAsideGetIsReadySelector,
  filtersAsideGetWipErrSelector,
  filtersGetNotEmptyFiltersSelector
} from '../../redux/selectors';

// What is selected, as a string: changes whenever a value does, also when the number of values stays
// the same (another date preset, one language swapped for another).
export const selectionSignature = selected => JSON.stringify(
  selected
    .map(({ name, values }) => [name, values])
    .sort(([a], [b]) => a.localeCompare(b))
);

// Filter panel counts: all values counted once (prepare), then counted again under the current
// selection each time it changes, once the url filters are in the store. Returns the
// FiltersHydrator onHydrated callback.
const useFilterStats = (namespace, params, options = {}) => {
  const [isHydrated, setIsHydrated] = useState(false);
  const isReady      = useSelector(state => filtersAsideGetIsReadySelector(state, namespace));
  const { wip, err } = useSelector(state => filtersAsideGetWipErrSelector(state, namespace));
  const signature    = useSelector(state => selectionSignature(filtersGetNotEmptyFiltersSelector(state, namespace)));
  const prevSignature = useRef(null);

  const dispatch = useDispatch();
  // Reads the latest params and options: callers pass new objects on every render.
  const load     = useEffectEvent(isPrepare => dispatch(loadStats(namespace, params, { ...options, isPrepare })));

  const needPrepare = !isReady && !wip && !err;
  useEffect(() => {
    if (needPrepare) load(true);
  }, [needPrepare, namespace]);

  useEffect(() => {
    if (isHydrated && isReady && prevSignature.current !== signature) {
      prevSignature.current = signature;
      load(false);
    }
  }, [isHydrated, isReady, signature]);

  return () => setIsHydrated(true);
};

export default useFilterStats;
