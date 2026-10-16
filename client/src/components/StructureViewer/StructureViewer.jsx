import { useEffect, useRef } from 'react';
import { Viewer } from 'molstar/lib/apps/viewer/app';
import { QualityAssessmentPLDDTPreset } from 'molstar/lib/extensions/model-archive/quality-assessment/behavior';
import 'molstar/build/viewer/molstar.css';
import './styles.css';

export default function StructureViewer({ cifUrl }) {
  const containerRef = useRef(null);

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
    }).then(async (instance) => {
      if (disposed) {
        instance.dispose();
        return;
      }
      viewer = instance;
      // loadStructureFromUrl adds the model to the hierarchy the viewport draws.
      // The manual createModel path downloads the file and leaves the canvas empty.
      await instance.loadStructureFromUrl(cifUrl, 'mmcif');
      if (disposed) return;
      const structures = instance.plugin.managers.structure.hierarchy.current.structures;
      if (structures.length) {
        await instance.plugin.managers.structure.component.applyPreset(
          structures,
          QualityAssessmentPLDDTPreset,
        );
      }
    }).catch((err) => {
      if (!disposed) console.error(err);
    });

    return () => {
      disposed = true;
      viewer?.dispose();
      container.remove();
    };
  }, [cifUrl]);

  return <div ref={containerRef} className="structure-viewer" />;
}