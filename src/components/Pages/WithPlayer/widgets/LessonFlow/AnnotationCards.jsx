import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import Link from '../../../../Language/MultiLanguageLink';
import { canonicalLink } from '../../../../../helpers/links';
import { formatChapterTime } from './helper';
import { seekToTime } from './actions';
import { CLIP_COLOR, DRAWING_COLOR, clipColor } from './annotations';
import AiBadge from './AiBadge';

export const ClipIcon = ({ size = 14, color = CLIP_COLOR }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round"
    aria-hidden="true" className="shrink-0">
    <circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" />
    <line x1="20" y1="4" x2="8.12" y2="15.88" /><line x1="14.47" y1="14.48" x2="20" y2="20" />
    <line x1="8.12" y1="8.12" x2="12" y2="12" />
  </svg>
);

export const DrawingIcon = ({ size = 14, color = DRAWING_COLOR }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round"
    aria-hidden="true" className="shrink-0">
    <rect x="3" y="4" width="18" height="13" rx="1" /><line x1="12" y1="17" x2="12" y2="21" />
  </svg>
);

const span = a => `${formatChapterTime(a.start)}–${formatChapterTime(a.end)}`;

// a clip of the lesson: its unit's title, where it is, play from its start, open the clip's page
export const ClipCard = ({ clip, annotations }) => {
  const { t } = useTranslation();
  const unit  = annotations.clipUnit(clip.uid);
  const title = annotations.clipTitle(clip);
  const kind  = t(clip.source === 'link' ? 'lesson-flow.highlight' : 'lesson-flow.clip');
  const text  = annotations.clipText(clip);
  const [open, setOpen] = useState(false);

  return (
    <div className="my-1 mx-2 rounded-md border border-purple-200 bg-purple-50 px-2 py-1.5">
      <div className="flex items-center gap-2">
        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: clipColor(clip, 0.9) }} aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium" dir="auto">{title}</span>
          <span className="block text-xs text-gray-600" dir="ltr">
            {title !== kind && `${kind} · `}{span(clip)}
          </span>
        </span>
        {
          text && (
            <button type="button" data-no-follow="1" onClick={() => setOpen(!open)} aria-expanded={open}
              className="shrink-0 rounded px-1.5 py-1 text-xs text-purple-800 hover:bg-purple-100">
              {t(open ? 'lesson-flow.hide-text' : 'lesson-flow.show-text')}
            </button>
          )
        }
        <button
          type="button"
          data-no-follow="1"
          onClick={() => seekToTime(clip.start)}
          title={t('lesson-flow.play-from', { time: formatChapterTime(clip.start) })}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-purple-200 bg-white hover:bg-purple-100"
        >
          <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><polygon points="7,4 20,12 7,20" fill={CLIP_COLOR} /></svg>
          <span className="sr-only">{t('lesson-flow.play-from', { time: formatChapterTime(clip.start) })}</span>
        </button>
        {
          unit && (
            <Link to={canonicalLink(unit)} className="shrink-0 text-xs text-blue-700 hover:underline" data-no-follow="1">
              {t('lesson-flow.open-clip')}
            </Link>
          )
        }
      </div>
      {open && text && <p className="m-0 mt-1.5 whitespace-pre-line px-1 text-sm leading-relaxed text-gray-800" dir="auto">{text}</p>}
    </div>
  );
};

// the stages of a drawing as a strip: done (up to `upTo`) and to come
export const StageBar = ({ drawing, upTo, className = '' }) => (
  <span className={`flex gap-0.5 ${className}`} aria-hidden="true">
    {
      drawing.stages.map((s, i) => (
        <span key={s.name} className="h-1 flex-1 rounded-sm" style={{ maxWidth: 18, background: i <= upTo ? DRAWING_COLOR : '#a5f3fc' }} />
      ))
    }
  </span>
);

// a drawing of the lesson: thumbnail of its last stage, where it is, its stages; opens the stage viewer
export const DrawingCard = ({ drawing, annotations }) => {
  const { t }           = useTranslation();
  const [open, setOpen] = useState(false);
  const src             = annotations.imageUrl(drawing.image);

  return (
    <div className="my-1 mx-2 flex items-center gap-2 rounded-md border border-cyan-200 bg-cyan-50 p-1.5">
      <button type="button" data-no-follow="1" onClick={() => setOpen(true)} className="shrink-0"
        title={t('lesson-flow.open-drawing')}>
        {
          src
            ? <img src={src} alt="" loading="lazy" className="h-14 w-24 rounded bg-white object-contain" />
            : <span className="flex h-14 w-24 items-center justify-center rounded bg-white"><DrawingIcon size={20} /></span>
        }
      </button>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-cyan-800">{t('lesson-flow.drawing', { n: drawing.n })}</span>
        <span className="block text-xs text-gray-600">
          <span dir="ltr">{span(drawing)}</span> · {t('lesson-flow.stages', { count: drawing.stages.length })}
        </span>
        <StageBar drawing={drawing} upTo={drawing.stages.length - 1} className="mt-1" />
      </span>
      <button
        type="button"
        data-no-follow="1"
        onClick={() => setOpen(true)}
        className="shrink-0 rounded-md border border-cyan-200 bg-white px-2 py-1 text-xs text-cyan-800 hover:bg-cyan-100"
      >
        {t('lesson-flow.open')}
      </button>
      {open && <DrawingViewer drawing={drawing} annotations={annotations} onClose={() => setOpen(false)} />}
    </div>
  );
};

/**
 * A drawing's stages full screen: one at a time (arrows, the strip below), each with its time in the lesson and
 * "play from".
 */
export const DrawingViewer = ({ drawing, annotations, onClose, initial = drawing.stages.length - 1 }) => {
  const { t }       = useTranslation();
  const [i, setI]   = useState(initial);
  const { stages } = drawing;
  const stage       = stages[i];
  const last        = stages.length - 1;

  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setI(x => Math.min(last, x + 1));
      if (e.key === 'ArrowLeft') setI(x => Math.max(0, x - 1));
    };

    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, last]);

  if (typeof document === 'undefined') return null;

  const play = () => {
    seekToTime(stage.start);
    onClose();
  };

  const navBtn = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-gray-600 text-gray-200 hover:bg-gray-800 disabled:opacity-30';

  return createPortal(
    <div className="fixed inset-0 z-[1000] flex flex-col gap-3 bg-gray-900/95 p-4 text-gray-100 sm:p-6" role="dialog"
      aria-modal="true" aria-label={t('lesson-flow.drawing', { n: drawing.n })}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-lg font-semibold">
            {t('lesson-flow.drawing', { n: drawing.n })} · {t('lesson-flow.stage', { n: i + 1, total: stages.length })}
          </div>
          <div className="text-sm text-gray-300" dir="ltr">{span(stage)}</div>
        </div>
        <AiBadge dark />
        <button type="button" onClick={play}
          className="flex items-center gap-2 rounded-md bg-cyan-700 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-800">
          <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><polygon points="7,4 20,12 7,20" fill="#fff" /></svg>
          {t('lesson-flow.play-from', { time: formatChapterTime(stage.start) })}
        </button>
        <button type="button" onClick={onClose} className={navBtn} aria-label={t('lesson-flow.close')}>✕</button>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center gap-3">
        <button type="button" className={navBtn} disabled={i === 0} onClick={() => setI(i - 1)}
          aria-label={t('lesson-flow.prev-stage')}><span className="rtl:rotate-180">‹</span></button>
        <img src={annotations.imageUrl(stage) || ''} alt={t('lesson-flow.stage', { n: i + 1, total: stages.length })}
          className="max-h-full min-w-0 max-w-full rounded bg-white object-contain" />
        <button type="button" className={navBtn} disabled={i === last} onClick={() => setI(i + 1)}
          aria-label={t('lesson-flow.next-stage')}><span className="rtl:rotate-180">›</span></button>
      </div>

      {
        stages.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {
              stages.map((s, k) => (
                <button
                  key={s.name}
                  type="button"
                  onClick={() => setI(k)}
                  className={`flex w-28 shrink-0 flex-col gap-1 rounded-md border-2 p-1 text-start ${k === i ? 'border-cyan-400 bg-cyan-900/40' : 'border-gray-700 bg-gray-800/80'}`}
                >
                  <img src={annotations.imageUrl(s) || ''} alt="" loading="lazy" className="h-14 w-full rounded bg-white object-contain" />
                  <span className="text-xs text-gray-300" dir="ltr">{formatChapterTime(s.start)}</span>
                </button>
              ))
            }
          </div>
        )
      }
    </div>,
    document.body
  );
};
