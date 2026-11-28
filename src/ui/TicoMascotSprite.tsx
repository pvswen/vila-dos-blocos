import React from 'react';
import type { TicoGesture } from '../world/props';

interface TicoMascotSpriteProps {
  mood?: TicoGesture;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-10 h-10',
  md: 'w-14 h-14',
  lg: 'w-28 h-28',
};

export const TicoMascotSprite: React.FC<TicoMascotSpriteProps> = ({
  mood = 'idle',
  size = 'sm',
  className = '',
}) => {
  const isCelebrating = mood === 'celebrate';
  const isCheering = mood === 'cheer';
  const isHint = mood === 'encourage';

  const bodyAnimClass = isCelebrating
    ? 'tico-sprite-celebrate'
    : isCheering
    ? 'tico-sprite-cheer'
    : 'tico-sprite-idle';

  const wingAnimClass = isCelebrating || isCheering ? 'tico-wing-fast' : 'tico-wing-gentle';

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 ${SIZE_CLASSES[size]} ${className}`}
      aria-hidden="true"
    >
      {(isCelebrating || isCheering) && (
        <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full tico-sparkles pointer-events-none">
          <path d="M16 18l3 6 6 3-6 3-3 6-3-6-6-3 6-3z" fill="#facc15" />
          <path d="M84 16l2.5 5 5 2.5-5 2.5-2.5 5-2.5-5-5-2.5 5-2.5z" fill="#fb923c" />
          <circle cx="20" cy="74" r="3.5" fill="#38bdf8" />
          <circle cx="82" cy="72" r="3.5" fill="#22c55e" />
        </svg>
      )}

      <svg
        viewBox="0 0 100 100"
        className={`w-full h-full ${bodyAnimClass}`}
        style={isHint ? { transform: 'rotate(-6deg)' } : undefined}
      >
        {/* Feet */}
        <rect x="34" y="84" width="11" height="6" rx="2.5" fill="#f97316" stroke="#7c2d12" strokeWidth="2" />
        <rect x="55" y="84" width="11" height="6" rx="2.5" fill="#f97316" stroke="#7c2d12" strokeWidth="2" />

        {/* Left & Right Wings */}
        <g className={`origin-[26px_54px] ${wingAnimClass}-l`}>
          <ellipse cx="20" cy="57" rx="10" ry="16" fill="#0ea5e9" stroke="#0369a1" strokeWidth="2.5" />
          <ellipse cx="18" cy="65" rx="6" ry="7" fill="#7dd3fc" />
        </g>
        <g className={`origin-[74px_54px] ${wingAnimClass}-r`}>
          <ellipse cx="80" cy="57" rx="10" ry="16" fill="#0ea5e9" stroke="#0369a1" strokeWidth="2.5" />
          <ellipse cx="82" cy="65" rx="6" ry="7" fill="#7dd3fc" />
        </g>

        {/* Plump Body + Golden Belly */}
        <rect x="24" y="42" width="52" height="44" rx="20" fill="#0ea5e9" stroke="#0369a1" strokeWidth="3" />
        <ellipse cx="50" cy="68" rx="17" ry="15" fill="#fef08a" />

        {/* Red Explorer Scarf */}
        <rect x="27" y="41" width="46" height="9" rx="4.5" fill="#ef4444" stroke="#991b1b" strokeWidth="2" />
        <path d="M62 47 L72 60 L62 63 L56 49 Z" fill="#ef4444" stroke="#991b1b" strokeWidth="2" />

        {/* Tuft Crest */}
        <path d="M44 16 L50 3 L56 16 Z" fill="#f97316" stroke="#9a3412" strokeWidth="2" />
        <path d="M53 17 L61 8 L58 19 Z" fill="#facc15" stroke="#854d0e" strokeWidth="1.5" />

        {/* Head */}
        <rect x="25" y="14" width="50" height="34" rx="14" fill="#0ea5e9" stroke="#0369a1" strokeWidth="3" />

        {/* Rosy Cheeks */}
        <ellipse cx="33" cy="34" rx="4.5" ry="2.8" fill="#fda4af" />
        <ellipse cx="67" cy="34" rx="4.5" ry="2.8" fill="#fda4af" />

        {/* Expressive Eyes */}
        {isCelebrating ? (
          <>
            <path d="M34 29 Q39 22 44 29" fill="none" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
            <path d="M56 29 Q61 22 66 29" fill="none" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx="38" cy="28" r="5.5" fill="#ffffff" />
            <circle cx="39" cy="28" r="3.4" fill="#0f172a" />
            <circle cx="40.5" cy="26.5" r="1.3" fill="#ffffff" />

            <circle cx="62" cy="28" r="5.5" fill="#ffffff" />
            <circle cx="61" cy="28" r="3.4" fill="#0f172a" />
            <circle cx="62.5" cy="26.5" r="1.3" fill="#ffffff" />
          </>
        )}

        {/* Smiling 2-part Beak */}
        <polygon points="44,33 56,33 50,41" fill="#f97316" stroke="#9a3412" strokeWidth="1.8" />
        {(isCelebrating || isCheering) && (
          <ellipse cx="50" cy="38" rx="3.2" ry="2" fill="#991b1b" />
        )}
      </svg>
    </div>
  );
};
