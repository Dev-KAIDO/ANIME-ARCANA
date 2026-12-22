import { Eye, Hand, Mic, Music, SlidersHorizontal, Volume2, X } from 'lucide-react';
import type { CameraMode, QualityLevel } from '../types/game';
import type { ArcanaSettings } from '../utils/settings';

interface SettingsModalProps {
  open: boolean;
  settings: ArcanaSettings;
  quality: QualityLevel;
  cameraMode: CameraMode;
  calibrated: boolean;
  onClose: () => void;
  onChangeSettings: (next: ArcanaSettings) => void;
  onSetQuality: (q: QualityLevel) => void;
  onToggleCameraMode: () => void;
  onOpenCalibration: () => void;
}

export function SettingsModal({
  open,
  settings,
  quality,
  cameraMode,
  calibrated,
  onClose,
  onChangeSettings,
  onSetQuality,
  onToggleCameraMode,
  onOpenCalibration,
}: SettingsModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Game Settings"
    >
      <div className="arcana-panel relative w-full max-w-sm rounded-3xl border border-white/20 p-6 text-slate-100 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close settings"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-300 transition-colors hover:bg-white/15 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-sky-300/40 bg-sky-500/20">
            <SlidersHorizontal className="h-5 w-5 text-sky-300" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold tracking-wider text-white">SETTINGS</h2>
            <p className="text-[11px] text-slate-300/80">Audio mix, graphics & hand tracking</p>
          </div>
        </div>

        {/* Audio Mixing */}
        <div className="mt-5 space-y-4">
          <label className="block">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-slate-200">
                <Volume2 className="h-3.5 w-3.5 text-sky-300" />
                SFX Volume
              </span>
              <span className="font-mono-hud text-[11px] text-sky-200">
                {Math.round(settings.sfxVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(settings.sfxVolume * 100)}
              onChange={(e) =>
                onChangeSettings({ ...settings, sfxVolume: Number(e.target.value) / 100 })
              }
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-sky-400"
            />
          </label>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-slate-200">
                <Music className="h-3.5 w-3.5 text-emerald-300" />
                World Ambience & Music
              </span>
              <button
                type="button"
                aria-pressed={settings.musicEnabled}
                onClick={() =>
                  onChangeSettings({ ...settings, musicEnabled: !settings.musicEnabled })
                }
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wide transition-colors ${
                  settings.musicEnabled
                    ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50'
                    : 'bg-white/10 text-slate-400'
                }`}
              >
                {settings.musicEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              disabled={!settings.musicEnabled}
              value={Math.round(settings.musicVolume * 100)}
              onChange={(e) =>
                onChangeSettings({ ...settings, musicVolume: Number(e.target.value) / 100 })
              }
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-emerald-400 disabled:opacity-40"
            />
          </div>

          <div className="flex items-center justify-between pt-0.5 text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-slate-200">
              <Mic className="h-3.5 w-3.5 text-rose-300" />
              Anime Voice Callouts
            </span>
            <button
              type="button"
              aria-pressed={settings.voiceCallouts}
              onClick={() =>
                onChangeSettings({ ...settings, voiceCallouts: !settings.voiceCallouts })
              }
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wide transition-colors ${
                settings.voiceCallouts
                  ? 'bg-rose-500/25 text-rose-200 ring-1 ring-rose-400/50'
                  : 'bg-white/10 text-slate-400'
              }`}
            >
              {settings.voiceCallouts ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        {/* Graphics Quality */}
        <div className="mt-5">
          <div className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
            Graphics Quality
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(['low', 'medium', 'high'] as QualityLevel[]).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onSetQuality(q)}
                className={`rounded-xl border py-2 text-xs font-semibold capitalize transition-all ${
                  quality === q
                    ? 'border-sky-300/75 bg-sky-500/25 text-white'
                    : 'border-white/12 bg-slate-950/45 text-slate-300 hover:bg-white/10'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Camera & Hand Tracking Calibration */}
        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={onToggleCameraMode}
            className="flex items-center justify-between rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-semibold text-slate-100 transition-colors hover:bg-white/12"
          >
            <span className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-sky-300" />
              Camera View
            </span>
            <span className="font-mono-hud text-sky-200">
              {cameraMode === 'first' ? '1st Person' : '3rd Person'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenCalibration}
            className="flex items-center justify-between rounded-xl border border-violet-300/40 bg-violet-500/15 px-3.5 py-2.5 text-xs font-semibold text-violet-100 transition-colors hover:bg-violet-500/28"
          >
            <span className="flex items-center gap-2">
              <Hand className="h-4 w-4 text-violet-300" />
              Hand Calibration Wizard
            </span>
            <span className="font-mono-hud text-[10px] text-violet-200">
              {calibrated ? 'Recalibrate' : '5s Setup'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
