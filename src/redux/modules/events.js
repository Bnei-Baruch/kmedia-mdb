import { createSlice } from '@reduxjs/toolkit';

// Only carries the setTab action for the url saga. The events page lists come
// from the lists and filtersAside modules.
const eventsSlice = createSlice({
  name        : 'events',
  initialState: {},

  reducers: {
    setTab: () => ({})
  }
});

export default eventsSlice.reducer;

export const { actions } = eventsSlice;

export const types = Object.fromEntries(new Map(
  Object.values(eventsSlice.actions).map(a => [a.type, a.type])
));
