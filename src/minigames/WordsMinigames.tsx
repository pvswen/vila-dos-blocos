import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { audioManager } from '../core/audio';
import {
  matchesKeyTarget,
  selectWordsForLevel,
  shouldShowHint,
} from '../learning/adaptive';
import { MinigameShell } from './MinigameShell';
import type { MinigameProps } from './types';

type WordsMode = 'name_syllables' | 'bridge_abnt2';

export const WordsMinigames: React.FC<MinigameProps> = ({
  profile,
  curriculum,
  onAttempt,
  onComplete,
  onClose,
}) => {
  const skill = profile.skills.words_abnt2;
  const [mode, setMode] = useState<WordsMode>('name_syllables');
  const [typedIndex, setTypedIndex] = useState(0);
  const [round, setRound] = useState(0);
  const [streak, setStreak] = useState(0);
  const [idleSeconds, setIdleSeconds] = useState(0);
  const [feedback, setFeedback] = useState('Digite letra por letra para formar a palavra!');
  const [ticoTone, setTicoTone] = useState<'normal' | 'success' | 'hint'>('normal');
  const [popBurst, setPopBurst] = useState<string | null>(null);

  const idleRef = useRef(0);

  const wordList = useMemo(
    () => selectWordsForLevel(curriculum, profile.ageTrack, skill.level),
    [curriculum, profile.ageTrack, skill.level]
  );

  const cleanName = useMemo(() => {
    const raw = (profile.playerName || 'LUMA').toUpperCase().replace(/[^A-ZÀ-ÚÇ]/g, '');
    return raw.length >= 2 ? raw.slice(0, 10) : 'LUMA';
  }, [profile.playerName]);

  const mode1Items = useMemo(() => {
    return [
      {
        word: cleanName,
        emoji: '🌟',
        syllables: [cleanName],
        hint: 'Seu próprio nome!',
        hasAccent: false,
      },
      ...wordList.slice(0, 3),
    ];
  }, [cleanName, wordList]);

  const mode2Items = useMemo(() => {
    const accented = curriculum.words.filter((w) => w.hasAccent);
    return accented.length >= 3 ? accented.slice(0, 4) : wordList.slice(0, 4);
  }, [curriculum.words, wordList]);

  const activeList = mode === 'name_syllables' ? mode1Items : mode2Items;
  const currentItem = activeList[round] || activeList[0];
  const targetChars = currentItem.word.split('');
  const expectedChar = targetChars[typedIndex] || '';

  useEffect(() => {
    const prompt =
      round === 0 && mode === 'name_syllables'
        ? `Vamos digitar o seu nome: ${currentItem.word}`
        : `Vamos escrever ${currentItem.word}! ${currentItem.hint}`;
    setFeedback(prompt);
    setTicoTone('normal');
    audioManager.speak(prompt);
  }, [currentItem, mode, round]);

  useEffect(() => {
    const t = window.setInterval(() => {
      idleRef.current += 0.5;
      setIdleSeconds(idleRef.current);
    }, 500);
    return () => window.clearInterval(t);
  }, []);

  const handleChar = useCallback(
    (key: string) => {
      if (!expectedChar) return;
      if (key === 'Backspace') {
        setTypedIndex((i) => Math.max(0, i - 1));
        return;
      }
      if (key.length !== 1) return;

      if (matchesKeyTarget(key, expectedChar, false)) {
        idleRef.current = 0;
        setIdleSeconds(0);
        audioManager.playPop();
        onAttempt('words_abnt2', true);
        setStreak((s) => s + 1);
        setTicoTone('success');
        setPopBurst('+1 ✨');
        window.setTimeout(() => setPopBurst(null), 550);

        const nextIdx = typedIndex + 1;
        if (nextIdx >= targetChars.length) {
          audioManager.playSuccess();
          audioManager.speak(currentItem.word);

          if (round + 1 >= activeList.length) {
            audioManager.playCelebration();
            onComplete({
              skillId: 'words_abnt2',
              minigameId: mode === 'name_syllables' ? 'words_name' : 'words_abnt2_bridge',
              stars: 3,
              coins: 12,
              stickerId: mode === 'name_syllables' ? 'sticker_lion' : 'sticker_apple',
              title: mode === 'name_syllables' ? 'Escritor de Palavras!' : 'Ponte dos Bichos Completa!',
              summary: `Você digitou ${activeList.length} palavras em português!`,
            });
          } else {
            setRound((r) => r + 1);
            setTypedIndex(0);
          }
        } else {
          setTypedIndex(nextIdx);
        }
      } else {
        setStreak(0);
        setTicoTone('hint');
        audioManager.playGentleBoop();
        onAttempt('words_abnt2', false);
        setFeedback(`Procure a letra "${expectedChar}" no seu teclado físico!`);
      }
    },
    [
      activeList.length,
      currentItem.word,
      expectedChar,
      mode,
      onAttempt,
      onComplete,
      round,
      targetChars.length,
      typedIndex,
    ]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey) return;
      if (e.key === 'Backspace') e.preventDefault();
      handleChar(e.key);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleChar]);

  const showHint = shouldShowHint(idleSeconds, profile.ageTrack);

  return (
    <MinigameShell
      theme="pink"
      ariaLabel="Ilha das Palavras"
      emoji="🦁"
      title="Ilha das Palavras"
      levelBadge={`Nível ${skill.level}`}
      inputMode="keyboard"
      physicalKeyHint={expectedChar}
      showKeyboardHint={showHint}
      progressCurrent={round}
      progressTotal={activeList.length}
      progressLabel={`${round + 1} / ${activeList.length}`}
      streak={streak}
      ticoMessage={feedback}
      ticoTone={ticoTone}
      popBurst={popBurst}
      tabs={[
        { id: 'name_syllables', label: '1. Meu Nome e Sílabas', emoji: '📛' },
        { id: 'bridge_abnt2', label: '2. Acentos e Ç', emoji: '🌉' },
      ]}
      activeTab={mode}
      onSelectTab={(nextId) => {
        audioManager.playClick();
        setMode(nextId as WordsMode);
        setRound(0);
        setTypedIndex(0);
        setStreak(0);
      }}
      tabListLabel="Atividades das Palavras"
      onClose={onClose}
    >
      {/* Word Stage */}
      <div className="rounded-2xl bg-gradient-to-b from-pink-50 to-amber-50 border-2 border-pink-200 p-5 flex flex-col items-center gap-4">
        <div className="flex items-center gap-4">
          <span className="text-6xl" aria-hidden="true">
            {currentItem.emoji}
          </span>
          <div className="flex flex-col">
            <div className="flex flex-wrap gap-2">
              {currentItem.syllables.map((syl, idx) => (
                <span
                  key={idx}
                  className="toy-card px-3 py-1 rounded-xl border-2 border-pink-300 font-display font-black text-lg text-pink-900"
                >
                  {syl}
                </span>
              ))}
            </div>
            <span className="text-sm font-bold text-slate-600 mt-1">{currentItem.hint}</span>
          </div>
        </div>

        {/* Letter Tiles / Bridge Planks */}
        <div className="flex flex-wrap justify-center gap-2 pt-3">
          {targetChars.map((ch, idx) => {
            const done = idx < typedIndex;
            const current = idx === typedIndex;
            return (
              <div
                key={idx}
                className={`relative w-14 h-16 rounded-2xl border-3 flex items-center justify-center font-display text-3xl font-black transition-transform ${
                  done
                    ? 'bg-emerald-500 border-emerald-700 text-white'
                    : current
                    ? 'bg-amber-300 border-amber-600 text-slate-950 scale-110'
                    : 'bg-white border-slate-300 text-slate-400'
                }`}
              >
                {current && (
                  <span
                    className="absolute -top-5 left-1/2 -translate-x-1/2 text-sm animate-bounce"
                    aria-hidden="true"
                  >
                    ⬇️
                  </span>
                )}
                {ch}
              </div>
            );
          })}
        </div>
      </div>

    </MinigameShell>
  );
};
