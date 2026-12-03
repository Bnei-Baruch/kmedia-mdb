import { memo, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';

import { assetsGetMarkupByIdSelector, textPageGetSubjectSelector } from '../../../../../../redux/selectors';
import { actions } from '../../../../../../redux/modules/assets';
import { actions as textPageActions } from '../../../../../../redux/modules/textPage';
import { getLanguageDirection } from '../../../../../../helpers/i18n-utils';
import useCurrentChapter from '../../LessonFlow/useCurrentChapter';
import AiBadge from '../../LessonFlow/AiBadge';
import { seekToTime } from '../../LessonFlow/actions';
import { chapterColor, chapterLabel, formatChapterTime, getChapters } from '../../LessonFlow/helper';
import { transcriptionFileFilter } from './helper';

const Row = memo(({ p, chapter, chapterIdx, speaker, active }) => {
  const { t } = useTranslation();
  return (
    <>
      {
        chapter && (
          <h3 className="mb-1 mt-4 flex items-center gap-2 text-sm font-semibold text-gray-700">
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: chapterColor(chapter.type) }}
              aria-hidden="true" />
            <bdi>{chapterLabel(t, chapter, chapterIdx)}</bdi>
            {chapter.title && <span className="font-normal text-gray-500" dir="auto">{chapter.title}</span>}
          </h3>
        )
      }
      <p
        className={`my-0 cursor-pointer rounded px-2 py-1 leading-relaxed hover:bg-gray-100 ${active ? 'bg-yellow-50' : ''}`}
        onClick={() => seekToTime(p.start)}
      >
        <span className="me-2 font-mono text-xs text-gray-400" dir="ltr">{formatChapterTime(p.start)}</span>
        {speaker && <bdi className="me-2 text-xs font-medium text-gray-500">{speaker}:</bdi>}
        {p.text}
      </p>
    </>
  );
});

Row.displayName = 'AiTranscriptRow';

// the text, following the player (the playing paragraph highlighted); only in the browser, once the markup is here
const AiText = ({ markup, paragraphs }) => {
  const { t }    = useTranslation();
  const chapters = useMemo(() => getChapters(markup), [markup]);
  const { time } = useCurrentChapter(chapters);

  // paragraph I -> the chapter starting at it (and its index)
  const chapterAt = useMemo(() => {
    const res = {};
    chapters.forEach((c, idx) => (res[c.p_start] = { chapter: c, idx }));
    return res;
  }, [chapters]);

  let activeI = null;
  for (const p of paragraphs) {
    if (p.start <= time) activeI = p.i;
    else break;
  }

  let prevSpeaker = null;
  return (
    <div className="mx-auto w-full max-w-[650px] px-2 py-3">
      <div className="mb-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
        <AiBadge className="mb-1" />
        <div>{t('lesson-flow.ai.transcript')}</div>
      </div>
      <div dir={getLanguageDirection(markup.language)} lang={markup.language}>
        {
          paragraphs.map(p => {
            const at      = chapterAt[p.i];
            const changed = p.speaker !== prevSpeaker || !!at;
            prevSpeaker   = p.speaker;
            const speaker = changed && p.speaker ? t(`lesson-flow.speakers.${p.speaker}`, { defaultValue: '' }) : '';
            return (
              <Row key={p.i} p={p} chapter={at?.chapter} chapterIdx={at?.idx} speaker={speaker}
                active={p.i === activeI} />
            );
          })
        }
      </div>
    </div>
  );
};

/**
 * The text archive-stt heard for the subject, if it has no transcript ("tamlil") in that language: {markup,
 * paragraphs} (no paragraphs: nothing to show). Fetches the markup for any unit (a lesson, a clip, ...) and registers
 * its language in textPage (`aiTranscript`), so the transcript's languages offer it.
 */
export const useAiTranscript = () => {
  const subject  = useSelector(textPageGetSubjectSelector);
  const byId     = useSelector(assetsGetMarkupByIdSelector);
  const dispatch = useDispatch();
  const uid      = subject?.id;
  const entry    = uid ? byId[uid] : undefined;

  useEffect(() => {
    if (uid && !entry) dispatch(actions.fetchMarkup(uid));
  }, [uid, entry, dispatch]);

  const markup    = entry?.data;
  const hasTamlil = !!markup?.language
    && (subject?.files || []).some(f => transcriptionFileFilter(f) && f.language === markup.language);

  const paragraphs = useMemo(() => (
    markup && !markup.transcript && !hasTamlil && Array.isArray(markup.paragraphs)
      ? markup.paragraphs.filter(p => p.text)
      : []
  ), [markup, hasTamlil]);

  const language = paragraphs.length > 0 ? markup.language : null;
  useEffect(() => {
    if (uid && language) dispatch(textPageActions.setAiTranscript({ uid, language }));
  }, [uid, language, dispatch]);

  return { markup, paragraphs };
};

/**
 * The lesson's text from archive-stt, for a lesson without a transcript ("tamlil"): the heard words by paragraph,
 * with speakers and chapters, marked as generated with AI. Shown only when the markup was built from the audio
 * (no transcript then) and MDB still has no transcript in the markup's language; otherwise `fallback`.
 */
const AiTranscript = ({ fallback = null }) => {
  const { markup, paragraphs } = useAiTranscript();
  if (paragraphs.length === 0) return fallback;
  return <AiText markup={markup} paragraphs={paragraphs} />;
};

export default AiTranscript;
