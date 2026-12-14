import { useTranslation } from 'react-i18next';

import TextListTemplate from '../../shared/ContentItem/TextListTemplate';
import { useTopicDashboard } from './useTopicDashboard';

const TextList = () => {
  const { t } = useTranslation();

  const { items: ids, textTotal } = useTopicDashboard().dashboard;

  const items = ids?.filter(x => !!x.isText) || [];

  return (
    <div className="p-[14px] topics_texts">
      <h3 className="font-lato! text-[18px] leading-[1.28571429em] font-bold text-black -mt-[2.57px] mb-[14px]">{`${t('topics.texts-title')} (${textTotal})`}</h3>
      {
        items?.map(({ cuID, lID }, i) => (<TextListTemplate cuID={cuID} lID={lID} key={i}/>))
      }
    </div>
  );
};


export default TextList;
