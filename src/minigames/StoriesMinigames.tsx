import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { audioManager } from '../core/audio';
import {
  matchesKeyTarget,
  selectSentencesForLevel,
  shouldShowHint,
} from '../learning/adaptive';
import { MinigameShell } from './MinigameShell';
import type { MinigameProps } from './types';

type StoriesMode = 'copy_paste' | 'sentences';

export const StoriesMinigames: React.FC<MinigameProps> = ({
  profile,
  curriculum,
  onAttempt,
  onComplete,
  onClose,
}) => {
  const skill = profile.skills.stories_shortcuts;
  const [mode, setMode] = useState<StoriesMode>('copy_paste');

  // Mode 1: Ctrl+C / Ctrl+V Magic Scroll
  const [copyRound, setCopyRound] = useState(0);
  const [copiedText, setCopiedText] = useState('');
  const [pastedText, setPastedText] = useState('');
  const [scrollFeedback, setScrollFeedback] = useState(
    'Passo 1: Aperte Ctrl + C no teclado para copiar!'
  );
  const [ticoTone, setTicoTone] = useState<'normal' | 'success' | 'hint'>('normal');
  const [streak, setStreak] = useState(0);

  // Mode 2: Short Sentences with optional gentle timer
  const sentences = useMemo(
    () => selectSentencesForLevel(curriculum, profile.ageTrack, skill.level),
    [curriculum, profile.ageTrack, skill.level]
  );
  const [sentIdx, setSentIdx] = useState(0);
  const [charIdx, setCharIdx] = useState(0);
  const [idleSeconds, setIdleSeconds] = useState(0);
  const [optionalTimerOn, setOptionalTimerOn] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [popBurst, setPopBurst] = useState<string | null>(null);
  const idleRef = useRef(0);

  const phraseToCopy = curriculum.copyPhrases[copyRound % curriculum.copyPhrases.length];
  const currentSentence = sentences[sentIdx] || sentences[0];
  const expectedChar = currentSentence.text[charIdx] || '';

  useEffect(() => {
    setTicoTone('normal');
    if (mode === 'copy_paste') {
      audioManager.speak(`Copie a frase mágica: ${phraseToCopy}`);
    } else {
      audioManager.speak(currentSentence.voicePrompt);
    }
  }, [mode, phraseToCopy, currentSentence]);

  useEffect(() => {
    const t = window.setInterval(() => {
      idleRef.current += 0.5;
      setIdleSeconds(idleRef.current);
      if (mode === 'sentences' && optionalTimerOn) {
        setElapsedSec((s) => s + 0.5);
      }
    }, 500);
    return () => window.clearInterval(t);
  }, [mode, optionalTimerOn]);

  const handleCopyAction = useCallback(() => {
    setCopiedText(phraseToCopy);
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(phraseToCopy).catch(() => {});
    }
    audioManager.playPop();
    onAttempt('stories_shortcuts', true);
    setStreak((s) => s + 1);
    setTicoTone('success');
    setPopBurst('📋 Copiado!');
    window.setTimeout(() => setPopBurst(null), 600);
    setScrollFeedback('Muito bem! Agora aperte Ctrl + V no teclado para colar!');
    audioManager.speak('Muito bem! Agora aperte Control V para colar no livro mágico!');
  }, [onAttempt, phraseToCopy]);

  const handlePasteAction = useCallback(() => {
    const text = copiedText || phraseToCopy;
    setPastedText(text);
    audioManager.playSuccess();
    onAttempt('stories_shortcuts', true);
    setStreak((s) => s + 1);
    setTicoTone('success');
    setPopBurst('📖 Colado!');
    window.setTimeout(() => setPopBurst(null), 600);

    if (copyRound + 1 >= 3) {
      audioManager.playCelebration();
      onComplete({
        skillId: 'stories_shortcuts',
        minigameId: 'stories_copypaste',
        stars: 3,
        coins: 15,
        stickerId: 'sticker_book',
        title: 'Mago do Copiar e Colar!',
        summary: 'Você dominou Ctrl+C e Ctrl+V nas histórias!',
      });
    } else {
      setTimeout(() => {
        setCopyRound((r) => r + 1);
        setCopiedText('');
        setPastedText('');
        setTicoTone('normal');
        setScrollFeedback('Nova frase mágica! Copie com Ctrl + C!');
      }, 650);
    }
  }, [copiedText, copyRound, onAttempt, onComplete, phraseToCopy]);

  const handleSentenceChar = useCallback(
    (key: string) => {
      if (mode !== 'sentences' || !expectedChar) return;
      if (key === 'Backspace') {
        setCharIdx((i) => Math.max(0, i - 1));
        return;
      }
      if (key.length !== 1) return;

      if (matchesKeyTarget(key, expectedChar, profile.ageTrack === '5-6')) {
        idleRef.current = 0;
        setIdleSeconds(0);
        audioManager.playPop();
        onAttempt('stories_shortcuts', true);
        setStreak((s) => s + 1);
        setTicoTone('success');
        setPopBurst('+1 ✨');
        window.setTimeout(() => setPopBurst(null), 550);

        const nextIdx = charIdx + 1;
        if (nextIdx >= currentSentence.text.length) {
          audioManager.playSuccess();
          if (sentIdx + 1 >= sentences.length) {
            audioManager.playCelebration();
            onComplete({
              skillId: 'stories_shortcuts',
              minigameId: 'stories_sentences',
              stars: 3,
              coins: 15,
              stickerId: 'sticker_book',
              title: 'Autor de Histórias!',
              summary: 'Você escreveu todas as frases da história!',
            });
          } else {
            setSentIdx((s) => s + 1);
            setCharIdx(0);
          }
        } else {
          setCharIdx(nextIdx);
        }
      } else {
        setStreak(0);
        setTicoTone('hint');
        audioManager.playGentleBoop();
        onAttempt('stories_shortcuts', false);
      }
    },
    [
      charIdx,
      currentSentence.text.length,
      expectedChar,
      mode,
      onAttempt,
      onComplete,
      profile.ageTrack,
      sentIdx,
      sentences.length,
    ]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (mode === 'copy_paste') {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
          e.preventDefault();
          handleCopyAction();
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
          e.preventDefault();
          handlePasteAction();
        }
        return;
      }
      if (e.repeat || e.ctrlKey || e.metaKey) return;
      if (e.key === ' ' || e.key === 'Backspace') e.preventDefault();
      handleSentenceChar(e.key);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCopyAction, handlePasteAction, handleSentenceChar, mode]);

  const showHint = shouldShowHint(idleSeconds, profile.ageTrack);

  return (
    <MinigameShell
      theme="purple"
      ariaLabel="Ilha das Histórias"
      emoji="📖"
      title="Ilha das Histórias"
      levelBadge={`Nível ${skill.level}`}
      inputMode="keyboard"
      physicalKeyHint={
        mode === 'copy_paste' ? (copiedText ? 'Ctrl + V' : 'Ctrl + C') : expectedChar
      }
      showKeyboardHint={showHint}
      progressCurrent={mode === 'copy_paste' ? copyRound : sentIdx}
      progressTotal={mode === 'copy_paste' ? 3 : sentences.length}
      progressLabel={
        mode === 'copy_paste'
          ? `${copyRound + 1} / 3`
          : `${sentIdx + 1} / ${sentences.length}`
      }
      streak={streak}
      ticoMessage={
        mode === 'copy_paste'
          ? scrollFeedback
          : `Digite a frase da história (${sentIdx + 1}/${sentences.length})`
      }
      ticoTone={ticoTone}
      popBurst={popBurst}
      tabs={[
        { id: 'copy_paste', label: '1. Copie e Cole (Ctrl+C/V)', emoji: '📋' },
        { id: 'sentences', label: '2. Escrever Frases', emoji: '✍️' },
      ]}
      activeTab={mode}
      onSelectTab={(nextId) => {
        audioManager.playClick();
        setMode(nextId as StoriesMode);
        setStreak(0);
      }}
      tabListLabel="Atividades das Histórias"
      extraControls={
        mode === 'sentences' ? (
          <button
            type="button"
            onClick={() => {
              setOptionalTimerOn((v) => !v);
              setElapsedSec(0);
            }}
            className={`toy-btn rounded-xl px-3 py-2 font-display font-extrabold text-sm border-2 cursor-pointer ${
              optionalTimerOn
                ? 'bg-purple-600 text-white border-purple-800'
                : 'bg-purple-50 text-purple-900 border-purple-200'
            }`}
          >
            ⏱️ {optionalTimerOn ? `${Math.floor(elapsedSec)}s` : 'Cronômetro'}
          </button>
        ) : undefined
      }
      onClose={onClose}
    >
      {mode === 'copy_paste' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 rounded-2xl bg-purple-50 border-2 border-purple-200 p-5">
          {/* Golden Scroll to Copy */}
          <div className="toy-card bg-amber-50 border-2 border-amber-300 rounded-2xl p-5 flex flex-col items-center gap-4">
            <span className="font-display text-sm font-black text-amber-900">
              1. Pergaminho Mágico ({copyRound + 1}/3)
            </span>
            <div className="px-5 py-4 rounded-xl bg-white border-2 border-amber-400 font-display text-2xl font-black text-slate-900 select-all text-center">
              {phraseToCopy}
            </div>
            <div
              onClick={() => {
                audioManager.playGentleBoop();
                setTicoTone('hint');
                setScrollFeedback('Use as teclas Ctrl + C do seu teclado! ⌨️');
              }}
              className={`relative px-5 py-3 rounded-xl bg-amber-400 border-2 border-amber-700 text-slate-950 font-display font-black text-base cursor-default ${
                !copiedText ? 'ring-4 ring-amber-200' : 'opacity-65'
              }`}
            >
              {copiedText ? '✅ Copiado!' : '⌨️ Aperte Ctrl + C'}
              {!copiedText && (
                <span className="ml-2 inline-block animate-bounce" aria-hidden="true">
                  👈
                </span>
              )}
            </div>
          </div>

          {/* Storybook to Paste */}
          <div className="toy-card bg-white border-2 border-purple-300 rounded-2xl p-5 flex flex-col items-center gap-4">
            <span className="font-display text-sm font-black text-purple-900">
              2. Livro Encantado
            </span>
            <div className="w-full min-h-[72px] px-4 py-4 rounded-xl bg-purple-50 border-2 border-dashed border-purple-400 font-display text-2xl font-black text-purple-900 flex items-center justify-center text-center">
              {pastedText ||
                (copiedText
                  ? 'Pronto! Agora aperte Ctrl + V!'
                  : 'Esperando você copiar com Ctrl + C...')}
            </div>
            <div
              onClick={() => {
                audioManager.playGentleBoop();
                setTicoTone('hint');
                setScrollFeedback('Use as teclas Ctrl + V do seu teclado! ⌨️');
              }}
              className={`px-5 py-3 rounded-xl border-2 font-display font-black text-base transition cursor-default ${
                copiedText
                  ? 'bg-purple-600 border-purple-800 text-white ring-4 ring-purple-300'
                  : 'bg-slate-200 border-slate-300 text-slate-500'
              }`}
            >
              ⌨️ Aperte Ctrl + V
              {copiedText && !pastedText && (
                <span className="ml-2 inline-block animate-bounce" aria-hidden="true">
                  👈
                </span>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-purple-50 border-2 border-purple-200 p-5 flex flex-col items-center gap-4">
          <div className="text-5xl" aria-hidden="true">
            {currentSentence.emoji}
          </div>
          <div className="flex flex-wrap justify-center gap-1.5 pt-2">
            {currentSentence.text.split('').map((ch, idx) => {
              const done = idx < charIdx;
              const current = idx === charIdx;
              return (
                <span
                  key={idx}
                  className={`relative inline-flex items-center justify-center rounded-xl border-2 font-display text-2xl font-black ${
                    ch === ' ' ? 'w-8 h-12' : 'w-11 h-12'
                  } ${
                    done
                      ? 'bg-emerald-500 border-emerald-700 text-white'
                      : current
                      ? 'bg-amber-300 border-amber-600 text-slate-950 scale-110'
                      : 'bg-white border-slate-300 text-slate-400'
                  }`}
                >
                  {current && (
                    <span
                      className="absolute -top-5 left-1/2 -translate-x-1/2 text-xs animate-bounce"
                      aria-hidden="true"
                    >
                      ⬇️
                    </span>
                  )}
                  {ch === ' ' ? '␣' : ch}
                </span>
              );
            })}
          </div>
        </div>
      )}
    </MinigameShell>
  );
};
