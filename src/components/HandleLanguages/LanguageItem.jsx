import { useDispatch, useSelector } from 'react-redux';
import { LANGUAGES } from '../../helpers/consts';
import { changeContentLanguages } from '../../redux/api/contentLanguages';
import { settingsGetContentLanguagesSelector, settingsGetUrlLangSelector } from '../../redux/selectors';

const LanguageItem = ({ idx, language, disabled }) => {
  const urlLang = useSelector(settingsGetUrlLangSelector);
  const contentLanguages = useSelector(state => settingsGetContentLanguagesSelector(state, true /* skipUrl */));
  const dispatch = useDispatch();

  const removeLanguage = idx => {
    const newLanguages = contentLanguages.slice();
    newLanguages.splice(idx, 1);
    dispatch(changeContentLanguages(newLanguages));
  };

  return (
    <li key={language}>
      <div className="language-item">
        <div className={disabled ? 'disabled' : ''}>
          <div>
            {idx + 1}. {LANGUAGES[language].name}
          </div>
        </div>
        <span
          className={`material-symbols-outlined text-[17px]! leading-none cursor-pointer ${(!!urlLang || disabled) ? 'opacity-50 pointer-events-none' : ''}`}
          onClick={() => removeLanguage(idx)}
        >
          close
        </span>
      </div>
    </li>
  );
};

export default LanguageItem;
