import { useSelector } from 'react-redux';

import { textPageGetScrollDirSelector } from '../../../../redux/selectors';

const ScrollToTopBtn = () => {
  const mode = useSelector(textPageGetScrollDirSelector);

  if (mode !== 2) return null;
  const handleScroll = () => window.scrollTo(0, 0);

  return (
    <button
      onClick={handleScroll}
      className="text__scroll-top bg-blue-600 text-white rounded hover:bg-blue-700"
    >
      <span className="material-symbols-outlined" data-icon="arrow_upward" aria-hidden="true" />
    </button>
  );
};

export default ScrollToTopBtn;
