export type AgeTrack = '5-6' | '7-9' | '10-12';

export type IslandId =
  | 'hub'
  | 'mouse'
  | 'numbers'
  | 'letters'
  | 'words'
  | 'stories'
  | 'music'
  | 'logic';

export type SkillId =
  | 'mouse_move_click'
  | 'mouse_drag_dbl_scroll'
  | 'numbers_counting'
  | 'keyboard_letters_special'
  | 'words_abnt2'
  | 'stories_shortcuts'
  | 'music_rhythm_keys'
  | 'logic_sequences';

export type QualityPreset = 'auto' | 'low' | 'medium';

export interface AccessibilitySettings {
  highContrast: boolean;
  largeFont: boolean;
  colorblindMode: boolean;
  keyboardOnly: boolean;
  reducedMotion: boolean;
}

export interface AudioSettings {
  muted: boolean;
  voiceEnabled: boolean;
  sfxEnabled: boolean;
  volume: number; // 0..1
}

export interface SkillProgress {
  level: number; // 1..5
  streak: number;
  missStreak: number;
  totalCorrect: number;
  totalAttempts: number;
  starsEarned: number;
}

export interface AvatarConfig {
  shirtColor: string;
  skinColor?: string;
  hairColor?: string;
  backpackColor?: string;
  hatId: 'none' | 'cap' | 'crown' | 'explorer' | 'wizard';
  houseColor: string;
  roofColor: string;
}

export interface SaveProfile {
  version: number;
  playerName: string;
  ageTrack: AgeTrack;
  stars: number;
  coins: number;
  unlockedStickers: string[];
  unlockedCosmetics: string[];
  unlockAllIslands: boolean;
  avatar: AvatarConfig;
  skills: Record<SkillId, SkillProgress>;
  completedMinigames: string[];
  audio: AudioSettings;
  a11y: AccessibilitySettings;
  quality: QualityPreset;
  dailyLimitMinutes: number; // 0 = sem limite, 15, 30, 45
  totalPlaySecondsToday: number;
  lastPlayDate: string; // YYYY-MM-DD
  hideVirtualKeyboardOnHighLevel: boolean;
}

export interface WordItem {
  word: string;
  emoji: string;
  syllables: string[];
  level: number; // 1..5
  hasAccent: boolean;
  hint: string;
}

export interface SentenceItem {
  text: string;
  emoji: string;
  level: number;
  voicePrompt: string;
}

export interface SpecialKeyItem {
  key: string;
  label: string;
  emoji: string;
  voicePrompt: string;
}

export interface StickerItem {
  id: string;
  name: string;
  emoji: string;
  island: IslandId;
}

export interface CosmeticItem {
  id: string;
  name: string;
  type: 'hat' | 'shirt' | 'house';
  value: string;
  cost: number;
}

export interface MusicNoteItem {
  key: string;
  noteName: string;
  freq: number;
  color: string;
  emoji: string;
}

export interface CurriculumData {
  lettersSimple: string[];
  lettersFull: string[];
  numbers: string[];
  homeRowLetters: string[];
  specialKeys: SpecialKeyItem[];
  syllables: string[];
  words: WordItem[];
  sentences: SentenceItem[];
  copyPhrases: string[];
  musicNotes: MusicNoteItem[];
  stickers: StickerItem[];
  cosmetics: CosmeticItem[];
  encouragements: string[];
  gentleHints: string[];
}
