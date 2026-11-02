import { useDeferredValue, useMemo } from 'react';
import { evaluateFilters } from '../lib/filters';
import { useViewState } from '../state/ViewState';

/**
 * Applies the current filters to every substitution in `matrix`, client-side.
 * Filter values are deferred so dragging a slider stays smooth on long proteins:
 * React finishes the drag first and recomputes the 20×L pass mask afterwards.
 */
export default function useFilteredVariants({ matrix, alphaMissense, sequence, variantByKey }) {
  const { filters } = useViewState();
  const deferredFilters = useDeferredValue(filters);

  return useMemo(
    () =>
      evaluateFilters({ filters: deferredFilters, matrix, alphaMissense, sequence, variantByKey }),
    [deferredFilters, matrix, alphaMissense, sequence, variantByKey],
  );
}
