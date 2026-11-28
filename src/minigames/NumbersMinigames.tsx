import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { audioManager } from '../core/audio';
import { shouldShowHint } from '../learning/adaptive';
import { MinigameShell } from './MinigameShell';
import type { MinigameProps } from './types';

type NumbersMode = 'count' | 'add';

const BLOCK_ITEMS = ['🧱', '🍎', '⭐', '🎈', '🐤', '🌸'];

interface MathRound {
  a: number;
  b: number;
  op: '+' | '-';
  emoji: string;
}

export const NumbersMinigames: React.FC<MinigameProps> = ({
  profile,
  curriculum,
  onAttempt,
  onComplete,
  onClose,
}) => {
  const skill = profile.skills.numbers_counting;
  const isOlder = profile.ageTrack !== '5-6';
  const [mode, setMode] = useState<NumbersMode>('count');
  const [roundIdx, setRoundIdx] = useState(0);
  const [streak, setStreak] = useState(0);
  const [idleSeconds, setIdleSeconds] = useState(0);
  const [feedback, setFeedback] = useState('Conte os blocos e aperte o número certo!');
  const [ticoTone, setTicoTone] = useState<'normal' | 'success' | 'hint'>('normal');
  const [popBurst, setPopBurst] = useState<string | null>(null);
  const idleRef = useRef(0);

  const countRounds = useMemo<MathRound[]>(() => {
    const maxN = Math.min(9, 5 + skill.level);
    const total = profile.ageTrack === '10-12' ? 7 : 6;
    const nums = [3, 5, 2, 7, 4, 8, 6, 9, 1].filter((n) => n <= maxN);
    return Array.from({ length: total }, (_, i) => ({
      a: nums[i % nums.length] || 2,
      b: 0,
      op: '+',
      emoji: BLOCK_ITEMS[i % BLOCK_ITEMS.length],
    }));
  }, [profile.ageTrack, skill.level]);

  const addRounds = useMemo<MathRound[]>(() => {
    const specs: Array<{ a: number; b: number; op: '+' | '-' }> = isOlder
      ? [
          { a: 4, b: 3, op: '+' },
          { a: 9, b: 4, op: '-' },
          { a: 5, b: 4, op: '+' },
          { a: 8, b: 2, op: '-' },
          { a: 6, b: 3, op: '+' },
          { a: 9, b: 5, op: '-' },
        ]
      : [
          { a: 2, b: 1, op: '+' },
          { a: 2, b: 3, op: '+' },
          { a: 3, b: 3, op: '+' },
          { a: 4, b: 2, op: '+' },
          { a: 5, b: 3, op: '+' },
          { a: 4, b: 5, op: '+' },
        ];
    return specs.map((s, i) => ({
      ...s,
      emoji: BLOCK_ITEMS[(i + 1) % BLOCK_ITEMS.length],
    }));
  }, [isOlder]);

  const rounds = mode === 'count' ? countRounds : addRounds;
  const current = rounds[roundIdx] || rounds[0];
  const answer =
    mode === 'count' ? current.a : current.op === '+' ? current.a + current.b : current.a - current.b;
  const targetKey = String(answer);

  useEffect(() => {
    const prompt =
      mode === 'count'
        ? `Conte quantos bloquinhos tem na tela!`
        : current.op === '+'
        ? `Quanto é ${current.a} mais ${current.b}?`
        : `Quanto é ${current.a} menos ${current.b}?`;
    setFeedback(prompt);
    setTicoTone('normal');
    audioManager.speak(prompt);
  }, [mode, roundIdx, current.a, current.b, current.op]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      idleRef.current += 0.5;
      setIdleSeconds(idleRef.current);
    }, 500);
    return () => window.clearInterval(timer);
  }, []);

  const showHint = shouldShowHint(idleSeconds, profile.ageTrack);

  const handleNumberInput = useCallback(
    (key: string) => {
      if (!/^[0-9]$/.test(key)) return;
      idleRef.current = 0;
      setIdleSeconds(0);

      if (key === targetKey) {
        audioManager.playSuccess();
        onAttempt('numbers_counting', true);
        setStreak((s) => s + 1);
        setTicoTone('success');
        setPopBurst(`+1 ⭐ (${answer}!)`);
        window.setTimeout(() => setPopBurst(null), 700);

        if (roundIdx + 1 >= rounds.length) {
          audioManager.playCelebration();
          onComplete({
            skillId: 'numbers_counting',
            minigameId: mode === 'count' ? 'numbers_count' : 'numbers_add',
            stars: 2,
            coins: 10,
            stickerId: 'sticker_abacus',
            title: mode === 'count' ? 'Contador Campeão!' : 'Mestre das Somas!',
            summary: `Você acertou todos os ${rounds.length} desafios dos números!`,
          });
        } else {
          const praise =
            curriculum.encouragements[roundIdx % curriculum.encouragements.length];
          setFeedback(`${praise} Era o número ${answer}!`);
          setRoundIdx((r) => r + 1);
        }
      } else {
        setStreak(0);
        setTicoTone('hint');
        audioManager.playGentleBoop();
        onAttempt('numbers_counting', false);
        setFeedback(`Quase! Conte devagarinho e ache o número ${answer}!`);
      }
    },
    [answer, curriculum.encouragements, mode, onAttempt, onComplete, roundIdx, rounds.length, targetKey]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey) return;
      if (/^[0-9]$/.test(e.key)) {
        handleNumberInput(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNumberInput]);

  return (
    <MinigameShell
      theme="emerald"
      ariaLabel="Ilha dos Números"
      emoji="🔢"
      title="Ilha dos Números"
      levelBadge={`Nível ${skill.level}`}
      inputMode="keyboard"
      physicalKeyHint={targetKey}
      showKeyboardHint={showHint}
      progressCurrent={roundIdx}
      progressTotal={rounds.length}
      progressLabel={`${roundIdx + 1} / ${rounds.length}`}
      streak={streak}
      ticoMessage={feedback}
      ticoTone={ticoTone}
      popBurst={popBurst}
      tabs={[
        { id: 'count', label: '1. Contar Blocos', emoji: '🧱' },
        { id: 'add', label: '2. Calcular Blocos', emoji: '➕' },
      ]}
      activeTab={mode}
      onSelectTab={(nextId) => {
        audioManager.playClick();
        setMode(nextId as NumbersMode);
        setRoundIdx(0);
        setStreak(0);
        idleRef.current = 0;
        setIdleSeconds(0);
      }}
      tabListLabel="Atividades dos Números"
      onClose={onClose}
    >
      {/* Visual Counting Stage */}
      <div className="rounded-2xl bg-gradient-to-b from-emerald-50 to-sky-50 border-2 border-emerald-200 p-5 flex flex-col items-center gap-4">
        {mode === 'count' ? (
          <div className="flex flex-wrap justify-center gap-3 max-w-lg">
            {Array.from({ length: current.a }, (_, i) => (
              <div
                key={i}
                className="toy-card relative w-16 h-16 rounded-2xl bg-white border-3 border-emerald-400 flex items-center justify-center text-3xl"
              >
                <span aria-hidden="true">{current.emoji}</span>
                {showHint && (
                  <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-amber-400 border-2 border-amber-700 text-xs font-black text-slate-950 flex items-center justify-center">
                    {i + 1}
                  </span>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-4">
            <div className="toy-card flex flex-wrap justify-center gap-2 rounded-2xl bg-white border-2 border-sky-300 p-3">
              {Array.from({ length: current.a }, (_, i) => (
                <span key={i} className="text-3xl" aria-hidden="true">
                  {current.emoji}
                </span>
              ))}
              <span className="w-full text-center font-display font-black text-sky-900 text-lg">
                {current.a}
              </span>
            </div>

            <span className="font-display text-4xl font-black text-emerald-700">
              {current.op}
            </span>

            <div className="toy-card flex flex-wrap justify-center gap-2 rounded-2xl bg-white border-2 border-amber-300 p-3">
              {Array.from({ length: current.b }, (_, i) => (
                <span key={i} className="text-3xl" aria-hidden="true">
                  {current.emoji}
                </span>
              ))}
              <span className="w-full text-center font-display font-black text-amber-900 text-lg">
                {current.b}
              </span>
            </div>

            <span className="font-display text-4xl font-black text-emerald-700">=</span>
            <div className="w-16 h-16 rounded-2xl bg-amber-200 border-3 border-dashed border-amber-600 flex items-center justify-center font-display text-3xl font-black text-amber-950">
              ?
            </div>
          </div>
        )}

        {/* Visual Number Reference Strip (Keyboard-Only Input) */}
        <div
          onClick={() => {
            audioManager.playGentleBoop();
            setTicoTone('hint');
            setFeedback(`Digite o número ${answer} no seu teclado físico! ⌨️`);
          }}
          className="flex flex-wrap justify-center gap-2"
        >
          {Array.from({ length: 9 }, (_, i) => String(i + 1)).map((numStr) => {
            const isTarget = numStr === targetKey;
            return (
              <div
                key={numStr}
                className={`relative w-12 h-12 rounded-xl border-2 font-display text-xl font-black flex items-center justify-center cursor-default ${
                  isTarget && showHint
                    ? 'bg-amber-400 border-amber-700 text-slate-950 ring-4 ring-amber-200 scale-110'
                    : 'bg-white border-emerald-300 text-emerald-950'
                }`}
              >
                {numStr}
                {isTarget && showHint && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 text-xs font-black text-amber-900">
                    ⬇️
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

    </MinigameShell>
  );
};
