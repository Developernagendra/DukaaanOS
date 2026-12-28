export type SoundCategory =
  | 'ORDER'
  | 'ADMIN_ORDER'
  | 'SHOP_REGISTRATION'
  | 'SUPPORT'
  | 'GENERAL';

export interface NotificationSoundPrefs {
  enabled: boolean;
  volume: number; // 0 to 1
  categories: Record<SoundCategory, boolean>;
}

const PREFS_KEY_PREFIX = 'dukaanos_notification_sound_prefs';
const DEFAULT_PREFS: NotificationSoundPrefs = {
  enabled: true,
  volume: 0.75,
  categories: {
    ORDER: true,
    ADMIN_ORDER: true,
    SHOP_REGISTRATION: true,
    SUPPORT: true,
    GENERAL: true,
  },
};

let audioCtx: AudioContext | null = null;
let audioUnlocked = false;
const playedNotificationIds = new Set<string>();

function getPrefsStorageKey(userKey?: string | null): string {
  const safe = userKey && String(userKey).trim() ? String(userKey).trim() : 'default';
  return `${PREFS_KEY_PREFIX}:${safe}`;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  return audioCtx;
}

export function loadSoundPrefs(userKey?: string | null): NotificationSoundPrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw =
      window.localStorage.getItem(getPrefsStorageKey(userKey)) ||
      window.localStorage.getItem(PREFS_KEY_PREFIX);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_PREFS.enabled,
      volume:
        typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
          ? Math.max(0, Math.min(1, parsed.volume))
          : DEFAULT_PREFS.volume,
      categories: {
        ORDER: typeof parsed.categories?.ORDER === 'boolean' ? parsed.categories.ORDER : true,
        ADMIN_ORDER:
          typeof parsed.categories?.ADMIN_ORDER === 'boolean'
            ? parsed.categories.ADMIN_ORDER
            : true,
        SHOP_REGISTRATION:
          typeof parsed.categories?.SHOP_REGISTRATION === 'boolean'
            ? parsed.categories.SHOP_REGISTRATION
            : true,
        SUPPORT: typeof parsed.categories?.SUPPORT === 'boolean' ? parsed.categories.SUPPORT : true,
        GENERAL: typeof parsed.categories?.GENERAL === 'boolean' ? parsed.categories.GENERAL : true,
      },
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function saveSoundPrefs(prefs: NotificationSoundPrefs, userKey?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getPrefsStorageKey(userKey), JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function isAudioUnlocked(): boolean {
  return audioUnlocked;
}

/**
 * Unlocks Web Audio API on an explicit user gesture to respect browser autoplay policies.
 */
export async function unlockAudio(): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;
  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    audioUnlocked = ctx.state === 'running';
    return audioUnlocked;
  } catch {
    return false;
  }
}

function playToneSequence(
  notes: Array<{ freq: number; start: number; duration: number; type?: OscillatorType }>,
  volume: number
): boolean {
  const ctx = getAudioContext();
  if (!ctx || ctx.state !== 'running') return false;

  try {
    const now = ctx.currentTime;
    const safeVol = Math.max(0, Math.min(1, volume)) * 0.28;

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = note.type || 'triangle';
      osc.frequency.setValueAtTime(note.freq, now + note.start);

      gain.gain.setValueAtTime(0.0001, now + note.start);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.001, safeVol), now + note.start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + note.start);
      osc.stop(now + note.start + note.duration + 0.04);
    }
    return true;
  } catch {
    return false;
  }
}

const SOUND_PATTERNS: Record<
  SoundCategory,
  Array<{ freq: number; start: number; duration: number; type?: OscillatorType }>
> = {
  // Swiggy-style upbeat double-ring order alert for Shopkeepers
  ORDER: [
    { freq: 659.25, start: 0, duration: 0.13, type: 'triangle' }, // E5
    { freq: 880.0, start: 0.11, duration: 0.14, type: 'triangle' }, // A5
    { freq: 1046.5, start: 0.22, duration: 0.22, type: 'sine' }, // C6
    { freq: 880.0, start: 0.48, duration: 0.12, type: 'triangle' }, // A5
    { freq: 1318.5, start: 0.6, duration: 0.28, type: 'sine' }, // E6
  ],
  // Distinct crisp high alert for Super Admin new customer orders
  ADMIN_ORDER: [
    { freq: 783.99, start: 0, duration: 0.12, type: 'sine' }, // G5
    { freq: 987.77, start: 0.11, duration: 0.12, type: 'sine' }, // B5
    { freq: 1174.66, start: 0.22, duration: 0.24, type: 'sine' }, // D6
  ],
  // Warm rising chime for new shopkeeper registration / approval application
  SHOP_REGISTRATION: [
    { freq: 523.25, start: 0, duration: 0.16, type: 'triangle' }, // C5
    { freq: 659.25, start: 0.14, duration: 0.16, type: 'triangle' }, // E5
    { freq: 783.99, start: 0.28, duration: 0.18, type: 'triangle' }, // G5
    { freq: 1046.5, start: 0.44, duration: 0.3, type: 'sine' }, // C6
  ],
  // Warm dual tone for support messages/tickets
  SUPPORT: [
    { freq: 440.0, start: 0, duration: 0.18, type: 'sine' }, // A4
    { freq: 587.33, start: 0.16, duration: 0.26, type: 'sine' }, // D5
  ],
  // Soft single chime for general updates
  GENERAL: [{ freq: 698.46, start: 0, duration: 0.18, type: 'sine' }], // F5
};

/**
 * Plays notification sound for a specific event ID at most once.
 */
export function playNotificationSound(
  notificationId: string,
  category: SoundCategory,
  prefs: NotificationSoundPrefs
): boolean {
  if (!prefs.enabled || prefs.categories[category] === false) return false;
  if (playedNotificationIds.has(notificationId)) return false;

  const played = playToneSequence(SOUND_PATTERNS[category] || SOUND_PATTERNS.GENERAL, prefs.volume);
  if (played) {
    playedNotificationIds.add(notificationId);
    if (playedNotificationIds.size > 500) {
      const first = playedNotificationIds.values().next().value;
      if (first) playedNotificationIds.delete(first);
    }
  }
  return played;
}

/**
 * Explicit user-triggered sound test (unlocks AudioContext first).
 */
export async function testNotificationSound(
  category: SoundCategory,
  volume: number
): Promise<boolean> {
  const ok = await unlockAudio();
  if (!ok) return false;
  return playToneSequence(SOUND_PATTERNS[category] || SOUND_PATTERNS.GENERAL, volume);
}
