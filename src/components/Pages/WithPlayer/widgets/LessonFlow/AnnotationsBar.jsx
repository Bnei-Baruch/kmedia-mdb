import { useContext, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

import useLessonMarkup from './useLessonMarkup';
import { formatChapterTime } from './helper';
import { DRAWING_COLOR, activeAt, clipColor } from './annotations';
import { DeviceInfoContext } from '../../../../../helpers/app-contexts';
import { playerGetFileSelector } from '../../../../../redux/selectors';

// in .controls__slider every descendant is position:absolute; text blocks inside the tooltip opt out
const STATIC = { position: 'static' };

/**
 * Clips and drawings of the lesson over the player progress bar (rendered inside .slider__wrapper), above the
 * chapters: clips in one row, translucent, each its own hue (overlaps show darker); drawings in a row under them.
 * On mobile only their starts, as dots. Hover: the clip's title / the drawing's thumbnail.
 */
const AnnotationsBar = () => {
  const markup = useLessonMarkup();
  const file   = useSelector(playerGetFileSelector);

  const annotations = markup?.annotations;
  const duration    = file?.duration || markup?.media?.duration_s;
  if (!annotations || !duration) return null;

  return <Lanes annotations={annotations} duration={duration} />;
};

const CLIP_TOP    = -18;
const DRAWING_TOP = -11;
const ROW_H       = 5;

const Lanes = ({ annotations, duration }) => {
  const { t }             = useTranslation();
  const { isMobile }      = useContext(DeviceInfoContext);
  const ref               = useRef(null);
  const [hover, setHover] = useState(null);
  const { clips, drawings } = annotations;

  const pct = sec => `${Math.min(100, Math.max(0, (100 * sec) / duration))}%`;

  const handleMove = e => {
    if (isMobile || !ref.current) return;
    const { left, top, width } = ref.current.getBoundingClientRect();
    const x    = Math.min(Math.max(0, e.clientX - left), width);
    const time = (x / width) * duration;
    // the row under the pointer: clips above, drawings below
    const row  = e.clientY - top < (DRAWING_TOP - CLIP_TOP) + 2 ? 'clips' : 'drawings';
    const here = activeAt(row === 'clips' ? clips : drawings, time);
    setHover(here.length ? { x, row, here } : null);
  };

  const bar = (a, top, background) => (
    isMobile
      ? { left: pct(a.start), top: `${top}px`, width: '6px', height: '6px', marginLeft: '-3px', borderRadius: '50%', background }
      : { left: pct(a.start), top: `${top}px`, width: pct(a.end - a.start), height: `${ROW_H}px`, borderRadius: '3px', background }
  );

  return (
    <div
      ref={ref}
      className="slider__annotations"
      style={{ left: 0, right: 0, top: `${CLIP_TOP - 2}px`, height: `${(DRAWING_TOP - CLIP_TOP) + ROW_H + 4}px` }}
      onMouseMove={handleMove}
      onMouseLeave={() => setHover(null)}
    >
      {clips.map(c => <div key={c.id} style={{ ...bar(c, 2, clipColor(c, isMobile ? 0.9 : 0.45)), pointerEvents: 'none' }} />)}
      {drawings.map(d => <div key={d.id} style={{ ...bar(d, DRAWING_TOP - CLIP_TOP + 2, DRAWING_COLOR), pointerEvents: 'none' }} />)}
      {
        hover && (
          <div
            className="pointer-events-none rounded bg-white p-1.5 text-xs text-gray-900 shadow-lg"
            style={{ left: hover.x, bottom: '100%', transform: 'translateX(-50%)', marginBottom: '6px', width: 'max-content', maxWidth: 260 }}
          >
            {
              hover.row === 'clips'
                ? hover.here.map(c => (
                  <span key={c.id} className="block truncate" dir="auto" style={STATIC}>
                    {annotations.clipTitle(c)}
                    <span className="ms-1 text-gray-500" dir="ltr" style={STATIC}>{formatChapterTime(c.start)}</span>
                  </span>
                ))
                : hover.here.map(d => (
                  <span key={d.id} className="block" style={STATIC}>
                    {
                      annotations.imageUrl(d.image) && (
                        <img src={annotations.imageUrl(d.image)} alt="" className="mb-1 block h-24 w-40 rounded bg-gray-50 object-contain" style={STATIC} />
                      )
                    }
                    <span className="block font-semibold" style={STATIC}>
                      {t('lesson-flow.drawing', { n: d.n })} · {t('lesson-flow.stages', { count: d.stages.length })}
                    </span>
                    <span className="block text-gray-600" dir="ltr" style={STATIC}>
                      {formatChapterTime(d.start)}–{formatChapterTime(d.end)}
                    </span>
                  </span>
                ))
            }
          </div>
        )
      }
    </div>
  );
};

export default AnnotationsBar;
