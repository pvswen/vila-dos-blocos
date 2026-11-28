import type {
  AgeTrack,
  CurriculumData,
  IslandId,
  SkillId,
  SkillProgress,
  WordItem,
  SentenceItem,
} from './types';

export function createInitialSkillProgress(ageTrack: AgeTrack = '5-6'): Record<SkillId, SkillProgress> {
  const baseLevel = ageTrack === '5-6' ? 1 : ageTrack === '7-9' ? 2 : 3;
  const make = (level: number): SkillProgress => ({
    level,
    streak: 0,
    missStreak: 0,
    totalCorrect: 0,
    totalAttempts: 0,
    starsEarned: 0,
  });

  return {
    mouse_move_click: make(baseLevel),
    mouse_drag_dbl_scroll: make(baseLevel),
    numbers_counting: make(baseLevel),
    keyboard_letters_special: make(baseLevel),
    words_abnt2: make(Math.max(1, baseLevel - 1)),
    stories_shortcuts: make(ageTrack === '10-12' ? 2 : 1),
    music_rhythm_keys: make(baseLevel),
    logic_sequences: make(baseLevel),
  };
}

/**
 * Pure adaptive difficulty update:
 * - Never punishes: no negative score or game over.
 * - Levels up (max 5) after 3 consecutive correct answers.
 * - Steps down gently (min 1) after 2 consecutive misses.
 */
export function recordAttempt(progress: SkillProgress, correct: boolean): {
  next: SkillProgress;
  levelChanged: 'up' | 'down' | 'none';
} {
  if (correct) {
    const nextStreak = progress.streak + 1;
    const shouldLevelUp = nextStreak >= 3 && progress.level < 5;
    return {
      next: {
        ...progress,
        level: shouldLevelUp ? progress.level + 1 : progress.level,
        streak: shouldLevelUp ? 0 : nextStreak,
        missStreak: 0,
        totalCorrect: progress.totalCorrect + 1,
        totalAttempts: progress.totalAttempts + 1,
      },
      levelChanged: shouldLevelUp ? 'up' : 'none',
    };
  }

  const nextMiss = progress.missStreak + 1;
  const shouldStepDown = nextMiss >= 2 && progress.level > 1;
  return {
    next: {
      ...progress,
      level: shouldStepDown ? progress.level - 1 : progress.level,
      streak: 0,
      missStreak: shouldStepDown ? 0 : nextMiss,
      totalAttempts: progress.totalAttempts + 1,
    },
    levelChanged: shouldStepDown ? 'down' : 'none',
  };
}

/**
 * Returns hint threshold in seconds before flashing the target key/element gently.
 */
export function getHintDelaySeconds(ageTrack: AgeTrack): number {
  if (ageTrack === '5-6') return 4.5;
  if (ageTrack === '7-9') return 5.5;
  return 6.5;
}

export function shouldShowHint(idleSeconds: number, ageTrack: AgeTrack): boolean {
  return idleSeconds >= getHintDelaySeconds(ageTrack);
}

/**
 * Gradual island unlocking (5-12 anos):
 * - hub, mouse, music: unlocked from start
 * - numbers & letters: unlocked if mouse has >= 1 star OR ageTrack is 7-9 / 10-12
 * - words: unlocked if letters or numbers has >= 1 star OR ageTrack is 7-9 / 10-12
 * - stories: unlocked if words has >= 1 star OR ageTrack is 10-12
 * - Parent panel can also unlock all islands at once.
 */
export function isIslandUnlocked(
  island: IslandId,
  skills: Record<SkillId, SkillProgress>,
  ageTrack: AgeTrack,
  unlockAll = false
): boolean {
  if (unlockAll || island === 'hub' || island === 'mouse' || island === 'music') return true;
  if (island === 'numbers' || island === 'letters' || island === 'logic') {
    return (
      ageTrack !== '5-6' ||
      skills.mouse_move_click.starsEarned >= 1 ||
      skills.mouse_drag_dbl_scroll.starsEarned >= 1
    );
  }
  if (island === 'words') {
    return (
      ageTrack !== '5-6' ||
      skills.keyboard_letters_special.starsEarned >= 1 ||
      skills.numbers_counting.starsEarned >= 1
    );
  }
  if (island === 'stories') {
    return ageTrack === '10-12' || skills.words_abnt2.starsEarned >= 1;
  }
  return false;
}

const ALL_ISLANDS: IslandId[] = [
  'hub',
  'mouse',
  'numbers',
  'letters',
  'words',
  'stories',
  'music',
  'logic',
];

/**
 * Returns a complete map of unlock states for all islands.
 */
export function getUnlockedIslandMap(
  skills: Record<SkillId, SkillProgress>,
  ageTrack: AgeTrack,
  unlockAll = false
): Record<IslandId, boolean> {
  const result = {} as Record<IslandId, boolean>;
  for (const id of ALL_ISLANDS) {
    result[id] = isIslandUnlocked(id, skills, ageTrack, unlockAll);
  }
  return result;
}

/**
 * Returns the recommended next island to guide dynamic 3D breadcrumbs and arrows.
 */
export function getRecommendedIsland(
  skills: Record<SkillId, SkillProgress>,
  ageTrack: AgeTrack
): IslandId {
  if (skills.mouse_move_click.starsEarned === 0) return 'mouse';
  if (skills.music_rhythm_keys.starsEarned === 0) return 'music';
  if (skills.numbers_counting.starsEarned === 0 && isIslandUnlocked('numbers', skills, ageTrack)) return 'numbers';
  if (skills.logic_sequences.starsEarned === 0 && isIslandUnlocked('logic', skills, ageTrack)) return 'logic';
  if (skills.keyboard_letters_special.starsEarned === 0 && isIslandUnlocked('letters', skills, ageTrack)) return 'letters';
  if (skills.words_abnt2.starsEarned === 0 && isIslandUnlocked('words', skills, ageTrack)) return 'words';
  if (skills.stories_shortcuts.starsEarned === 0 && isIslandUnlocked('stories', skills, ageTrack)) return 'stories';
  return 'mouse';
}

/**
 * Selects letter targets tailored to age track & adaptive level.
 */
export function selectLetterPool(
  curriculum: CurriculumData,
  ageTrack: AgeTrack,
  level: number
): string[] {
  if (ageTrack === '5-6') {
    if (level === 1) return curriculum.lettersSimple;
    if (level <= 3) return [...curriculum.lettersFull];
    return [...curriculum.lettersFull, ...curriculum.numbers];
  }
  if (ageTrack === '7-9') {
    if (level <= 2) return curriculum.homeRowLetters;
    return [...curriculum.lettersFull, ...curriculum.numbers, 'Ç'];
  }
  // 10-12: full alphanumeric + Ç and accented vowels
  return [...curriculum.lettersFull, ...curriculum.numbers, 'Ç', 'Á', 'Ã', 'É', 'Ô'];
}

export function selectWordsForLevel(
  curriculum: CurriculumData,
  ageTrack: AgeTrack,
  level: number
): WordItem[] {
  const maxLevel = ageTrack === '5-6' ? Math.min(3, level + 1) : ageTrack === '7-9' ? Math.min(4, level + 2) : 5;
  const allowAccents = ageTrack !== '5-6' || level >= 4;
  const filtered = curriculum.words.filter(
    (w) => w.level <= maxLevel && (allowAccents || !w.hasAccent)
  );
  return filtered.length > 0 ? filtered : curriculum.words.slice(0, 4);
}

export function selectSentencesForLevel(
  curriculum: CurriculumData,
  ageTrack: AgeTrack,
  level: number
): SentenceItem[] {
  const maxLevel = ageTrack === '5-6' ? Math.min(2, level + 1) : ageTrack === '7-9' ? Math.min(4, level + 1) : 5;
  const filtered = curriculum.sentences.filter((s) => s.level <= maxLevel);
  return filtered.length > 0 ? filtered : curriculum.sentences.slice(0, 2);
}

export function stripAccents(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/**
 * Checks if typed character matches target character.
 * When `tolerantAccents` is true (younger tracks), base letter matches accented target if needed,
 * while 7-8yo or explicit accent levels encourage exact ABNT2 match.
 */
export function matchesKeyTarget(
  typed: string,
  target: string,
  tolerantAccents = false
): boolean {
  const a = typed.toLocaleUpperCase('pt-BR');
  const b = target.toLocaleUpperCase('pt-BR');
  if (a === b) return true;
  if (tolerantAccents) {
    return stripAccents(a) === stripAccents(b);
  }
  return false;
}
