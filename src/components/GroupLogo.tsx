import React from 'react';
import type { LogoShape } from '../types.ts';

interface GroupLogoProps {
  logoDataUrl: string;
  shape?: LogoShape;
  size?: number;
  alt?: string;
  className?: string;
}

/**
 * Renders the uploaded custom group logo when present, or falls back to a crisp
 * royal peacock-teal & antique gold circular medallion inspired by the
 * Ajinkya Musical Group, Byculla emblem.
 */
export const GroupLogo: React.FC<GroupLogoProps> = ({
  logoDataUrl,
  shape = 'circle',
  size = 76,
  alt = 'Ajinkya Musical Group Logo',
  className = '',
}) => {
  const shapeClass =
    shape === 'circle'
      ? 'rounded-full'
      : shape === 'rounded'
      ? 'rounded-xl'
      : 'rounded-sm';

  if (logoDataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`shrink-0 overflow-hidden bg-white border-2 border-[#D4A017] flex items-center justify-center ${shapeClass} ${className}`}
      >
        <img
          src={logoDataUrl}
          alt={alt}
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  // Unique gradient ID suffix so multiple SVG instances on one page never collide
  const uid = React.useId().replace(/:/g, '');

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 240 240"
      role="img"
      aria-label={alt}
      className={`shrink-0 select-none ${shapeClass} ${className}`}
    >
      <defs>
        <radialGradient id={`teal-${uid}`} cx="50%" cy="46%" r="54%">
          <stop offset="0%" stopColor="#05A4CC" />
          <stop offset="52%" stopColor="#006A84" />
          <stop offset="100%" stopColor="#002D38" />
        </radialGradient>
        <linearGradient id={`gold-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F9DF7B" />
          <stop offset="35%" stopColor="#D4A017" />
          <stop offset="70%" stopColor="#F0CA52" />
          <stop offset="100%" stopColor="#9C6E08" />
        </linearGradient>
      </defs>

      {/* Outer dark hairline + metallic gold bezel */}
      <circle cx="120" cy="120" r="118" fill={`url(#gold-${uid})`} stroke="#1C1917" strokeWidth="1.5" />
      <circle cx="120" cy="120" r="107" fill="#003847" />
      {/* Geometric Greek-key inspired gold ring */}
      <circle
        cx="120"
        cy="120"
        r="101.5"
        fill="none"
        stroke="#E5B82E"
        strokeWidth="6"
        strokeDasharray="6 4 10 4"
      />
      <circle cx="120" cy="120" r="95" fill={`url(#teal-${uid})`} stroke={`url(#gold-${uid})`} strokeWidth="2.5" />

      {/* Subtle corner flourish dots matching emblem symmetry */}
      <g fill="#7EC8D9" opacity="0.55">
        <path d="M120 34 L124 44 L120 48 L116 44 Z" />
        <path d="M120 206 L124 196 L120 192 L116 196 Z" />
        <circle cx="52" cy="70" r="2.2" />
        <circle cx="188" cy="70" r="2.2" />
        <circle cx="52" cy="170" r="2.2" />
        <circle cx="188" cy="170" r="2.2" />
      </g>

      {/* Small sparkle stars */}
      <g fill="#F6D568">
        <path d="M158 68 L159.5 72.5 L164 74 L159.5 75.5 L158 80 L156.5 75.5 L152 74 L156.5 72.5 Z" />
        <path d="M174 88 L175 91 L178 92 L175 93 L174 96 L173 93 L170 92 L173 91 Z" />
      </g>

      {/* Crimson crown accent matching user logo */}
      <path
        d="M66 94 C71 84, 78 83, 82 74 C86 83, 93 84, 98 94 C91 96, 73 96, 66 94 Z"
        fill="#D62828"
        stroke="#1C0C0C"
        strokeWidth="1.8"
      />

      {/* Marathi Devanagari Group Wordmark */}
      <text
        x="120"
        y="129"
        textAnchor="middle"
        fontFamily="'Noto Sans Devanagari', sans-serif"
        fontWeight="700"
        fontSize="44"
        fill={`url(#gold-${uid})`}
        stroke="#001F28"
        strokeWidth="3.5"
        paintOrder="stroke fill"
      >
        अजिंक्य
      </text>
      <text
        x="122"
        y="156"
        textAnchor="middle"
        fontFamily="'Noto Sans Devanagari', sans-serif"
        fontWeight="700"
        fontSize="19"
        fill="#F2CF5B"
        stroke="#001F28"
        strokeWidth="2.5"
        paintOrder="stroke fill"
      >
        म्युझिकल ग्रुप
      </text>
      <text
        x="122"
        y="178"
        textAnchor="middle"
        fontFamily="'Noto Sans Devanagari', sans-serif"
        fontWeight="700"
        fontSize="18"
        fill="#E5B82E"
        stroke="#001F28"
        strokeWidth="2.5"
        paintOrder="stroke fill"
      >
        भायखळा
      </text>
    </svg>
  );
};
