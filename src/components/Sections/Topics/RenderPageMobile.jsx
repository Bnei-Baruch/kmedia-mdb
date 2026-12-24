import { Fragment, useState } from 'react';
import { useSelector } from 'react-redux';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Dialog } from '@headlessui/react';

import Filters from './Filters';
import VideoList from './VideoList';
import TextList from './TextList';
import FilterLabels from '../../FiltersAside/FilterLabels';
import HelmetsBasic from '../../shared/Helmets/Basic';
import { getBreadCrumbSection, topicDescription, TOPIC_H1_CLASS } from './helper';
import Link from '../../Language/MultiLanguageLink';
import {
  tagsGetPathByIDSelector,
  settingsGetUIDirSelector,
  settingsGetLeftRightByDirSelector
} from '../../../redux/selectors';

const RenderPageMobile = () => {
  const { id } = useParams();
  const { t }  = useTranslation();

  const [openFilters, setOpenFilters] = useState(false);

  const getPathByID = useSelector(tagsGetPathByIDSelector);
  const uiDir       = useSelector(settingsGetUIDirSelector);
  const leftRight   = useSelector(settingsGetLeftRightByDirSelector);

  const tagPath = getPathByID(id);

  const breadCrumbSections = [{ id: '', label: t('nav.sidebar.topics') }, ...tagPath].map(getBreadCrumbSection).filter(Boolean);
  const breadCrumbIcon     = leftRight === 'right' ? 'chevron_right' : 'chevron_left';
  const closeFilters       = () => setOpenFilters(false);

  return <>
    <Dialog open={openFilters} onClose={closeFilters} className={`relative ${uiDir}`}>
      <div className="fixed inset-0 bg-black/30" aria-hidden="true" />
      <div className="fixed inset-0 flex items-center justify-center p-4" dir={uiDir}>
        <Dialog.Panel className="bg-white rounded-lg shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col">
          <button
            aria-label={t('buttons.close')}
            className="absolute top-2 end-2 p-1"
            onClick={closeFilters}
          >
            <span className="material-symbols-outlined" data-icon="close" aria-hidden="true" />
          </button>
          <div className="filters-aside-wrapper overflow-y-auto flex-1 p-4">
            <Filters
              namespace={`topics_${id}`}
              baseParams={{ tag: id }}
            />
          </div>
          <div className="flex justify-end p-4 border-t">
            <button
              className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600"
              onClick={closeFilters}
            >
              {t('buttons.close')}
            </button>
          </div>
        </Dialog.Panel>
      </div>
    </Dialog>
    <HelmetsBasic
      title={breadCrumbSections[breadCrumbSections.length - 1]?.content}
      description={topicDescription(breadCrumbSections, t)}
    />
    <div className=" px-4  topics">
      <nav>
        <ol className="flex flex-wrap items-center text-2xl">
          {breadCrumbSections.map((section, i) => (
            <Fragment key={section.key}>
              {i > 0 && (
                <li className="mx-1">
                  <span className="material-symbols-outlined text-base" data-icon={breadCrumbIcon} aria-hidden="true" />
                </li>
              )}
              <li>
                {section.active
                  ? <h1 className={TOPIC_H1_CLASS}>{section.content}</h1>
                  : <Link to={section.to}>{section.content}</Link>
                }
              </li>
            </Fragment>
          ))}
        </ol>
      </nav>
      <button
        aria-label={t('filters.filters')}
        className="float-right border border-gray-300 rounded px-3 py-1.5 bg-white hover:bg-gray-50"
        onClick={() => setOpenFilters(true)}
      >
        <span className="material-symbols-outlined" data-icon="filter_list" aria-hidden="true" />
      </button>
      <hr />
      <FilterLabels namespace={`topics_${id}`} />
      <VideoList />
      <TextList />
    </div>
  </>;
};

export default RenderPageMobile;
