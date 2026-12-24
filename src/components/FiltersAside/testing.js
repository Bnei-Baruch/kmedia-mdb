// Filter panel state for tests: the values the backend counted (tree) and their counts (byId).
export const asideState = (namespace, name, byId) => ({
  filtersAside: { [namespace]: { [name]: { tree: Object.keys(byId), byId } } }
});

export const values = (store, namespace, name) => store.getState().filters[namespace]?.[name]?.values;
