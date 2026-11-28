import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { audioManager } from '../core/audio';
import {
  matchesKeyTarget,
  selectLetterPool,
  shouldShowHint,
} from '../learning/adaptive';
import { MinigameShell } from './MinigameShell';
import type { MinigameProps } from './types';

type InfiniteInputMode = 'mouse' | 'keyboard';

interface MouseChallenge {
  kind: 'balloon' | 'pattern' | 'count';
  prompt: string;
  visualItems: string[];
  options: Array<{ id: string; label: string; sub?: string; color?: string }>;
  answerId: string;
}

interface KeyboardChallenge {
  kind: 'letter' | 'number' | 'note';
  prompt: string;
  targetKey: string;
  emoji: string;
  displayLabel: string;
  countVisual?: number;
  noteFreq?: number;
  noteColor?: string;
}

const BALLOON_PALETTE = [
  { name: 'Azul', hex: '#38bdf8', emoji: '🎈' },
  { name: 'Vermelho', hex: '#ef4444', emoji: '🎈' },
  { name: 'Verde', hex: '#22c55e', emoji: '🎈' },
  { name: 'Roxo', hex: '#8b5cf6', emoji: '🎈' },
];

const PATTERN_POOL = [
  { seq: ['🔴', '🔵', '🔴', '🔵'], answer: '🔴', opts: ['🔴', '🔵', '🟡'] },
  { seq: ['⭐', '🌙', '⭐', '🌙'], answer: '⭐', opts: ['🌙', '⭐', '☀️'] },
  { seq: ['🍎', '🍌', '🍎', '🍌'], answer: '🍎', opts: ['🍎', '🍇', '🍌'] },
  { seq: ['🟩', '🟩', '🟣', '🟩', '🟩'], answer: '🟣', opts: ['🟩', '🟣', '🟡'] },
  { seq: ['🔺', '🟨', '🔵', '🔺', '🟨'], answer: '🔵', opts: ['🔺', '🟨', '🔵'] },
];

const COUNT_EMOJIS = ['🧱', '⭐', '🍎', '🐤', '🌸', '🍓'];

export const InfiniteMinigame: React.FC<MinigameProps> = ({
  profile,
  curriculum,
  onAttempt,
  onComplete,
  onClose,
}) => {
  const [inputMode, setInputMode] = useState<InfiniteInputMode>('mouse');
  const [hits, setHits] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [idleSeconds, setIdleSeconds] = useState(0);
  const [ticoTone, setTicoTone] = useState<'normal' | 'success' | 'hint'>('normal');
  const [popBurst, setPopBurst] = useState<string | null>(null);
  const idleRef = useRef(0);

  const letterPool = useMemo(
    () =>
      selectLetterPool(
        curriculum,
        profile.ageTrack,
        Math.max(profile.skills.keyboard_letters_special.level, 3)
      ),
    [curriculum, profile.ageTrack, profile.skills.keyboard_letters_special.level]
  );

  const createMouseChallenge = useCallback((step: number): MouseChallenge => {
    const kindIdx = step % 3;
    if (kindIdx === 0) {
      const targetIdx = Math.floor(Math.random() * BALLOON_PALETTE.length);
      const target = BALLOON_PALETTE[targetIdx];
      return {
        kind: 'balloon',
        prompt: `Estoure o balão ${target.name}!`,
        visualItems: [],
        options: BALLOON_PALETTE.map((b, idx) => ({
          id: b.name,
          label: `${idx + 1}`,
          sub: b.name,
          color: b.hex,
        })),
        answerId: target.name,
      };
    }
    if (kindIdx === 1) {
      const pat = PATTERN_POOL[(step + Math.floor(Math.random() * PATTERN_POOL.length)) % PATTERN_POOL.length];
      return {
        kind: 'pattern',
        prompt: 'Clique na peça que completa a sequência!',
        visualItems: pat.seq,
        options: pat.opts.map((o) => ({ id: o, label: o })),
        answerId: pat.answer,
      };
    }
    const count = 2 + Math.floor(Math.random() * (profile.ageTrack === '5-6' ? 5 : 7));
    const emoji = COUNT_EMOJIS[step % COUNT_EMOJIS.length];
    const distractors = new Set<number>([count]);
    while (distractors.size < 4) {
      const delta = Math.floor(Math.random() * 5) - 2;
      const cand = Math.max(1, Math.min(9, count + delta));
      distractors.add(cand);
    }
    const sorted = Array.from(distractors).sort((a, b) => a - b);
    return {
      kind: 'count',
      prompt: `Conte e clique no número ${count}!`,
      visualItems: Array.from({ length: count }, () => emoji),
      options: sorted.map((n) => ({ id: String(n), label: String(n) })),
      answerId: String(count),
    };
  }, [profile.ageTrack]);

  const createKeyboardChallenge = useCallback(
    (step: number): KeyboardChallenge => {
      const kindIdx = step % 3;
      if (kindIdx === 0) {
        const ch = letterPool[Math.floor(Math.random() * letterPool.length)] || 'A';
        return {
          kind: 'letter',
          prompt: `Aperte a tecla ${ch} no seu teclado!`,
          targetKey: ch,
          emoji: '🔤',
          displayLabel: ch,
        };
      }
      if (kindIdx === 1) {
        const n = 1 + Math.floor(Math.random() * 9);
        return {
          kind: 'number',
          prompt: `Conte os blocos e aperte o número ${n}!`,
          targetKey: String(n),
          emoji: COUNT_EMOJIS[step % COUNT_EMOJIS.length],
          displayLabel: String(n),
          countVisual: n,
        };
      }
      const note =
        curriculum.musicNotes[Math.floor(Math.random() * curriculum.musicNotes.length)] ||
        curriculum.musicNotes[0];
      return {
        kind: 'note',
        prompt: `Toque a nota ${note.noteName} apertando a tecla ${note.key}!`,
        targetKey: note.key,
        emoji: '🎵',
        displayLabel: `${note.noteName} (${note.key})`,
        noteFreq: note.freq,
        noteColor: note.color,
      };
    },
    [curriculum.musicNotes, letterPool]
  );

  const [mouseChallenge, setMouseChallenge] = useState<MouseChallenge>(() =>
    createMouseChallenge(0)
  );
  const [keyboardChallenge, setKeyboardChallenge] = useState<KeyboardChallenge>(() =>
    createKeyboardChallenge(0)
  );
  const [ticoMessage, setTicoMessage] = useState<string>(() => mouseChallenge.prompt);

  useEffect(() => {
    const timer = window.setInterval(() => {
      idleRef.current += 0.5;
      setIdleSeconds(idleRef.current);
    }, 500);
    return () => window.clearInterval(timer);
  }, []);

  // Block keyboard when in Mouse Infinite mode
  useEffect(() => {
    if (inputMode !== 'mouse') return;
    const blockKeyboard = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Tab') return;
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) {
        audioManager.playGentleBoop();
        setTicoTone('hint');
        setTicoMessage('No Infinito Mouse, use apenas cliques do mouse! 🖱️');
      }
    };
    window.addEventListener('keydown', blockKeyboard, true);
    return () => window.removeEventListener('keydown', blockKeyboard, true);
  }, [inputMode]);

  const showHint = shouldShowHint(idleSeconds, profile.ageTrack);

  const handleSuccessAdvance = useCallback(
    (nextMode: InfiniteInputMode, currentHits: number) => {
      const nextHits = currentHits + 1;
      const nextStreak = streak + 1;
      setHits(nextHits);
      setStreak(nextStreak);
      setBestStreak((b) => Math.max(b, nextStreak));
      idleRef.current = 0;
      setIdleSeconds(0);
      setTicoTone('success');

      const milestone = nextHits % 5 === 0;
      setPopBurst(milestone ? `🎉 Meta ${nextHits}! +2 🪙` : `🔥 +1 (${nextStreak}x)`);
      window.setTimeout(() => setPopBurst(null), 650);

      if (milestone) {
        audioManager.playCelebration();
      } else {
        audioManager.playSuccess();
      }

      if (nextMode === 'mouse') {
        const nextCh = createMouseChallenge(nextHits);
        setMouseChallenge(nextCh);
        setTicoMessage(
          milestone ? `Incrível, ${nextHits} acertos! ${nextCh.prompt}` : nextCh.prompt
        );
        audioManager.speak(nextCh.prompt, false);
      } else {
        const nextCh = createKeyboardChallenge(nextHits);
        setKeyboardChallenge(nextCh);
        setTicoMessage(
          milestone ? `Incrível, ${nextHits} acertos! ${nextCh.prompt}` : nextCh.prompt
        );
        audioManager.speak(nextCh.prompt, false);
      }
    },
    [createKeyboardChallenge, createMouseChallenge, streak]
  );

  const handleMouseOptionClick = (optId: string) => {
    if (inputMode !== 'mouse') return;
    idleRef.current = 0;
    setIdleSeconds(0);
    if (optId === mouseChallenge.answerId) {
      onAttempt('logic_sequences', true);
      handleSuccessAdvance('mouse', hits);
    } else {
      setStreak(0);
      setTicoTone('hint');
      audioManager.playGentleBoop();
      onAttempt('logic_sequences', false);
      setTicoMessage(`Quase! Tente olhar com calma: ${mouseChallenge.prompt}`);
    }
  };

  const handleKeyInput = useCallback(
    (pressedKey: string) => {
      if (inputMode !== 'keyboard') return;
      if (pressedKey.length !== 1) return;
      idleRef.current = 0;
      setIdleSeconds(0);

      if (matchesKeyTarget(pressedKey, keyboardChallenge.targetKey, profile.ageTrack === '5-6')) {
        if (keyboardChallenge.noteFreq) {
          audioManager.playMusicalNote(keyboardChallenge.noteFreq);
        }
        onAttempt('keyboard_letters_special', true);
        handleSuccessAdvance('keyboard', hits);
      } else {
        setStreak(0);
        setTicoTone('hint');
        audioManager.playGentleBoop();
        onAttempt('keyboard_letters_special', false);
        setTicoMessage(
          `Quase! Procure a tecla "${keyboardChallenge.targetKey}" no seu teclado físico!`
        );
      }
    },
    [
      handleSuccessAdvance,
      hits,
      inputMode,
      keyboardChallenge,
      onAttempt,
      profile.ageTrack,
    ]
  );

  useEffect(() => {
    if (inputMode !== 'keyboard') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey) return;
      if (e.key === ' ') e.preventDefault();
      handleKeyInput(e.key);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleKeyInput, inputMode]);

  const handleSwitchMode = (nextId: string) => {
    const next = nextId as InfiniteInputMode;
    audioManager.playClick();
    idleRef.current = 0;
    setIdleSeconds(0);
    setTicoTone('normal');
    setInputMode(next);
    if (next === 'mouse') {
      const ch = createMouseChallenge(hits);
      setMouseChallenge(ch);
      setTicoMessage(ch.prompt);
      audioManager.speak(ch.prompt);
    } else {
      const ch = createKeyboardChallenge(hits);
      setKeyboardChallenge(ch);
      setTicoMessage(ch.prompt);
      audioManager.speak(ch.prompt);
    }
  };

  const earnedStars = hits > 0 ? Math.max(1, Math.floor(hits / 3)) : 0;
  const earnedCoins = hits * 2 + Math.floor(hits / 5) * 2;
  const lapProgress = hits % 5 === 0 && hits > 0 ? 5 : hits % 5;

  const handleFinishAndCollect = () => {
    if (hits === 0) {
      onClose();
      return;
    }
    audioManager.playCelebration();
    onComplete({
      skillId: inputMode === 'mouse' ? 'logic_sequences' : 'keyboard_letters_special',
      minigameId: `infinite_${inputMode}`,
      stars: earnedStars,
      coins: earnedCoins,
      title: 'Campeão do Modo Infinito!',
      summary: `Você fez ${hits} acertos (maior combo: ${bestStreak}x) e ganhou recompensas!`,
    });
  };

  return (
    <MinigameShell
      theme="violet"
      ariaLabel="Modo Infinito"
      emoji="♾️"
      title="Modo Infinito"
      levelBadge={`${hits} acertos`}
      inputMode={inputMode}
      physicalKeyHint={inputMode === 'keyboard' ? keyboardChallenge.targetKey : null}
      showKeyboardHint={inputMode === 'keyboard' && showHint}
      progressCurrent={lapProgress}
      progressTotal={5}
      progressLabel={`Meta ${lapProgress}/5 · ⭐ ${earnedStars} · 🪙 ${earnedCoins}`}
      streak={streak}
      ticoMessage={ticoMessage}
      ticoTone={ticoTone}
      popBurst={popBurst}
      tabs={[
        { id: 'mouse', label: 'Infinito Mouse', emoji: '🖱️' },
        { id: 'keyboard', label: 'Infinito Teclado', emoji: '⌨️' },
      ]}
      activeTab={inputMode}
      onSelectTab={handleSwitchMode}
      tabListLabel="Modos do Desafio Infinito"
      extraControls={
        hits > 0 ? (
          <button
            type="button"
            onClick={handleFinishAndCollect}
            className="toy-btn rounded-xl bg-emerald-500 hover:bg-emerald-600 border-2 border-emerald-700 border-b-4 text-white px-3.5 py-2 font-display font-black text-sm cursor-pointer"
          >
            🏁 Pegar +⭐{earnedStars} +🪙{earnedCoins}
          </button>
        ) : undefined
      }
      onClose={handleFinishAndCollect}
    >
      {inputMode === 'mouse' ? (
        <div className="rounded-2xl bg-gradient-to-b from-violet-50 to-sky-50 border-2 border-violet-200 p-5 sm:p-6 flex flex-col items-center gap-5 min-h-[290px] justify-center">
          {/* Visual prompt area */}
          {mouseChallenge.kind === 'pattern' && (
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {mouseChallenge.visualItems.map((item, idx) => (
                <div
                  key={idx}
                  className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white border-3 border-violet-300 flex items-center justify-center text-3xl"
                >
                  {item}
                </div>
              ))}
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-amber-200 border-3 border-dashed border-amber-600 flex items-center justify-center font-display text-3xl font-black text-amber-950">
                ?
              </div>
            </div>
          )}

          {mouseChallenge.kind === 'count' && (
            <div className="flex flex-wrap items-center justify-center gap-2.5 max-w-md bg-white rounded-2xl border-2 border-violet-200 p-4">
              {mouseChallenge.visualItems.map((item, idx) => (
                <div
                  key={idx}
                  className="w-12 h-12 rounded-xl bg-violet-50 border-2 border-violet-200 flex items-center justify-center text-2xl"
                >
                  {item}
                </div>
              ))}
            </div>
          )}

          {mouseChallenge.kind === 'balloon' && (
            <div className="rounded-2xl bg-white border-2 border-violet-300 px-6 py-3 font-display text-xl font-black text-violet-950">
              🎯 Alvo: <span className="text-violet-700">{mouseChallenge.answerId}</span>
            </div>
          )}

          {/* Clickable Mouse Options */}
          <div className="flex flex-wrap justify-center gap-4">
            {mouseChallenge.options.map((opt) => {
              const isCorrect = opt.id === mouseChallenge.answerId;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleMouseOptionClick(opt.id)}
                  style={opt.color ? { backgroundColor: opt.color } : undefined}
                  className={`toy-btn relative min-w-[96px] h-24 px-4 rounded-2xl border-3 border-b-4 flex flex-col items-center justify-center font-display font-black cursor-pointer hover:scale-105 ${
                    opt.color
                      ? 'border-white text-white text-2xl'
                      : 'bg-white border-violet-400 text-slate-950 text-3xl hover:bg-violet-50'
                  } ${isCorrect && showHint ? 'ring-4 ring-amber-400 scale-105' : ''}`}
                >
                  <span>{opt.label}</span>
                  {opt.sub && <span className="text-xs font-extrabold">{opt.sub}</span>}
                  {isCorrect && showHint && (
                    <span
                      className="absolute -top-6 left-1/2 -translate-x-1/2 text-base animate-bounce"
                      aria-hidden="true"
                    >
                      👇
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-gradient-to-b from-violet-50 to-amber-50 border-2 border-violet-200 p-5 flex flex-col items-center justify-center gap-4 min-h-[240px]">
          {keyboardChallenge.kind === 'number' && keyboardChallenge.countVisual ? (
            <div className="flex flex-wrap justify-center gap-2.5">
              {Array.from({ length: keyboardChallenge.countVisual }, (_, i) => (
                <div
                  key={i}
                  className="w-12 h-12 rounded-xl bg-white border-2 border-violet-300 flex items-center justify-center text-2xl"
                >
                  {keyboardChallenge.emoji}
                </div>
              ))}
            </div>
          ) : (
            <div
              onClick={() => {
                audioManager.playGentleBoop();
                setTicoTone('hint');
                setTicoMessage(
                  `Aperte a tecla "${keyboardChallenge.targetKey}" no seu teclado físico! ⌨️`
                );
              }}
              style={
                keyboardChallenge.noteColor
                  ? { backgroundColor: keyboardChallenge.noteColor }
                  : undefined
              }
              className={`toy-card px-8 py-4 rounded-3xl border-4 flex flex-col items-center gap-1 cursor-default ${
                keyboardChallenge.noteColor
                  ? 'border-white text-white'
                  : 'bg-white border-violet-400 text-violet-950'
              }`}
            >
              <span className="text-4xl" aria-hidden="true">
                {keyboardChallenge.emoji}
              </span>
              <span className="font-display text-4xl sm:text-5xl font-black">
                {keyboardChallenge.displayLabel}
              </span>
            </div>
          )}
        </div>
      )}
    </MinigameShell>
  );
};
