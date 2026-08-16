import { useRef, useEffect, useCallback, useState } from 'react';
import {
  ViewState,
  DEFAULT_VIEW,
  mandelbrotSmooth,
  pixelToComplex,
  iterToColor,
  dynamicMaxIter,
} from '../utils/mandelbrot';

interface UseMandelbrotReturn {
  canvasRef: React.RefObject<HTMLCanvasElement>;
  view: ViewState;
  setView: React.Dispatch<React.SetStateAction<ViewState>>;
  isRendering: boolean;
  resetView: () => void;
}

export function useMandelbrot(): UseMandelbrotReturn {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [view, setView] = useState<ViewState>(DEFAULT_VIEW);
  const [isRendering, setIsRendering] = useState(false);

  const renderIdRef = useRef(0);
  const animFrameRef = useRef<number>(0);

  const render = useCallback((canvas: HTMLCanvasElement, currentView: ViewState) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const safeCtx = ctx;
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const imageData = safeCtx.createImageData(width, height);
    const data = imageData.data;

    const maxIter = dynamicMaxIter(currentView.zoom, currentView.maxIter);
    const { colorOffset } = currentView;

    const renderId = ++renderIdRef.current;

    setIsRendering(true);

    // Chunk-based rendering to keep UI responsive (process rows in batches)
    const CHUNK = 32;
    let row = 0;

    function renderChunk() {
      if (renderIdRef.current !== renderId) return; // stale render — abort

      const endRow = Math.min(row + CHUNK, height);
      for (let py = row; py < endRow; py++) {
        for (let px = 0; px < width; px++) {
          const [cx, cy] = pixelToComplex(px, py, width, height, currentView);
          const smooth = mandelbrotSmooth(cx, cy, maxIter);
          const [r, g, b] = iterToColor(smooth, maxIter, colorOffset);
          const idx = (py * width + px) * 4;
          data[idx] = r;
          data[idx + 1] = g;
          data[idx + 2] = b;
          data[idx + 3] = 255;
        }
      }
      row = endRow;

      if (row < height) {
        // Flush partial result so user sees progressive rendering
        safeCtx.putImageData(imageData, 0, 0);
        animFrameRef.current = requestAnimationFrame(renderChunk);
      } else {
        safeCtx.putImageData(imageData, 0, 0);
        if (renderIdRef.current === renderId) setIsRendering(false);
      }
    }

    cancelAnimationFrame(animFrameRef.current);
    animFrameRef.current = requestAnimationFrame(renderChunk);
  }, []);

  // Re-render whenever view changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    render(canvas, view);
    return () => {
      cancelAnimationFrame(animFrameRef.current);
    };
  }, [view, render]);

  // Resize observer with debounce
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let debounceTimer: ReturnType<typeof setTimeout>;

    const setSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w === 0 || h === 0) return;
      const newW = Math.round(w * dpr);
      const newH = Math.round(h * dpr);
      if (canvas.width !== newW || canvas.height !== newH) {
        canvas.width = newW;
        canvas.height = newH;
        render(canvas, view);
      }
    };

    const observer = new ResizeObserver(() => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(setSize, 100);
    });

    observer.observe(canvas);
    setSize(); // initial size

    return () => {
      observer.disconnect();
      clearTimeout(debounceTimer);
    };
  }, [view, render]);

  const resetView = useCallback(() => {
    setView(DEFAULT_VIEW);
  }, []);

  return { canvasRef, view, setView, isRendering, resetView };
}
