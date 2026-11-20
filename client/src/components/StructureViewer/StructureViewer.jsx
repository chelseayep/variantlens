import { useEffect, useMemo, useRef, useState } from 'react';
import {
  clearStructureOverpaint,
  setStructureOverpaint,
} from 'molstar/lib/mol-plugin-state/helpers/structure-overpaint';
import { Color } from 'molstar/lib/mol-util/color';
import { Viewer } from 'molstar/lib/apps/viewer/app';
import { QualityAssessmentPLDDTPreset } from 'molstar/lib/extensions/model-archive/quality-assessment/behavior';
import { Script } from 'molstar/lib/mol-script/script';
// Selection lives under query/, not next to structure/:
//   mol-model/structure/query/selection
// Re-exported from the structure barrel for a shorter import:
import {
  StructureElement,
  StructureProperties,
  StructureSelection,
} from 'molstar/lib/mol-model/structure';
import 'molstar/build/viewer/molstar.css';
import { useViewState } from '../../state/ViewState';
import { trackPositions } from '../../lib/customTracks';
import { RESIDUE_COLOR_THEME, ResidueColorThemeProvider } from './residueColorTheme';
import './styles.css';

// Swaps the base colouring: per-residue prediction colours, or pLDDT when
// colors is null. Custom-track overpaint sits on top and is unaffected.
async function applyColoring(plugin, colors) {
  const components = plugin.managers.structure.hierarchy.current.structures[0]?.components;
  if (!components?.length) return;
  await plugin.managers.structure.component.updateRepresentationsTheme(
    components,
    colors ? { color: RESIDUE_COLOR_THEME, colorParams: { colors } } : { color: 'plddt-confidence' },
  );
}

// Recolours each visible custom track's residues in its track colour, on top
// of the pLDDT colouring. Clears first, so hidden or deleted tracks disappear.
async function paintTracks(plugin, tracks) {
  const components = plugin.managers.structure.hierarchy.current.structures[0]?.components;
  if (!components?.length) return;

  await clearStructureOverpaint(plugin, components);
  for (const track of tracks) {
    if (track.visible === false) continue;
    const positions = trackPositions(track);
    if (!positions.length) continue;
    await setStructureOverpaint(plugin, components, Color.fromHexStyle(track.color), async (structure) => {
      const selection = Script.getStructureSelection(
        (Q) =>
          Q.struct.generator.atomGroups({
            'residue-test': Q.core.set.has([Q.set(...positions), Q.ammp('label_seq_id')]),
          }),
        structure,
      );
      return StructureSelection.toLociWithSourceUnits(selection);
    });
  }
}

function highlightResidue(plugin, position) {
  const structure =
    plugin.managers.structure.hierarchy.current.structures[0]?.cell.obj?.data;

  if (!structure || position == null) {
    plugin.managers.interactivity.lociHighlights.clearHighlights();
    return;
  }

  const selection = Script.getStructureSelection(
    (Q) =>
      Q.struct.generator.atomGroups({
        'residue-test': Q.core.rel.eq([
          Q.struct.atomProperty.macromolecular.label_seq_id(),
          position,
        ]),
      }),
    structure,
  );

  if (StructureSelection.isEmpty(selection)) return;

  const loci = StructureSelection.toLociWithSourceUnits(selection);
  plugin.managers.interactivity.lociHighlights.highlightOnly({ loci });
  plugin.managers.camera.focusLoci(loci);
}


// Frames the camera on residues from…to.
function focusRange(plugin, range) {
  const structure =
    plugin.managers.structure.hierarchy.current.structures[0]?.cell.obj?.data;
  if (!structure) return;

  const selection = Script.getStructureSelection(
    (Q) =>
      Q.struct.generator.atomGroups({
        'residue-test': Q.core.rel.inRange([
          Q.struct.atomProperty.macromolecular.label_seq_id(),
          range.from,
          range.to,
        ]),
      }),
    structure,
  );

  if (StructureSelection.isEmpty(selection)) return;
  plugin.managers.camera.focusLoci(StructureSelection.toLociWithSourceUnits(selection));
}
// Residue number (label_seq_id, 1-based like UniProt) under a click, or null for
// clicks on empty space or on anything that is not a residue.
function residueAt(loci) {
  if (!StructureElement.Loci.is(loci)) return null;
  const location = StructureElement.Loci.getFirstLocation(loci);
  return location ? StructureProperties.residue.label_seq_id(location) : null;
}

// residueColors: hex colours indexed by residue number, or null for pLDDT.
export default function StructureViewer({ cifUrl, residueColors = null }) {
  const { selection, setSelection, customTracks, visibleRange } = useViewState();
  const molColors = useMemo(
    () => residueColors?.map((hex) => (hex ? Color.fromHexStyle(hex) : null)) ?? null,
    [residueColors],
  );
  const selectedPosition = selection?.position ?? null;
  const containerRef = useRef(null);
  const viewerRef = useRef(null);
  // True once the structure and its pLDDT colouring are in place.
  const [ready, setReady] = useState(false);
  // Overpaint calls are async; chaining them stops two updates interleaving.
  const paintQueue = useRef(Promise.resolve());
  const selectedPositionRef = useRef(selectedPosition);
  selectedPositionRef.current = selectedPosition;

  // Read through a ref so the Mol* subscription, made once per structure, always
  // sees the current selection.
  const onResidueClickRef = useRef(null);
  onResidueClickRef.current = (position) => {
    // Clicking the residue that is already selected keeps its chosen substitution.
    if (position !== selectedPositionRef.current) setSelection({ position, alt: null });
  };

  // Effect 1: create viewer + load structure when cifUrl changes.
  useEffect(() => {
    const host = containerRef.current;
    if (!host || !cifUrl) return;

    // A new node each run. Viewer.create calls createRoot on its target, and
    // StrictMode runs this effect twice on the same host.
    const container = document.createElement('div');
    container.className = 'structure-viewer-root';
    host.replaceChildren(container);

    let disposed = false;
    let viewer;
    let clickSubscription;

    Viewer.create(container, {
      layoutIsExpanded: false,
      layoutShowControls: false,
      layoutShowRemoteState: false,
      layoutShowSequence: false,
      layoutShowLog: false,
      layoutShowLeftPanel: false,
      viewportShowExpand: false,
      viewportShowSelectionMode: false,
      viewportShowAnimation: false,
    })
      .then(async (instance) => {
        if (disposed) {
          instance.dispose();
          return;
        }
        viewer = instance;
        viewerRef.current = instance;

        const themes = instance.plugin.representation.structure.themes.colorThemeRegistry;
        if (!themes.has(ResidueColorThemeProvider)) themes.add(ResidueColorThemeProvider);

        clickSubscription = instance.plugin.behaviors.interaction.click.subscribe(({ current }) => {
          const position = residueAt(current.loci);
          if (position != null) onResidueClickRef.current(position);
        });

        await instance.loadStructureFromUrl(cifUrl, 'mmcif');
        if (disposed) return;

        const structures = instance.plugin.managers.structure.hierarchy.current.structures;
        if (structures.length) {
          await instance.plugin.managers.structure.component.applyPreset(
            structures,
            QualityAssessmentPLDDTPreset,
          );
        }

        // Apply any selection that was already set while the CIF was loading.
        highlightResidue(instance.plugin, selectedPositionRef.current);
        setReady(true);
      })
      .catch((err) => {
        if (!disposed) console.error(err);
      });

    return () => {
      disposed = true;
      setReady(false);
      clickSubscription?.unsubscribe();
      viewerRef.current = null;
      viewer?.dispose();
      container.remove();
    };
  }, [cifUrl]);

  // Effect 2: update highlight when the heatmap selection changes.
  // Does not reload the structure.
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    highlightResidue(viewer.plugin, selectedPosition);
  }, [selectedPosition]);

  // Effect 3: switch between pLDDT and prediction colouring.
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!ready || !viewer) return;
    paintQueue.current = paintQueue.current
      .then(() => applyColoring(viewer.plugin, molColors))
      .catch((err) => console.error(err));
  }, [ready, molColors]);

  // Effect 4: colour custom-track residues whenever the tracks change.
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!ready || !viewer) return;
    paintQueue.current = paintQueue.current
      .then(() => paintTracks(viewer.plugin, customTracks))
      .catch((err) => console.error(err));
  }, [ready, customTracks]);

  // Effect 5: frame the visible range. 
  const framedRange = useRef(null);
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!ready || !viewer) return;
    
    // First load with no zoom: leave Mol*'s default framing alone.
    if (!visibleRange && !framedRange.current) return;

    const timer = setTimeout(() => {
      framedRange.current = visibleRange;
      if (visibleRange) focusRange(viewer.plugin, visibleRange);
      else viewer.plugin.managers.camera.reset();
    }, 250);

    return () => clearTimeout(timer);
  }, [ready, visibleRange?.from, visibleRange?.to]);

  return <div ref={containerRef} className="structure-viewer" />;
}
