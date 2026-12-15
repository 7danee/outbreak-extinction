// User settings: persisted to localStorage, lifted into <App/> so the HUD and
// menu can actually react to them.
export interface Settings {
  toggles: {
    hints: boolean; // show in-world "press E" prompts
    crosshair: boolean; // centered reticle while deployed
    streamer: boolean; // hide name + Discord in the UI
    reduceMotion: boolean; // disable UI animations
  };
  sliders: {
    hudscale: number; // 80–120 (%)
  };
}

const STORE_KEY = 'obext.settings';

export const DEFAULT_SETTINGS: Settings = {
  toggles: { hints: true, crosshair: true, streamer: false, reduceMotion: false },
  sliders: { hudscale: 100 },
};

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return {
      toggles: { ...DEFAULT_SETTINGS.toggles, ...parsed.toggles },
      sliders: { ...DEFAULT_SETTINGS.sliders, ...parsed.sliders },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}
