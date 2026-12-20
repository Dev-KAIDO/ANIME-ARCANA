import { useEffect, useState } from 'react';
import { CheckCircle2, Hand, X } from 'lucide-react';

interface CalibrationModalProps {
  open: boolean;
  onComplete: (sensitivity: number) => void;
  onClose: () => void;
}

const CALIBRATION_DURATION_SEC = 5;

export function CalibrationModal({ open, onComplete, onClose }: CalibrationModalProps) {
  const [elapsed, setElapsed] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!open) {
      setElapsed(0);
      setDone(false);
      return;
    }
    const start = performance.now();
    const id = window.setInterval(() => {
      const sec = (performance.now() - start) / 1000;
      if (sec >= CALIBRATION_DURATION_SEC) {
        setElapsed(CALIBRATION_DURATION_SEC);
        setDone(true);
        window.clearInterval(id);
        window.setTimeout(() => onComplete(1.0), 650);
      } else {
        setElapsed(sec);
      }
    }, 60);
    return () => window.clearInterval(id);
  }, [open, onComplete]);

  if (!open) return null;

  const pct = Math.min(100, (elapsed / CALIBRATION_DURATION_SEC) * 100);
  const remaining = Math.max(0, Math.ceil(CALIBRATION_DURATION_SEC - elapsed));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/72 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Hand Tracking Calibration"
    >
      <div className="arcana-panel relative w-full max-w-sm rounded-3xl border border-sky-300/35 p-6 text-center text-slate-100 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Skip calibration"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full border-2 border-sky-300/55 bg-sky-500/18 shadow-[0_0_26px_rgba(56,232,255,0.35)]">
          {done ? (
            <CheckCircle2 className="h-8 w-8 text-emerald-300" />
          ) : (
            <Hand className="h-8 w-8 text-sky-200" />
          )}
        </div>

        <h2 className="font-display text-xl font-bold tracking-wider text-white">
          {done ? 'CALIBRATED!' : 'HAND CALIBRATION'}
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
          {done
            ? 'Lighting & palm distance tuned. Ready to cast anime hand signs.'
            : 'Hold an open palm facing your webcam in good lighting for 5 seconds.'}
        </p>

        {/* Live Progress Ring / Bar */}
        <div className="mt-5">
          <div className="font-mono-hud mb-2 text-2xl font-black text-sky-200">
            {done ? '100%' : `${remaining}s`}
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/12">
            <div
              className="h-full origin-left rounded-full transition-transform duration-75"
              style={{
                transform: `scaleX(${pct / 100})`,
                background: done
                  ? 'linear-gradient(90deg, #10b981, #6ee7b7)'
                  : 'linear-gradient(90deg, #38bdf8, #818cf8)',
              }}
            />
          </div>
        </div>

        {!done && (
          <button
            type="button"
            onClick={onClose}
            className="mt-5 rounded-xl border border-white/15 bg-white/8 px-5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/16"
          >
            Skip Setup
          </button>
        )}
      </div>
    </div>
  );
}
