import { useContext, useEffect, useMemo } from 'react';
import { useDispatch } from 'react-redux';

import TextLayoutWeb from '../../../../WithText/TextLayoutWeb';
import TranscriptionTabToolbarWeb from './TranscriptionTabToolbarWeb';
import { DeviceInfoContext } from '../../../../../../helpers/app-contexts';
import TranscriptionTabToolbarMobile from './TranscriptionTabToolbarMobile';
import { actions } from '../../../../../../redux/modules/textPage';
import { useInitTextUrl } from '../../../../WithText/hooks/useInitTextUrl';
import TextLayoutMobile from '../../../../WithText/TextLayoutMobile';
import { transcriptionFileFilter } from './helper';
import AiTranscript, { useAiTranscript } from './AiTranscript';
import NotFound from '../../../../../shared/NotFound';

const TranscriptionTab = ({ id }) => {
  const { isMobile } = useContext(DeviceInfoContext);

  const linkMemo = useMemo(() => ({ pathname: null, search: { activeTab: 'transcription' } }), []);
  useInitTextUrl(linkMemo);

  const dispatch = useDispatch();
  useAiTranscript(); // the AI transcript's language among the transcript's ones

  // no transcript: the text archive-stt heard (marked as AI), else "no transcript"
  const noContent = <AiTranscript fallback={<NotFound textKey="materials.transcription.no-content"/>}/>;

  useEffect(() => {
    dispatch(actions.setFileFilter(transcriptionFileFilter));
    return () => dispatch(actions.setFileFilter());
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="player_page_tab">
      {
        isMobile ? (
          <TextLayoutMobile id={id} toolbar={<TranscriptionTabToolbarMobile />} playerPage={true} noContent={noContent} />
        ) : (
          <TextLayoutWeb id={id} toolbar={<TranscriptionTabToolbarWeb />} playerPage={true} noContent={noContent} />
        )
      }
    </div>
  );
};

export default TranscriptionTab;
