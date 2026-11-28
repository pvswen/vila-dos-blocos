import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { audioManager } from '../core/audio';
import {
  matchesKeyTarget,
  selectLetterPool,
  shouldShowHint,
} from '../learning/adaptive';
import { MinigameShell } from './MinigameShell';
import type { MinigameProps } from './types';

type LettersMode = 'rain' | 'feed';

const FOOD_EMOJIS = ['🍎', '🍌', '🍓', '🧀', '🍇', '🍉'];

export const LettersMinigames: React.FC<MinigameProps> = ({
  profile,
  curriculum,
  onAttempt,
  onComplete,
  onClose,
}) => {
  const skill = profile.skills.keyboard_letters_special;
  const [mode, setMode] = useState<LettersMode>('rain');
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const goal = profile.ageTrack === '10-12' ? 9 : 7;

  // Rain position (gentle drift 26..74%)
  const [dropY, setDropY] = useState(26);
  const [idleSeconds, setIdleSeconds] = useState(0);
  const [feedback, setFeedback] = useState('Aperte a tecla da letra que está caindo!');
  const [ticoTone, setTicoTone] = useState<'normal' | 'success' | 'hint'>('normal');
  const [feedStep, setFeedStep] = useState(0);
  const [popBurst, setPopBurst] = useState<string | null>(null);

  const pool = useMemo(
    () => selectLetterPool(curriculum, profile.ageTrack, skill.level),
    [curriculum, profile.ageTrack, skill.level]
  );

  const [targetLetter, setTargetLetter] = useState<string>(() => pool[0] || 'A');
  const idleRef = useRef(0);

  const pickNextRainLetter = useCallback(
    (current: string) => {
      const candidates = pool.filter((l) => l !== current);
      const next = candidates[Math.floor(Math.random() * candidates.length)] || pool[0] || 'A';
      setTargetLetter(next);
      setDropY(26);
      idleRef.current = 0;
      setIdleSeconds(0);
      audioManager.speak(`Aperte a letra ${next}`, false);
    },
    [pool]
  );

  const feedSequence = useMemo(() => {
    const specials = curriculum.specialKeys;
    const letters = pool.slice(0, 4).map((ch) => ({
      key: ch,
      label: ch,
      emoji: FOOD_EMOJIS[ch.charCodeAt(0) % FOOD_EMOJIS.length],
      voicePrompt: `Dê a comidinha com a tecla ${ch}!`,
    }));
    const list: Array<{ key: string; label: string; emoji: string; voicePrompt: string }> = [];
    for (let i = 0; i < goal; i++) {
      if (i % 2 === 1) {
        list.push(specials[(i >> 1) % specials.length]);
      } else {
        list.push(letters[i % letters.length]);
      }
    }
    return list;
  }, [curriculum.specialKeys, goal, pool]);

  const activeTarget = mode === 'rain' ? targetLetter : feedSequence[feedStep]?.key || 'A';
  const activeFeedItem = feedSequence[feedStep];

  useEffect(() => {
    if (mode === 'rain') {
      audioManager.speak(`Aperte a letra ${targetLetter}`);
    } else if (activeFeedItem) {
      setFeedback(activeFeedItem.voicePrompt);
      setTicoTone('normal');
      audioManager.speak(activeFeedItem.voicePrompt);
    }
  }, [mode, targetLetter, activeFeedItem]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      idleRef.current += 0.25;
      setIdleSeconds(idleRef.current);

      if (mode === 'rain') {
        setDropY((prev) => {
          const speed = profile.ageTrack === '10-12' ? 2.2 : profile.ageTrack === '7-9' ? 1.8 : 1.4;
          const next = prev + speed;
          if (next > 74) {
            setTicoTone('hint');
            setFeedback(`Sem pressa! Olhe a tecla ${targetLetter} iluminada!`);
            return 26;
          }
          return next;
        });
      }
    }, 250);
    return () => window.clearInterval(interval);
  }, [mode, profile.ageTrack, targetLetter]);

  const handleKeyAttempt = useCallback(
    (pressedKey: string) => {
      const isSpecialTarget =
        activeTarget === ' ' ||
        activeTarget === 'Enter' ||
        activeTarget === 'Backspace' ||
        activeTarget === 'Shift';

      const matched = isSpecialTarget
        ? pressedKey === activeTarget
        : matchesKeyTarget(pressedKey, activeTarget, profile.ageTrack === '5-6');

      if (matched) {
        idleRef.current = 0;
        setIdleSeconds(0);
        audioManager.playSuccess();
        onAttempt('keyboard_letters_special', true);
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        setTicoTone('success');
        setPopBurst('+1 ✨');
        window.setTimeout(() => setPopBurst(null), 600);

        const nextScore = score + 1;
        setScore(nextScore);

        if (nextScore >= goal) {
          audioManager.playCelebration();
          onComplete({
            skillId: 'keyboard_letters_special',
            minigameId: mode === 'rain' ? 'letters_rain' : 'letters_feed',
            stars: 2,
            coins: 10,
            stickerId: mode === 'rain' ? 'sticker_abc' : 'sticker_tico',
            title: mode === 'rain' ? 'Mestre da Chuva de Letras!' : 'Tico Bem Alimentado!',
            summary: `Você acertou ${goal} teclas no teclado!`,
          });
          return;
        }

        const praise = curriculum.encouragements[nextScore % curriculum.encouragements.length];
        setFeedback(praise);

        if (mode === 'rain') {
          pickNextRainLetter(targetLetter);
        } else {
          setFeedStep((s) => Math.min(feedSequence.length - 1, s + 1));
        }
      } else {
        setStreak(0);
        setTicoTone('hint');
        audioManager.playGentleBoop();
        onAttempt('keyboard_letters_special', false);
        const label = activeTarget === ' ' ? 'Espaço' : activeTarget;
        setFeedback(`Quase! Procure a tecla ${label} no seu teclado físico!`);
      }
    },
    [
      activeTarget,
      curriculum.encouragements,
      feedSequence.length,
      goal,
      mode,
      onAttempt,
      onComplete,
      pickNextRainLetter,
      profile.ageTrack,
      score,
      streak,
      targetLetter,
    ]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === 'Escape') return;
      if (e.key === ' ' || e.key === 'Backspace') {
        e.preventDefault();
      }
      handleKeyAttempt(e.key);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleKeyAttempt]);

  const showHint = shouldShowHint(idleSeconds, profile.ageTrack);

  return (
    <MinigameShell
      theme="amber"
      ariaLabel="Ilha das Letras"
      emoji="⌨️"
      title="Ilha das Letras"
      levelBadge={`Nível ${skill.level}`}
      inputMode="keyboard"
      physicalKeyHint={activeTarget}
      showKeyboardHint={showHint}
      progressCurrent={score}
      progressTotal={goal}
      streak={streak}
      ticoMessage={feedback}
      ticoTone={ticoTone}
      popBurst={popBurst}
      tabs={[
        { id: 'rain', label: '1. Chuva de Letras', emoji: '🌧️' },
        { id: 'feed', label: '2. Alimente o Tico', emoji: '🐦' },
      ]}
      activeTab={mode}
      onSelectTab={(nextId) => {
        const nextMode = nextId as LettersMode;
        audioManager.playClick();
        setMode(nextMode);
        setScore(0);
        setStreak(0);
        setTicoTone('normal');
        if (nextMode === 'rain') {
          pickNextRainLetter('');
        } else {
          setFeedStep(0);
        }
      }}
      tabListLabel="Atividades das Letras"
      onClose={onClose}
    >
      {/* Play Stage */}
      {mode === 'rain' ? (
        <div
          onClick={() => {
            audioManager.playGentleBoop();
            setTicoTone('hint');
            setFeedback(`Neste jogo use apenas o teclado físico! Aperte ${targetLetter} ⌨️`);
          }}
          className="relative h-52 rounded-2xl bg-gradient-to-b from-sky-200 to-emerald-100 border-2 border-amber-300 overflow-hidden flex items-center justify-center"
        >
          <div
            style={{ top: `${dropY}%` }}
            className="toy-card absolute left-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-2xl bg-amber-400 border-4 border-white flex items-center justify-center font-display text-5xl font-black text-slate-950 transition-all duration-200"
          >
            {targetLetter}
          </div>
          <div className="absolute bottom-2.5 rounded-xl bg-white/90 border border-emerald-300 px-3 py-1 text-xs font-extrabold text-emerald-950">
            Encontre a tecla no teclado físico à sua frente!
          </div>
        </div>
      ) : (
        <div
          onClick={() => {
            audioManager.playGentleBoop();
            setTicoTone('hint');
            setFeedback(`Neste jogo use apenas o teclado físico! ⌨️`);
          }}
          className="relative h-52 rounded-2xl bg-gradient-to-r from-amber-100 via-yellow-50 to-emerald-100 border-2 border-amber-300 flex items-center justify-around px-6"
        >
          <div className="flex flex-col items-center gap-1.5">
            <div className="text-6xl" aria-hidden="true">
              🐦
            </div>
            <span className="font-display font-black text-amber-950">
              {score > 0 ? `Tico comeu ${score}!` : 'Tico está com fome!'}
            </span>
          </div>
          {activeFeedItem && (
            <div className="toy-card flex flex-col items-center gap-2 bg-white rounded-3xl border-4 border-amber-400 px-8 py-4">
              <span className="text-5xl">{activeFeedItem.emoji}</span>
              <span className="font-display text-3xl font-black text-sky-800">
                {activeFeedItem.label}
              </span>
            </div>
          )}
        </div>
      )}
    </MinigameShell>
  );
};
