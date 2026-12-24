import { actions as sourcesActions } from '../redux/modules/sources';
import { loadSQData } from '../redux/modules/mdb';

/**
 * The server leaves the sources tree out of window.__data: the page names its own, cached file and starts
 * loading it in window.__sources (server/sourcesTree.js). It must be in the store before hydrateRoot, since
 * the server rendered names and paths from it. If the file failed, the tree is asked from the backend.
 */
export const receiveSourcesTree = async (dispatch, pending) => {
  if (!pending) return;

  const tree = await pending;
  if (tree?.byId) {
    dispatch(sourcesActions.hydrateSources(tree));
    return;
  }

  await dispatch(loadSQData());
};
