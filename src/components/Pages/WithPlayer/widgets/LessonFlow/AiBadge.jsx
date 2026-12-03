import { useTranslation } from 'react-i18next';

const SparkIcon = ({ size = 12 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className="shrink-0">
    <path fill="currentColor"
      d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9zM19 14l.9 2.6 2.6.9-2.6.9L19 21l-.9-2.6-2.6-.9 2.6-.9z" />
  </svg>
);

/**
 * "Generated with AI" mark on everything shown from archive-stt (lesson flow, chapters, the clip / board now,
 * the transcript made from the heard words). `compact`: the icon and "AI" only (the full text in the tooltip);
 * `dark`: on a dark background.
 */
const AiBadge = ({ compact = false, dark = false, className = '' }) => {
  const { t } = useTranslation();
  const label = t('lesson-flow.ai.badge');
  const hint  = t('lesson-flow.ai.hint');
  const color = dark
    ? 'border-amber-400/60 bg-amber-400/15 text-amber-200'
    : 'border-amber-300 bg-amber-50 text-amber-800';

  return (
    <span
      title={hint}
      aria-label={`${label}. ${hint}`}
      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold ${color} ${className}`}
    >
      <SparkIcon />
      {compact ? t('lesson-flow.ai.short') : label}
    </span>
  );
};

export default AiBadge;
