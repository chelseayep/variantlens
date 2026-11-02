import { createContext, useContext, useMemo, useReducer } from 'react';

// View state shared by the heatmap, 3D viewer, tracks and evidence panel.
// Scoped to one protein: the explorer remounts the provider when the accession
// changes, so nothing here leaks from one protein to the next.

const initialState = {
  // { position (1-based), alt } or null.
  selection: null,
  // Filter values, keyed by filter name. Empty means "show everything".
  filters: {},
  // { from, to } (1-based, inclusive) or null for the whole sequence.
  visibleRange: null,
  // [{ id, name, color, items }]
  customTracks: [],
};

function reducer(state, action) {
  switch (action.type) {
    case 'select':
      return { ...state, selection: action.selection };
    case 'setFilters':
      return { ...state, filters: { ...state.filters, ...action.filters } };
    case 'resetFilters':
      return { ...state, filters: {} };
    case 'setVisibleRange':
      return { ...state, visibleRange: action.range };
    case 'addCustomTrack':
      return { ...state, customTracks: [...state.customTracks, action.track] };
    case 'removeCustomTrack':
      return { ...state, customTracks: state.customTracks.filter((t) => t.id !== action.id) };
    default:
      throw new Error(`unknown view action: ${action.type}`);
  }
}

const ViewStateContext = createContext(null);

export function ViewStateProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  // dispatch is stable, so the actions object only needs building once.
  const actions = useMemo(
    () => ({
      setSelection: (selection) => dispatch({ type: 'select', selection }),
      setFilters: (filters) => dispatch({ type: 'setFilters', filters }),
      resetFilters: () => dispatch({ type: 'resetFilters' }),
      setVisibleRange: (range) => dispatch({ type: 'setVisibleRange', range }),
      addCustomTrack: (track) => dispatch({ type: 'addCustomTrack', track }),
      removeCustomTrack: (id) => dispatch({ type: 'removeCustomTrack', id }),
    }),
    [],
  );

  const value = useMemo(() => ({ ...state, ...actions }), [state, actions]);
  return <ViewStateContext.Provider value={value}>{children}</ViewStateContext.Provider>;
}

export function useViewState() {
  const value = useContext(ViewStateContext);
  if (!value) throw new Error('useViewState must be used inside <ViewStateProvider>');
  return value;
}
