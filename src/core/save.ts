import { createInitialSkillProgress } from '../learning/adaptive';
import type {
  AccessibilitySettings,
  AgeTrack,
  AudioSettings,
  AvatarConfig,
  QualityPreset,
  SaveProfile,
  SkillId,
} from '../learning/types';

export const SAVE_STORAGE_KEY = 'vila_dos_blocos_save_v1';
export const SAVE_VERSION = 1;

export function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function createDefaultSaveProfile(
  ageTrack: AgeTrack = '5-6',
  playerName = 'Explorador'
): SaveProfile {
  return {
    version: SAVE_VERSION,
    playerName,
    ageTrack,
    stars: 0,
    coins: 0,
    unlockedStickers: [],
    unlockedCosmetics: [],
    unlockAllIslands: false,
    avatar: {
      shirtColor: '#3b82f6',
      skinColor: '#fcd5b5',
      hairColor: '#7c4a21',
      backpackColor: '#eab308',
      hatId: 'none',
      houseColor: '#fef3c7',
      roofColor: '#f97316',
    },
    skills: createInitialSkillProgress(ageTrack),
    completedMinigames: [],
    audio: {
      muted: false,
      voiceEnabled: true,
      sfxEnabled: true,
      volume: 0.75,
    },
    a11y: {
      highContrast: false,
      largeFont: false,
      colorblindMode: false,
      keyboardOnly: false,
      reducedMotion: false,
    },
    quality: 'auto',
    dailyLimitMinutes: 0,
    totalPlaySecondsToday: 0,
    lastPlayDate: getTodayIsoDate(),
    hideVirtualKeyboardOnHighLevel: false,
  };
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getSafeStorage(storage?: StorageLike): StorageLike | null {
  if (storage) return storage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function loadSaveProfile(storage?: StorageLike): SaveProfile {
  const store = getSafeStorage(storage);
  if (!store) return createDefaultSaveProfile();

  try {
    const raw = store.getItem(SAVE_STORAGE_KEY);
    if (!raw) return createDefaultSaveProfile();
    const parsed = JSON.parse(raw) as Partial<SaveProfile>;
    if (!parsed || typeof parsed !== 'object') {
      return createDefaultSaveProfile();
    }
    const rawTrack = parsed.ageTrack as string | undefined;
    const ageTrack: AgeTrack =
      rawTrack === '10-12'
        ? '10-12'
        : rawTrack === '7-9' || rawTrack === '7-8'
        ? '7-9'
        : '5-6';
    const defaults = createDefaultSaveProfile(ageTrack, parsed.playerName || 'Explorador');
    const today = getTodayIsoDate();
    const sameDay = parsed.lastPlayDate === today;

    return {
      ...defaults,
      ...parsed,
      ageTrack,
      avatar: { ...defaults.avatar, ...(parsed.avatar || {}) },
      skills: { ...defaults.skills, ...(parsed.skills || {}) },
      audio: { ...defaults.audio, ...(parsed.audio || {}) },
      a11y: { ...defaults.a11y, ...(parsed.a11y || {}) },
      unlockedStickers: Array.isArray(parsed.unlockedStickers) ? parsed.unlockedStickers : [],
      unlockedCosmetics: Array.isArray(parsed.unlockedCosmetics) ? parsed.unlockedCosmetics : [],
      completedMinigames: Array.isArray(parsed.completedMinigames) ? parsed.completedMinigames : [],
      totalPlaySecondsToday: sameDay ? Number(parsed.totalPlaySecondsToday || 0) : 0,
      lastPlayDate: today,
    };
  } catch {
    return createDefaultSaveProfile();
  }
}

export function persistSaveProfile(profile: SaveProfile, storage?: StorageLike): void {
  const store = getSafeStorage(storage);
  if (!store) return;
  try {
    store.setItem(SAVE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetSaveProfile(storage?: StorageLike): SaveProfile {
  const store = getSafeStorage(storage);
  if (store) {
    try {
      store.removeItem(SAVE_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  const fresh = createDefaultSaveProfile();
  persistSaveProfile(fresh, store || undefined);
  return fresh;
}

export function applyMissionReward(
  profile: SaveProfile,
  opts: {
    skillId: SkillId;
    minigameId: string;
    stars: number;
    coins: number;
    stickerId?: string;
  }
): SaveProfile {
  const currentSkill = profile.skills[opts.skillId];
  const updatedStickers =
    opts.stickerId && !profile.unlockedStickers.includes(opts.stickerId)
      ? [...profile.unlockedStickers, opts.stickerId]
      : profile.unlockedStickers;
  const updatedMinigames = profile.completedMinigames.includes(opts.minigameId)
    ? profile.completedMinigames
    : [...profile.completedMinigames, opts.minigameId];

  return {
    ...profile,
    stars: profile.stars + opts.stars,
    coins: profile.coins + opts.coins,
    unlockedStickers: updatedStickers,
    completedMinigames: updatedMinigames,
    skills: {
      ...profile.skills,
      [opts.skillId]: {
        ...currentSkill,
        starsEarned: currentSkill.starsEarned + opts.stars,
      },
    },
  };
}

export function purchaseOrEquipCosmetic(
  profile: SaveProfile,
  item: { id: string; type: 'hat' | 'shirt' | 'house'; value: string; cost: number }
): { profile: SaveProfile; success: boolean } {
  const alreadyOwned = profile.unlockedCosmetics.includes(item.id);
  if (!alreadyOwned && profile.coins < item.cost) {
    return { profile, success: false };
  }

  const nextCoins = alreadyOwned ? profile.coins : profile.coins - item.cost;
  const nextUnlocked = alreadyOwned
    ? profile.unlockedCosmetics
    : [...profile.unlockedCosmetics, item.id];

  const nextAvatar: AvatarConfig = { ...profile.avatar };
  if (item.type === 'hat') {
    nextAvatar.hatId = item.value as AvatarConfig['hatId'];
  } else if (item.type === 'shirt') {
    nextAvatar.shirtColor = item.value;
  } else if (item.type === 'house') {
    nextAvatar.houseColor = item.value;
  }

  return {
    success: true,
    profile: {
      ...profile,
      coins: nextCoins,
      unlockedCosmetics: nextUnlocked,
      avatar: nextAvatar,
    },
  };
}

export function updateProfileAudio(
  profile: SaveProfile,
  patch: Partial<AudioSettings>
): SaveProfile {
  return { ...profile, audio: { ...profile.audio, ...patch } };
}

export function updateProfileA11y(
  profile: SaveProfile,
  patch: Partial<AccessibilitySettings>
): SaveProfile {
  return { ...profile, a11y: { ...profile.a11y, ...patch } };
}

export function updateProfileQuality(profile: SaveProfile, quality: QualityPreset): SaveProfile {
  return { ...profile, quality };
}
