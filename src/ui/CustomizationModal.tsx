import React from 'react';
import type { CurriculumData, SaveProfile } from '../learning/types';

interface CustomizationModalProps {
  profile: SaveProfile;
  curriculum: CurriculumData;
  onSelectCosmetic: (item: CurriculumData['cosmetics'][number]) => void;
  onClose: () => void;
}

export const CustomizationModal: React.FC<CustomizationModalProps> = ({
  profile,
  curriculum,
  onSelectCosmetic,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 p-4"
      role="dialog"
      aria-label="Avatar e Adesivos"
    >
      <div className="hud-surface toy-card w-full max-w-3xl rounded-3xl border-4 border-amber-400 p-6 flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-black text-slate-900">
              🎨 Meu Avatar e Adesivos
            </h2>
            <p className="text-sm font-semibold text-slate-600">
              Use suas moedas ganhas nas missões para personalizar!
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono tabular-nums font-black text-amber-800 bg-amber-100 px-3 py-1.5 rounded-xl">
              🪙 {profile.coins} moedas
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-900 px-4 py-2 font-bold text-sm"
            >
              Fechar
            </button>
          </div>
        </div>

        {/* Cosmetics */}
        <div>
          <h3 className="font-display text-lg font-extrabold text-slate-800 mb-2">
            Chapéus e Roupas
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {curriculum.cosmetics
              .filter((item) => item.type !== 'house')
              .map((item) => {
                const owned = profile.unlockedCosmetics.includes(item.id);
                const equipped =
                  (item.type === 'hat' && profile.avatar.hatId === item.value) ||
                  (item.type === 'shirt' && profile.avatar.shirtColor === item.value);
              const canAfford = profile.coins >= item.cost;

              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!owned && !canAfford}
                  onClick={() => onSelectCosmetic(item)}
                  className={`rounded-2xl border-2 p-3 text-left transition flex flex-col justify-between gap-2 ${
                    equipped
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
                      : owned
                      ? 'bg-sky-50 border-sky-300 text-slate-900 hover:bg-sky-100'
                      : canAfford
                      ? 'bg-white border-amber-300 hover:bg-amber-50'
                      : 'bg-slate-100 border-slate-200 opacity-60 cursor-not-allowed'
                  }`}
                >
                  <div className="font-bold text-sm">{item.name}</div>
                  <div className="text-xs font-extrabold">
                    {equipped
                      ? '✅ Usando agora'
                      : owned
                      ? 'Clique para usar'
                      : `🪙 ${item.cost} moedas`}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Sticker Album */}
        <div>
          <h3 className="font-display text-lg font-extrabold text-slate-800 mb-2">
            Álbum de Adesivos ({profile.unlockedStickers.length}/{curriculum.stickers.length})
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {curriculum.stickers.map((st) => {
              const unlocked = profile.unlockedStickers.includes(st.id);
              return (
                <div
                  key={st.id}
                  className={`rounded-2xl border-2 p-3 flex flex-col items-center text-center gap-1 ${
                    unlocked
                      ? 'bg-amber-50 border-amber-300 text-slate-900'
                      : 'bg-slate-100 border-slate-200 text-slate-400'
                  }`}
                >
                  <span className="text-3xl">{unlocked ? st.emoji : '❓'}</span>
                  <span className="text-xs font-bold">{unlocked ? st.name : 'Bloqueado'}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
