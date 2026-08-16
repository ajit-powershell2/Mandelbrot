import { useState, useRef, useEffect, useCallback } from 'react';
import { useMandelbrot } from '../hooks/useMandelbrot';
import { useInteractions } from '../hooks/useInteractions';
import { dynamicMaxIter } from '../utils/mandelbrot';

export default function MandelbrotExplorer() {
  const { canvasRef, view, setView, isRendering, resetView } = useMandelbrot();
  useInteractions({ canvasRef, view, setView, resetView });

  const [autoColor, setAutoColor] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const animRef = useRef<number>(0);
  const autoColorRef = useRef(autoColor);
  useEffect(() => { autoColorRef.current = autoColor; }, [autoColor]);

  // Auto-color animation loop
  useEffect(() => {
    if (!autoColor) {
      cancelAnimationFrame(animRef.current);
      return;
    }
    const tick = () => {
      if (!autoColorRef.current) return;
      setView(prev => ({ ...prev, colorOffset: (prev.colorOffset + 0.003) % 1 }));
      animRef.current = requestAnimationFrame(tick);
    };
    animRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animRef.current);
  }, [autoColor, setView]);

  const downloadImage = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `mandelbrot-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }, [canvasRef]);

  const effectiveIter = dynamicMaxIter(view.zoom, view.maxIter);

  const formatZoom = (z: number) => {
    if (z < 1000) return z.toFixed(2) + '×';
    if (z < 1e6) return (z / 1000).toFixed(2) + 'K×';
    if (z < 1e9) return (z / 1e6).toFixed(2) + 'M×';
    return (z / 1e9).toFixed(2) + 'B×';
  };

  const formatCoord = (n: number) => {
    if (Math.abs(n) < 0.001) return n.toExponential(3);
    return n.toFixed(6);
  };

  return (
    <div className="relative w-full h-full bg-black overflow-hidden select-none">
      {/* Full-screen canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full touch-none"
        style={{ display: 'block' }}
      />

      {/* Rendering indicator */}
      {isRendering && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <div className="w-8 h-8 border-2 border-white/20 border-t-white/80 rounded-full animate-spin" />
        </div>
      )}

      {/* ── Top-left info panel ─────────────────────────────────────────── */}
      <div className="absolute top-3 left-3 right-3 flex flex-col gap-1.5 pointer-events-none">
        <div className="flex flex-wrap gap-1.5">
          <InfoChip label="Zoom" value={formatZoom(view.zoom)} />
          <InfoChip label="Re" value={formatCoord(view.centerX)} />
          <InfoChip label="Im" value={formatCoord(view.centerY)} />
          <InfoChip label="Iter" value={`${effectiveIter}`} />
        </div>
      </div>

      {/* ── Bottom controls panel ───────────────────────────────────────── */}
      <div className="absolute bottom-0 left-0 right-0 pb-safe">
        <div className="mx-3 mb-3 flex flex-col gap-2">

          {/* Iteration slider */}
          <div className="bg-black/60 backdrop-blur-md rounded-2xl px-4 py-3 border border-white/10">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-white/60 text-xs font-medium tracking-wide uppercase">Detail</span>
              <span className="text-white/80 text-xs font-mono">{view.maxIter}</span>
            </div>
            <input
              type="range"
              min={32}
              max={2048}
              step={32}
              value={view.maxIter}
              onChange={e => setView(prev => ({ ...prev, maxIter: Number(e.target.value) }))}
              className="w-full h-1.5 appearance-none rounded-full cursor-pointer slider-track"
            />
          </div>

          {/* Action buttons */}
          <div className="flex gap-2">
            <ControlButton
              onClick={resetView}
              icon={<ResetIcon />}
              label="Reset"
              className="flex-1"
            />
            <ControlButton
              onClick={() => setAutoColor(v => !v)}
              icon={<PaletteIcon />}
              label={autoColor ? 'Stop' : 'Animate'}
              active={autoColor}
              className="flex-1"
            />
            <ControlButton
              onClick={downloadImage}
              icon={<DownloadIcon />}
              label="Save"
              className="flex-1"
            />
            <ControlButton
              onClick={() => setShowInstructions(v => !v)}
              icon={<InfoIcon />}
              label="Help"
              active={showInstructions}
              className="flex-1"
            />
          </div>
        </div>
      </div>

      {/* ── Instructions overlay ─────────────────────────────────────────── */}
      {showInstructions && (
        <div
          className="absolute inset-0 bg-black/70 backdrop-blur-sm flex items-end justify-center pb-safe z-20"
          onClick={() => setShowInstructions(false)}
        >
          <div
            className="w-full max-w-md mx-3 mb-24 bg-black/90 border border-white/15 rounded-2xl p-5 text-sm"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-white font-semibold text-base">Controls</h2>
              <button
                onClick={() => setShowInstructions(false)}
                className="text-white/50 hover:text-white transition-colors p-1 -mr-1 rounded-lg active:bg-white/10"
              >
                <CloseIcon />
              </button>
            </div>
            <div className="space-y-3">
              <Section title="Mobile">
                <Row icon="👆" label="Drag" desc="Pan around" />
                <Row icon="🤏" label="Pinch" desc="Zoom in / out" />
                <Row icon="🎚️" label="Slider" desc="Adjust detail level" />
              </Section>
              <Section title="Desktop">
                <Row icon="🖱️" label="Drag" desc="Pan around" />
                <Row icon="⚙️" label="Scroll" desc="Zoom in / out" />
                <Row icon="◀▶" label="Arrow keys" desc="Shift colors" />
                <Row icon="＋/−" label="± keys" desc="Adjust iterations" />
                <Row icon="R" label="R key" desc="Reset view" />
              </Section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Sub-components ──────────────────────────────────────────────────────────

function InfoChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-black/60 backdrop-blur-md border border-white/10 rounded-xl px-2.5 py-1 flex items-center gap-1.5">
      <span className="text-white/40 text-xs font-medium uppercase tracking-wide leading-none">{label}</span>
      <span className="text-white/90 text-xs font-mono leading-none">{value}</span>
    </div>
  );
}

interface ControlButtonProps {
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  className?: string;
}

function ControlButton({ onClick, icon, label, active, className = '' }: ControlButtonProps) {
  return (
    <button
      onClick={onClick}
      className={`
        flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-2xl
        border transition-all duration-150 active:scale-95
        ${active
          ? 'bg-white/20 border-white/30 text-white'
          : 'bg-black/60 border-white/10 text-white/70 hover:text-white hover:bg-white/10'
        }
        backdrop-blur-md min-h-[56px]
        ${className}
      `}
    >
      <span className="text-base leading-none">{icon}</span>
      <span className="text-[10px] font-medium tracking-wide leading-none">{label}</span>
    </button>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-white/40 text-xs uppercase tracking-widest mb-1.5 font-medium">{title}</p>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

function Row({ icon, label, desc }: { icon: string; label: string; desc: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-base w-6 text-center">{icon}</span>
      <span className="text-white/80 w-20 text-xs font-mono">{label}</span>
      <span className="text-white/50 text-xs">{desc}</span>
    </div>
  );
}

// ── Icons ───────────────────────────────────────────────────────────────────

function ResetIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  );
}

function PaletteIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
      <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
      <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
      <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
      <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}
