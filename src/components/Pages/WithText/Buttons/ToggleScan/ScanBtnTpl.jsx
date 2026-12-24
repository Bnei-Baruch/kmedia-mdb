import { useTranslation } from 'react-i18next';

const ScanBtnTpl = ({ onClick, icon, textKey, text, label, disabled }) => {
  const { t } = useTranslation();

  if (!text && textKey)
    text = t(`page-with-text.buttons.web.${textKey}`);

  return (
    <button
      type="button"
      className="scan_btn"
      onClick={onClick}
      disabled={disabled}
      aria-label={text ? undefined : label}
    >
      <span className="material-symbols-outlined" aria-hidden="true">{icon}</span>
      {text}
    </button>
  );
};

export default ScanBtnTpl;
