import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  createInitialSkillProgress,
  getRecommendedIsland,
  getUnlockedIslandMap,
  isIslandUnlocked,
  matchesKeyTarget,
  recordAttempt,
  selectLetterPool,
  selectWordsForLevel,
  shouldShowHint,
} from './adaptive';
import type { CurriculumData } from './types';

const curriculumPath = path.resolve(process.cwd(), 'src/learning/curriculum.json');
const curriculum = JSON.parse(fs.readFileSync(curriculumPath, 'utf-8')) as CurriculumData;

test('curriculum JSON contains required ABNT2 words, letters, and stickers', () => {
  assert.ok(curriculum.lettersSimple.length >= 8);
  assert.ok(curriculum.lettersFull.length === 26);
  assert.ok(curriculum.words.some((w) => w.word.includes('Ç') || w.word.includes('Ã')));
  assert.ok(curriculum.sentences.length >= 5);
  assert.ok(curriculum.stickers.length >= 6);
});

test('adaptive difficulty steps up after 3 consecutive hits and gently down after 2 misses', () => {
  const skills = createInitialSkillProgress('7-9');
  let p = skills.keyboard_letters_special; // starts at level 2
  assert.equal(p.level, 2);

  let res = recordAttempt(p, true);
  assert.equal(res.levelChanged, 'none');
  res = recordAttempt(res.next, true);
  assert.equal(res.levelChanged, 'none');
  res = recordAttempt(res.next, true);
  assert.equal(res.levelChanged, 'up');
  assert.equal(res.next.level, 3);
  assert.equal(res.next.streak, 0);

  // Two consecutive misses gently lower level back to 2
  res = recordAttempt(res.next, false);
  assert.equal(res.levelChanged, 'none');
  res = recordAttempt(res.next, false);
  assert.equal(res.levelChanged, 'down');
  assert.equal(res.next.level, 2);
});

test('adaptive difficulty clamps between level 1 and level 5', () => {
  let p = createInitialSkillProgress('5-6').mouse_move_click; // level 1
  assert.equal(p.level, 1);
  p = recordAttempt(p, false).next;
  p = recordAttempt(p, false).next;
  assert.equal(p.level, 1);

  for (let i = 0; i < 20; i++) {
    p = recordAttempt(p, true).next;
  }
  assert.equal(p.level, 5);
});

test('hint threshold triggers around 4.5-6.5s depending on age track', () => {
  assert.equal(shouldShowHint(4.0, '5-6'), false);
  assert.equal(shouldShowHint(4.6, '5-6'), true);
  assert.equal(shouldShowHint(5.0, '7-9'), false);
  assert.equal(shouldShowHint(5.6, '7-9'), true);
  assert.equal(shouldShowHint(6.0, '10-12'), false);
  assert.equal(shouldShowHint(6.6, '10-12'), true);
});

test('gradual island unlocking respects stars and age tracks', () => {
  const skills = createInitialSkillProgress('5-6');
  assert.ok(skills.logic_sequences);
  assert.equal(skills.logic_sequences.level, 1);
  assert.equal(isIslandUnlocked('hub', skills, '5-6'), true);
  assert.equal(isIslandUnlocked('mouse', skills, '5-6'), true);
  assert.equal(isIslandUnlocked('music', skills, '5-6'), true);
  assert.equal(isIslandUnlocked('numbers', skills, '5-6'), false);
  assert.equal(isIslandUnlocked('letters', skills, '5-6'), false);
  assert.equal(isIslandUnlocked('words', skills, '5-6'), false);
  assert.equal(isIslandUnlocked('logic', skills, '5-6'), false);
  assert.equal(isIslandUnlocked('logic', skills, '7-9'), true);
  assert.equal(getRecommendedIsland(skills, '5-6'), 'mouse');

  skills.mouse_move_click.starsEarned = 1;
  assert.equal(isIslandUnlocked('numbers', skills, '5-6'), true);
  assert.equal(isIslandUnlocked('letters', skills, '5-6'), true);
  assert.equal(isIslandUnlocked('logic', skills, '5-6'), true);
  assert.equal(isIslandUnlocked('letters', skills, '7-9'), true);
  assert.equal(isIslandUnlocked('stories', skills, '10-12'), true);
  assert.equal(isIslandUnlocked('stories', skills, '5-6', true), true);
  assert.equal(getRecommendedIsland(skills, '5-6'), 'music');

  // Verify logic appears in recommended island flow once earlier skills have stars
  skills.music_rhythm_keys.starsEarned = 1;
  skills.numbers_counting.starsEarned = 1;
  skills.keyboard_letters_special.starsEarned = 1;
  skills.words_abnt2.starsEarned = 1;
  skills.stories_shortcuts.starsEarned = 1;
  assert.equal(getRecommendedIsland(skills, '7-9'), 'logic');
});

test('ABNT2 key matching supports strict and tolerant accent modes', () => {
  assert.equal(matchesKeyTarget('ç', 'Ç', false), true);
  assert.equal(matchesKeyTarget('a', 'Ã', false), false);
  assert.equal(matchesKeyTarget('a', 'Ã', true), true);
});

test('curriculum selectors tailor items to age track and level', () => {
  const youngLetters = selectLetterPool(curriculum, '5-6', 1);
  assert.deepEqual(youngLetters, curriculum.lettersSimple);

  const olderLetters = selectLetterPool(curriculum, '10-12', 3);
  assert.ok(olderLetters.includes('Ã'));

  const oldWords = selectWordsForLevel(curriculum, '10-12', 5);
  assert.ok(oldWords.some((w) => w.hasAccent));
});

test('getUnlockedIslandMap reports unlocked states for every island', () => {
  const skills56 = createInitialSkillProgress('5-6');
  const map56 = getUnlockedIslandMap(skills56, '5-6', false);
  assert.equal(map56.hub, true);
  assert.equal(map56.mouse, true);
  assert.equal(map56.music, true);
  assert.equal(map56.numbers, false);
  assert.equal(map56.logic, false);
  assert.equal(map56.stories, false);

  const map79 = getUnlockedIslandMap(createInitialSkillProgress('7-9'), '7-9', false);
  assert.equal(map79.logic, true);
  assert.equal(map79.stories, false);

  const mapAll = getUnlockedIslandMap(skills56, '5-6', true);
  assert.equal(Object.values(mapAll).every(Boolean), true);
});
