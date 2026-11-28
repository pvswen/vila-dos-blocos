import React, { useEffect, useState } from 'react';
import type { AgeTrack, AvatarConfig } from '../learning/types';

interface TitleScreenProps {
  playerName: string;
  ageTrack: AgeTrack;
  avatar: AvatarConfig;
  onChangeName: (name: string) => void;
  onChangeAgeTrack: (track: AgeTrack) => void;
  onChangeAvatar: (patch: Partial<AvatarConfig>) => void;
  onStart: () => void;
}

const AGE_TRACKS: Array<{
  id: AgeTrack;
  label: string;
  desc: string;
  emoji: string;
}> = [
  {
    id: '5-6',
    label: '5 a 6 anos',
    desc: 'Mouse, primeiras letras e palavras',
    emoji: '🦊',
  },
  {
    id: '7-9',
    label: '7 a 9 anos',
    desc: 'Sílabas, acentos ABNT2 e frases',
    emoji: '🦉',
  },
  {
    id: '10-12',
    label: '10 a 12 anos',
    desc: 'Digitação rápida, atalhos e desafios',
    emoji: '🚀',
  },
];

const SKIN_OPTIONS = [
  { label: 'Pele clara', value: '#fcd5b5' },
  { label: 'Pele dourada', value: '#eab676' },
  { label: 'Pele morena', value: '#c68642' },
  { label: 'Pele retinta', value: '#8d5524' },
];

const HAIR_OPTIONS = [
  { label: 'Cabelo castanho', value: '#7c4a21' },
  { label: 'Cabelo preto', value: '#1e293b' },
  { label: 'Cabelo loiro', value: '#facc15' },
  { label: 'Cabelo ruivo', value: '#ea580c' },
  { label: 'Cabelo azul', value: '#0284c7' },
];

const SHIRT_OPTIONS = [
  { label: 'Camisa azul', value: '#3b82f6' },
  { label: 'Camisa vermelha', value: '#ef4444' },
  { label: 'Camisa verde', value: '#22c55e' },
  { label: 'Camisa amarela', value: '#eab308' },
  { label: 'Camisa rosa', value: '#ec4899' },
];

const BACKPACK_OPTIONS = [
  { label: 'Mochila amarela', value: '#eab308' },
  { label: 'Mochila turquesa', value: '#06b6d4' },
  { label: 'Mochila roxa', value: '#8b5cf6' },
  { label: 'Mochila laranja', value: '#f97316' },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  playerName,
  ageTrack,
  avatar,
  onChangeName,
  onChangeAgeTrack,
  onChangeAvatar,
  onStart,
}) => {
  const [showCustomizer, setShowCustomizer] = useState(false);

  const skinColor = avatar.skinColor || '#fcd5b5';
  const hairColor = avatar.hairColor || '#7c4a21';
  const shirtColor = avatar.shirtColor || '#3b82f6';
  const backpackColor = avatar.backpackColor || '#eab308';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT') {
        if (e.key === 'Enter') {
          e.preventDefault();
          onStart();
        }
        return;
      }
      if (tag === 'BUTTON') return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onStart]);

  const handleRandomize = () => {
    const pick = <T,>(arr: Array<{ value: T }>) => arr[Math.floor(Math.random() * arr.length)].value;
    onChangeAvatar({
      skinColor: pick(SKIN_OPTIONS),
      hairColor: pick(HAIR_OPTIONS),
      shirtColor: pick(SHIRT_OPTIONS),
      backpackColor: pick(BACKPACK_OPTIONS),
    });
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6 pointer-events-none">
      {/* Top-left Brand Emblem + Optional Avatar Customizer side card */}
      <div className="flex flex-col md:flex-row items-start gap-4">
        <div className="hud-surface toy-card pointer-events-auto w-full max-w-md rounded-3xl border-4 border-sky-400 p-5 sm:p-6">
          {/* Custom Inline SVG Blocky Title Lockup */}
          <div className="flex items-center gap-3 mb-4">
            <svg viewBox="0 0 64 64" className="w-14 h-14 shrink-0" aria-hidden="true">
              <rect x="4" y="28" width="26" height="26" rx="5" fill="#f97316" stroke="#7c2d12" strokeWidth="3" />
              <rect x="34" y="28" width="26" height="26" rx="5" fill="#22c55e" stroke="#14532d" strokeWidth="3" />
              <rect x="19" y="6" width="26" height="26" rx="5" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="3" />
              <circle cx="32" cy="19" r="5" fill="#facc15" />
            </svg>
            <div>
              <h1 className="font-display text-3xl sm:text-4xl font-black text-sky-950 leading-tight">
                Vila dos Blocos
              </h1>
              <p className="text-sm font-bold text-slate-600">
                Aventura 3D de Mouse e Teclado
              </p>
            </div>
          </div>

          {/* Step 1: Friendly Name */}
          <label className="block mb-3">
            <span className="block text-sm font-extrabold text-slate-800 mb-1">
              1. Como você se chama?
            </span>
            <input
              type="text"
              maxLength={16}
              value={playerName}
              onChange={(e) => onChangeName(e.target.value)}
              placeholder="Seu nome"
              className="w-full rounded-xl border-2 border-sky-300 bg-sky-50 px-3.5 py-2 font-display text-lg font-bold text-slate-900 focus:border-sky-600 focus:outline-none"
            />
          </label>

          {/* Step 2: Age Track Selector */}
          <div className="mb-4">
            <span className="block text-sm font-extrabold text-slate-800 mb-2">
              2. Escolha sua trilha:
            </span>
            <div className="grid grid-cols-3 gap-2">
              {AGE_TRACKS.map((t) => {
                const selected = ageTrack === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onChangeAgeTrack(t.id)}
                    aria-pressed={selected}
                    className={`toy-btn rounded-2xl border-2 p-2.5 text-center cursor-pointer ${
                      selected
                        ? 'bg-amber-400 border-amber-700 text-slate-950'
                        : 'bg-slate-50 border-slate-300 text-slate-800 hover:bg-sky-50'
                    }`}
                  >
                    <div className="text-2xl">{t.emoji}</div>
                    <div className="font-display font-extrabold text-sm mt-0.5">{t.label}</div>
                    <div className="text-[11px] leading-tight mt-0.5 opacity-85">{t.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            aria-expanded={showCustomizer}
            onClick={() => setShowCustomizer((v) => !v)}
            className={`toy-btn w-full mb-3 rounded-2xl border-2 py-2.5 px-4 font-display text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer ${
              showCustomizer
                ? 'bg-sky-100 border-sky-500 text-sky-950'
                : 'bg-slate-50 hover:bg-sky-50 border-slate-300 text-slate-800'
            }`}
          >
            <span>🎨</span>
            <span>{showCustomizer ? 'Fechar Personalização' : 'Personalizar Avatar (opcional)'}</span>
          </button>

          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="hud-btn-primary toy-btn w-full rounded-2xl bg-emerald-500 hover:bg-emerald-600 border-2 border-emerald-700 border-b-4 py-3.5 px-6 font-display text-2xl font-black text-white cursor-pointer"
          >
            Jogar!
          </button>
        </div>

        {/* Optional Avatar Customization Panel */}
        {showCustomizer && (
          <section
            aria-label="Personalizar Avatar"
            className="hud-surface toy-card pointer-events-auto w-full max-w-sm rounded-3xl border-4 border-amber-400 p-5 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-black text-slate-900">
                Seu Explorador
              </h2>
              <button
                type="button"
                onClick={handleRandomize}
                className="rounded-xl bg-amber-100 hover:bg-amber-200 border border-amber-300 px-3 py-1.5 text-xs font-extrabold text-amber-950 cursor-pointer"
              >
                🎲 Aleatório
              </button>
            </div>

            {/* Live Refined Explorer Avatar SVG Preview */}
            <div className="flex items-center justify-center rounded-2xl bg-gradient-to-b from-sky-100 to-emerald-100 border-2 border-sky-200 py-3">
              <svg viewBox="0 0 120 132" className="w-28 h-28" aria-label="Prévia do avatar">
                {/* Ground contact shadow */}
                <ellipse cx="60" cy="123" rx="30" ry="5" fill="#0f172a" opacity="0.16" />

                {/* Backpack straps & sleeping roll peek */}
                <rect x="27" y="54" width="12" height="32" rx="5" fill={backpackColor} stroke="#1e293b" strokeWidth="2.5" />
                <rect x="81" y="54" width="12" height="32" rx="5" fill={backpackColor} stroke="#1e293b" strokeWidth="2.5" />
                <rect x="33" y="48" width="54" height="8" rx="4" fill="#ef4444" stroke="#7f1d1d" strokeWidth="2" />

                {/* Pants & Legs */}
                <rect x="38" y="88" width="17" height="24" rx="4" fill="#334155" stroke="#1e293b" strokeWidth="2.5" />
                <rect x="65" y="88" width="17" height="24" rx="4" fill="#334155" stroke="#1e293b" strokeWidth="2.5" />

                {/* Dual-tone Explorer Sneakers */}
                <rect x="34" y="109" width="23" height="11" rx="4" fill="#f97316" stroke="#7c2d12" strokeWidth="2.5" />
                <rect x="35" y="116" width="21" height="4" rx="2" fill="#f8fafc" />
                <rect x="63" y="109" width="23" height="11" rx="4" fill="#f97316" stroke="#7c2d12" strokeWidth="2.5" />
                <rect x="64" y="116" width="21" height="4" rx="2" fill="#f8fafc" />

                {/* Sleeves, Cuffs & Hands */}
                <rect x="17" y="54" width="15" height="26" rx="5" fill={shirtColor} stroke="#1e293b" strokeWidth="2.5" />
                <circle cx="24.5" cy="84" r="6" fill={skinColor} stroke="#1e293b" strokeWidth="2.5" />
                <rect x="88" y="54" width="15" height="26" rx="5" fill={shirtColor} stroke="#1e293b" strokeWidth="2.5" />
                <circle cx="95.5" cy="84" r="6" fill={skinColor} stroke="#1e293b" strokeWidth="2.5" />

                {/* Torso, Shirt Collar & Belt */}
                <rect x="33" y="52" width="54" height="39" rx="9" fill={shirtColor} stroke="#1e293b" strokeWidth="2.5" />
                <polygon points="48,52 60,62 72,52" fill="#f8fafc" stroke="#1e293b" strokeWidth="2" />
                <rect x="34" y="81" width="52" height="7" rx="2" fill="#78350f" stroke="#451a03" strokeWidth="2" />
                <rect x="55" y="80" width="10" height="9" rx="2" fill="#facc15" stroke="#78350f" strokeWidth="1.8" />

                {/* Ears */}
                <circle cx="33" cy="36" r="6" fill={skinColor} stroke="#1e293b" strokeWidth="2.5" />
                <circle cx="87" cy="36" r="6" fill={skinColor} stroke="#1e293b" strokeWidth="2.5" />

                {/* Rounded Head */}
                <rect x="34" y="16" width="52" height="42" rx="14" fill={skinColor} stroke="#1e293b" strokeWidth="2.5" />

                {/* Sculpted Hair + Hats */}
                <path
                  d="M34 29 C34 14, 86 14, 86 29 L82 22 C73 26, 62 21, 55 24 C47 20, 39 25, 34 29 Z"
                  fill={hairColor}
                  stroke="#1e293b"
                  strokeWidth="2.2"
                />
                {avatar.hatId === 'none' && (
                  <path
                    d="M52 15 C55 6, 67 6, 69 16 Z"
                    fill={hairColor}
                    stroke="#1e293b"
                    strokeWidth="2"
                  />
                )}
                {avatar.hatId === 'cap' && (
                  <g>
                    <path d="M33 23 C33 9, 87 9, 87 23 Z" fill="#0284c7" stroke="#1e293b" strokeWidth="2.5" />
                    <rect x="52" y="19" width="38" height="6" rx="3" fill="#0369a1" stroke="#1e293b" strokeWidth="2" />
                  </g>
                )}
                {avatar.hatId === 'crown' && (
                  <polygon
                    points="38,18 42,6 51,14 60,4 69,14 78,6 82,18"
                    fill="#facc15"
                    stroke="#854d0e"
                    strokeWidth="2.2"
                  />
                )}
                {avatar.hatId === 'wizard' && (
                  <g>
                    <ellipse cx="60" cy="19" rx="32" ry="5" fill="#7c3aed" stroke="#4c1d95" strokeWidth="2.2" />
                    <polygon points="42,19 60,1 78,19" fill="#8b5cf6" stroke="#4c1d95" strokeWidth="2.2" />
                  </g>
                )}

                {/* Rosy Cheeks */}
                <ellipse cx="42" cy="43" rx="4.5" ry="2.6" fill="#fda4af" opacity="0.85" />
                <ellipse cx="78" cy="43" rx="4.5" ry="2.6" fill="#fda4af" opacity="0.85" />

                {/* 3-Layer Expressive Eyes */}
                <circle cx="48" cy="36" r="5" fill="#ffffff" />
                <circle cx="49" cy="36" r="3.2" fill="#0f172a" />
                <circle cx="50.3" cy="34.5" r="1.2" fill="#ffffff" />

                <circle cx="72" cy="36" r="5" fill="#ffffff" />
                <circle cx="71" cy="36" r="3.2" fill="#0f172a" />
                <circle cx="72.3" cy="34.5" r="1.2" fill="#ffffff" />

                {/* Friendly Smile */}
                <path d="M52 46 Q60 52 68 46" fill="none" stroke="#1e293b" strokeWidth="2.6" strokeLinecap="round" />
              </svg>
            </div>

            {/* Color Swatches */}
            <div className="flex flex-col gap-2.5">
              <div>
                <span className="block text-xs font-bold text-slate-700 mb-1">Tom de pele</span>
                <div className="flex flex-wrap gap-2">
                  {SKIN_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      aria-label={opt.label}
                      aria-pressed={skinColor === opt.value}
                      onClick={() => onChangeAvatar({ skinColor: opt.value })}
                      style={{ backgroundColor: opt.value }}
                      className={`w-8 h-8 rounded-full border-3 cursor-pointer transition ${
                        skinColor === opt.value ? 'border-sky-600 scale-110 ring-2 ring-sky-300' : 'border-slate-300'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-bold text-slate-700 mb-1">Cor do cabelo</span>
                <div className="flex flex-wrap gap-2">
                  {HAIR_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      aria-label={opt.label}
                      aria-pressed={hairColor === opt.value}
                      onClick={() => onChangeAvatar({ hairColor: opt.value })}
                      style={{ backgroundColor: opt.value }}
                      className={`w-8 h-8 rounded-full border-3 cursor-pointer transition ${
                        hairColor === opt.value ? 'border-sky-600 scale-110 ring-2 ring-sky-300' : 'border-slate-300'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-bold text-slate-700 mb-1">Cor da camisa</span>
                <div className="flex flex-wrap gap-2">
                  {SHIRT_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      aria-label={opt.label}
                      aria-pressed={shirtColor === opt.value}
                      onClick={() => onChangeAvatar({ shirtColor: opt.value })}
                      style={{ backgroundColor: opt.value }}
                      className={`w-8 h-8 rounded-full border-3 cursor-pointer transition ${
                        shirtColor === opt.value ? 'border-slate-900 scale-110 ring-2 ring-sky-300' : 'border-slate-300'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-bold text-slate-700 mb-1">Cor da mochila</span>
                <div className="flex flex-wrap gap-2">
                  {BACKPACK_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      aria-label={opt.label}
                      aria-pressed={backpackColor === opt.value}
                      onClick={() => onChangeAvatar({ backpackColor: opt.value })}
                      style={{ backgroundColor: opt.value }}
                      className={`w-8 h-8 rounded-full border-3 cursor-pointer transition ${
                        backpackColor === opt.value ? 'border-slate-900 scale-110 ring-2 ring-sky-300' : 'border-slate-300'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}
      </div>

      {/* Bottom single-line control hint */}
      <div className="flex justify-center">
        <p className="rounded-xl bg-slate-900 px-4 py-1.5 text-xs sm:text-sm font-bold text-white border-2 border-slate-700">
          ⌨️ Setas ou WASD para andar · 🖱️ Clique no chão · 🌀 Entre no portal para jogar · ⬆️ Espaço pula
        </p>
      </div>
    </div>
  );
};
