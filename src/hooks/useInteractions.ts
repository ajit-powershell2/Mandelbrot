import { useEffect, useRef, useCallback } from 'react';
import { ViewState, pixelToComplex } from '../utils/mandelbrot';

interface UseInteractionsOptions {
  canvasRef: React.RefObject<HTMLCanvasElement>;
  view: ViewState;
  setView: React.Dispatch<React.SetStateAction<ViewState>>;
  resetView: () => void;
}

export function useInteractions({
  canvasRef,
  view,
  setView,
  resetView,
}: UseInteractionsOptions) {
  const viewRef = useRef(view);
  useEffect(() => { viewRef.current = view; }, [view]);

  const dragRef = useRef<{ x: number; y: number } | null>(null);

  const touchRef = useRef<{
    id1: number | null;
    lastDist: number;
    lastMidX: number;
    lastMidY: number;
  } | null>(null);

  const getCanvasXY = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    return {
      x: (clientX - rect.left) * dpr,
      y: (clientY - rect.top) * dpr,
    };
  }, [canvasRef]);

  const zoomAt = useCallback(
    (clientX: number, clientY: number, factor: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const { x, y } = getCanvasXY(clientX, clientY);
      const v = viewRef.current;
      const [cx, cy] = pixelToComplex(x, y, canvas.width, canvas.height, v);
      setView(prev => {
        const newZoom = Math.max(0.5, Math.min(1e12, prev.zoom * factor));
        const zoomRatio = newZoom / prev.zoom;
        return {
          ...prev,
          zoom: newZoom,
          centerX: cx - (cx - prev.centerX) / zoomRatio,
          centerY: cy - (cy - prev.centerY) / zoomRatio,
        };
      });
    },
    [canvasRef, getCanvasXY, setView]
  );

  // ── Mouse ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      dragRef.current = { x: e.clientX, y: e.clientY };
      canvas.style.cursor = 'grabbing';
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!dragRef.current) return;
      const dx = e.clientX - dragRef.current.x;
      const dy = e.clientY - dragRef.current.y;
      dragRef.current = { x: e.clientX, y: e.clientY };
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pxPerUnit = canvas.width / (3.5 / viewRef.current.zoom);
      setView(prev => ({
        ...prev,
        centerX: prev.centerX - (dx * dpr) / pxPerUnit,
        centerY: prev.centerY + (dy * dpr) / pxPerUnit,
      }));
    };

    const onMouseUp = () => {
      dragRef.current = null;
      canvas.style.cursor = 'grab';
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.25 : 0.8;
      zoomAt(e.clientX, e.clientY, factor);
    };

    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.style.cursor = 'grab';

    return () => {
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      canvas.removeEventListener('wheel', onWheel);
    };
  }, [canvasRef, setView, zoomAt]);

  // ── Touch ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const touchDist = (t0: Touch, t1: Touch) =>
      Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);

    const onTouchStart = (e: TouchEvent) => {
      e.preventDefault();
      if (e.touches.length === 1) {
        const t = e.touches[0];
        touchRef.current = {
          id1: null,
          lastDist: 0,
          lastMidX: t.clientX,
          lastMidY: t.clientY,
        };
      } else if (e.touches.length === 2) {
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        touchRef.current = {
          id1: t1.identifier,
          lastDist: touchDist(t0, t1),
          lastMidX: (t0.clientX + t1.clientX) / 2,
          lastMidY: (t0.clientY + t1.clientY) / 2,
        };
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      e.preventDefault();
      if (!touchRef.current) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pxPerUnit = canvas.width / (3.5 / viewRef.current.zoom);

      if (e.touches.length === 1 && touchRef.current.id1 === null) {
        const t = e.touches[0];
        const dx = t.clientX - touchRef.current.lastMidX;
        const dy = t.clientY - touchRef.current.lastMidY;
        touchRef.current.lastMidX = t.clientX;
        touchRef.current.lastMidY = t.clientY;
        setView(prev => ({
          ...prev,
          centerX: prev.centerX - (dx * dpr) / pxPerUnit,
          centerY: prev.centerY + (dy * dpr) / pxPerUnit,
        }));
      } else if (e.touches.length === 2) {
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        const d = touchDist(t0, t1);
        const midX = (t0.clientX + t1.clientX) / 2;
        const midY = (t0.clientY + t1.clientY) / 2;

        if (touchRef.current.lastDist > 0) {
          const factor = d / touchRef.current.lastDist;
          zoomAt(midX, midY, factor);
          const dx = midX - touchRef.current.lastMidX;
          const dy = midY - touchRef.current.lastMidY;
          setView(prev => ({
            ...prev,
            centerX: prev.centerX - (dx * dpr) / pxPerUnit,
            centerY: prev.centerY + (dy * dpr) / pxPerUnit,
          }));
        }

        touchRef.current.lastDist = d;
        touchRef.current.lastMidX = midX;
        touchRef.current.lastMidY = midY;
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      e.preventDefault();
      if (e.touches.length === 0) {
        touchRef.current = null;
      } else if (e.touches.length === 1) {
        const t = e.touches[0];
        touchRef.current = {
          id1: null,
          lastDist: 0,
          lastMidX: t.clientX,
          lastMidY: t.clientY,
        };
      }
    };

    canvas.addEventListener('touchstart', onTouchStart, { passive: false });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('touchend', onTouchEnd, { passive: false });
    canvas.addEventListener('touchcancel', onTouchEnd, { passive: false });

    return () => {
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onTouchEnd);
      canvas.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [canvasRef, setView, zoomAt]);

  // ── Keyboard ───────────────────────────────────────────────────────────────
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      switch (e.key) {
        case 'ArrowLeft':
          e.preventDefault();
          setView(prev => ({ ...prev, colorOffset: (prev.colorOffset - 0.05 + 1) % 1 }));
          break;
        case 'ArrowRight':
          e.preventDefault();
          setView(prev => ({ ...prev, colorOffset: (prev.colorOffset + 0.05) % 1 }));
          break;
        case 'ArrowUp':
          e.preventDefault();
          setView(prev => ({ ...prev, colorOffset: (prev.colorOffset + 0.02) % 1 }));
          break;
        case 'ArrowDown':
          e.preventDefault();
          setView(prev => ({ ...prev, colorOffset: (prev.colorOffset - 0.02 + 1) % 1 }));
          break;
        case '+': case '=':
          setView(prev => ({ ...prev, maxIter: Math.min(2048, prev.maxIter + 64) }));
          break;
        case '-':
          setView(prev => ({ ...prev, maxIter: Math.max(32, prev.maxIter - 64) }));
          break;
        case 'r': case 'R':
          resetView();
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setView, resetView]);
}
