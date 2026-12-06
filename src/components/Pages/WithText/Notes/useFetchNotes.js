import { useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';

import { loadNotes } from '../../../../redux/modules/myNotes';
import { textPageGetSubjectSelector, textPageGetFileSelector } from '../../../../redux/selectors';

export const useFetchNotes = () => {
  const subject      = useSelector(textPageGetSubjectSelector);
  const { language } = useSelector(textPageGetFileSelector);

  const dispatch = useDispatch();
  useEffect(() => {
    dispatch(loadNotes({ subject_uid: subject.id, language }));
  }, [subject.id, language, dispatch]);

  return null;
};
