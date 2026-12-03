import { useContext, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

import Link from '../../../../Language/MultiLanguageLink';
import { canonicalLink } from '../../../../../helpers/links';
import { DeviceInfoContext } from '../../../../../helpers/app-contexts';
import { MT_AUDIO } from '../../../../../helpers/consts';
import { playerGetFileSelector } from '../../../../../redux/selectors';
import { activeAt, clipColor, stageAt } from './annotations';
import { ClipIcon, DrawingIcon, DrawingViewer, StageBar } from './AnnotationCards';
import AiBadge from './AiBadge';

// "this part is a clip": the clip(s) playing now, the first one's title and link
const ClipNow = ({ clips, annotations }) => {
  const { t } = useTranslation();
  const clip  = clips[0];
  const unit  = annotations.clipUnit(clip.uid);

  return (
    <div className="flex min-w-0 flex-[1_1_260px] items-center gap-2 rounded-md border border-purple-200 bg-purple-50 px-3 py-2">
      <ClipIcon size={18} />
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold uppercase tracking-wide text-purple-800">
          {t('lesson-flow.clip-now')}
          {clips.length > 1 && <span className="ms-1 normal-case">{t('lesson-flow.more-here', { count: clips.length - 1 })}</span>}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: clipColor(clip, 0.9) }} aria-hidden="true" />
          <span className="truncate text-sm font-medium" dir="auto">{annotations.clipTitle(clip)}</span>
        </span>
      </span>
      {
        unit && (
          <Link to={canonicalLink(unit)} className="shrink-0 py-2 text-xs text-blue-700 hover:underline">
            {t('lesson-flow.open-clip')}
          </Link>
        )
      }
    </div>
  );
};

/**
 * "Board now": the stage of the drawing on screen at `time`. Expanded (the image) when listening or on a phone —
 * in a video the board is seen anyway, so there it is a thumbnail line, expanded on a click.
 */
const DrawingNow = ({ drawing, time, annotations, expandedByDefault }) => {
  const { t }                   = useTranslation();
  const [expanded, setExpanded] = useState(null);
  const [viewer, setViewer]     = useState(false);
  const stage                   = stageAt(drawing, time);
  const idx                     = drawing.stages.indexOf(stage);
  const src                     = annotations.imageUrl(stage);
  const open                    = expanded ?? expandedByDefault;

  const title = (
    <span className="min-w-0 flex-1">
      <span className="block text-xs font-semibold uppercase tracking-wide text-cyan-800">{t('lesson-flow.drawing-now')}</span>
      <span className="block text-sm font-medium">
        {t('lesson-flow.drawing', { n: drawing.n })}
        {drawing.stages.length > 1 && <> · {t('lesson-flow.stage', { n: idx + 1, total: drawing.stages.length })}</>}
      </span>
    </span>
  );

  return (
    <div className={`rounded-md border border-cyan-200 bg-cyan-50 ${open ? 'w-full p-2' : 'flex-[1_1_260px] px-2 py-1.5'}`}>
      <div className="flex items-center gap-2">
        {
          !open && (
            <button type="button" onClick={() => setExpanded(true)} className="shrink-0" title={t('lesson-flow.show-drawing')}>
              {src ? <img src={src} alt="" className="h-11 w-[72px] rounded bg-white object-contain" /> : <DrawingIcon size={20} />}
            </button>
          )
        }
        {open && <DrawingIcon size={18} />}
        {title}
        <button
          type="button"
          onClick={() => setExpanded(!open)}
          aria-expanded={open}
          className="shrink-0 rounded-md px-2 py-2 text-xs text-cyan-800 hover:bg-cyan-100"
        >
          {t(open ? 'lesson-flow.hide-drawing' : 'lesson-flow.show-drawing')}
        </button>
      </div>
      {
        open && (
          <>
            <button type="button" onClick={() => setViewer(true)} className="mt-2 block w-full" title={t('lesson-flow.open-drawing')}>
              {
                src
                  ? <img src={src} alt={t('lesson-flow.drawing', { n: drawing.n })} className="mx-auto max-h-[60vh] w-full rounded border border-gray-200 bg-white object-contain" />
                  : <span className="flex h-40 items-center justify-center rounded bg-white"><DrawingIcon size={28} /></span>
              }
            </button>
            {drawing.stages.length > 1 && <StageBar drawing={drawing} upTo={idx} className="mt-2" />}
          </>
        )
      }
      {viewer && <DrawingViewer drawing={drawing} annotations={annotations} initial={idx} onClose={() => setViewer(false)} />}
    </div>
  );
};

// the clips and the drawing at `time`, under the player
const NowAnnotations = ({ annotations, time, aiBadge = false }) => {
  const { isMobile } = useContext(DeviceInfoContext);
  const file         = useSelector(playerGetFileSelector);

  if (!annotations) return null;
  const clips   = activeAt(annotations.clips, time);
  // the board shown last: a span ends with a tail after its last show, the next board may start in it
  const drawing = activeAt(annotations.drawings, time).at(-1);
  if (clips.length === 0 && !drawing) return null;

  return (
    <div className="my-2 flex flex-wrap items-center gap-2">
      {aiBadge && <AiBadge compact />}
      {clips.length > 0 && <ClipNow clips={clips} annotations={annotations} />}
      {
        drawing && (
          <DrawingNow
            key={drawing.id}
            drawing={drawing}
            time={time}
            annotations={annotations}
            expandedByDefault={isMobile || file?.type === MT_AUDIO}
          />
        )
      }
    </div>
  );
};

export default NowAnnotations;
