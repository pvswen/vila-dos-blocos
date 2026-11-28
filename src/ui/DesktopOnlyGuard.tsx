import React from 'react';
import { TicoMascotSprite } from './TicoMascotSprite';

export function detectMobileOrSmallDesktop(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isMobileUa =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua);
  const isNarrowScreen = window.innerWidth < 768;
  const isTouchOnly =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse) and (hover: none)').matches &&
    window.innerWidth < 1024;
  return isMobileUa || isNarrowScreen || isTouchOnly;
}

export const DesktopOnlyGuard: React.FC = () => {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-sky-200 p-5"
      role="alertdialog"
      aria-modal="true"
      aria-label="Jogo exclusivo para computador"
    >
      <div className="toy-card w-full max-w-md rounded-3xl border-4 border-sky-500 bg-white p-6 text-center flex flex-col items-center gap-4">
        <TicoMascotSprite mood="encourage" size="lg" />

        <h1 className="font-display text-2xl font-black text-sky-950 leading-tight">
          A Vila dos Blocos é feita para computador!
        </h1>

        <p className="text-base font-semibold text-slate-700 leading-relaxed">
          Este jogo ensina as crianças a usar o <strong>mouse</strong> e o{' '}
          <strong>teclado físico</strong>. Por isso, ele funciona apenas em computadores ou
          notebooks — não no celular.
        </p>

        <div className="w-full grid grid-cols-3 gap-2 pt-1">
          <div className="rounded-2xl bg-sky-50 border-2 border-sky-200 p-3 flex flex-col items-center gap-1">
            <span className="text-2xl" aria-hidden="true">🖥️</span>
            <span className="font-display text-xs font-black text-sky-950">Computador</span>
          </div>
          <div className="rounded-2xl bg-amber-50 border-2 border-amber-200 p-3 flex flex-col items-center gap-1">
            <span className="text-2xl" aria-hidden="true">🖱️</span>
            <span className="font-display text-xs font-black text-amber-950">Mouse</span>
          </div>
          <div className="rounded-2xl bg-emerald-50 border-2 border-emerald-200 p-3 flex flex-col items-center gap-1">
            <span className="text-2xl" aria-hidden="true">⌨️</span>
            <span className="font-display text-xs font-black text-emerald-950">Teclado físico</span>
          </div>
        </div>

        <p className="text-xs font-bold text-slate-500">
          Se você estiver em um PC com janela pequena, maximize a janela do navegador.
        </p>
      </div>
    </div>
  );
};
