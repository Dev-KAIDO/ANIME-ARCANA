export interface ArcanaSettings {
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
  musicEnabled: boolean;
  voiceCallouts: boolean;
}

export interface HandCalibration {
  calibrated: boolean;
  sensitivity: number; // 0.7..1.4
  updatedAt: number;
}

const SETTINGS_KEY = 'arcana_settings_v1';
const CALIB_KEY = 'arcana_hand_calib_v1';

export const DEFAULT_SETTINGS: ArcanaSettings = {
  sfxVolume: 0.85,
  musicVolume: 0.45,
  musicEnabled: true,
  voiceCallouts: false,
};

export const DEFAULT_CALIBRATION: HandCalibration = {
  calibrated: false,
  sensitivity: 1.0,
  updatedAt: 0,
};

export function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

export function sanitizeSettings(raw: Partial<ArcanaSettings> | null | undefined): ArcanaSettings {
  return {
    sfxVolume: clamp01(raw?.sfxVolume ?? DEFAULT_SETTINGS.sfxVolume),
    musicVolume: clamp01(raw?.musicVolume ?? DEFAULT_SETTINGS.musicVolume),
    musicEnabled:
      typeof raw?.musicEnabled === 'boolean' ? raw.musicEnabled : DEFAULT_SETTINGS.musicEnabled,
    voiceCallouts:
      typeof raw?.voiceCallouts === 'boolean' ? raw.voiceCallouts : DEFAULT_SETTINGS.voiceCallouts,
  };
}

export function loadSettings(): ArcanaSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return sanitizeSettings(JSON.parse(raw) as Partial<ArcanaSettings>);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: ArcanaSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(sanitizeSettings(settings)));
  } catch {
    // ignore storage errors in restricted iframes
  }
}

export function loadHandCalibration(): HandCalibration {
  try {
    const raw = localStorage.getItem(CALIB_KEY);
    if (!raw) return { ...DEFAULT_CALIBRATION };
    const parsed = JSON.parse(raw) as Partial<HandCalibration>;
    return {
      calibrated: Boolean(parsed.calibrated),
      sensitivity: Math.max(0.7, Math.min(1.4, Number(parsed.sensitivity) || 1.0)),
      updatedAt: Number(parsed.updatedAt) || 0,
    };
  } catch {
    return { ...DEFAULT_CALIBRATION };
  }
}

export function saveHandCalibration(calib: HandCalibration): void {
  try {
    localStorage.setItem(CALIB_KEY, JSON.stringify(calib));
  } catch {
    // ignore
  }
}
