import { useEffect, useRef } from 'react';
import { SkinViewer } from 'skinview3d';
import type { Skin } from '../../common/api';

/** The player's skin in 3D. It only redraws when something changes, so it costs nothing while idle. */
export function SkinPreview({ skin, cape, width, height }: { skin: Skin; cape?: string; width: number; height: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvas.current) return;
    let viewer: SkinViewer;
    try {
      viewer = new SkinViewer({ canvas: canvas.current, width, height, renderPaused: true, zoom: 0.85 });
    } catch (error) {
      void window.launcher.logError(`3D preview unavailable: ${String(error)}`);
      return;
    }
    viewer.controls.enableZoom = false;
    // A cape is on the back, so turn the player round when there is one.
    viewer.playerObject.rotation.y = cape ? Math.PI - 0.55 : 0.45;
    const draw = () => viewer.render();
    viewer.controls.addEventListener('change', draw);
    void viewer
      .loadSkin(skin.dataUrl, { model: skin.model === 'slim' ? 'slim' : 'default' })
      .then(() => (cape ? viewer.loadCape(cape) : undefined))
      .then(() => {
        if (!viewer.disposed) draw();
      })
      .catch((error) => window.launcher.logError(`Skin preview failed: ${String(error)}`));
    return () => {
      viewer.controls.removeEventListener('change', draw);
      viewer.dispose();
    };
  }, [skin.dataUrl, skin.model, cape, width, height]);

  return <canvas ref={canvas} aria-label="Skin preview, drag to turn" className="cursor-grab active:cursor-grabbing" />;
}
