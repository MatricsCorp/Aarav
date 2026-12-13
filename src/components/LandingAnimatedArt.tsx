interface PropStyle {
  className?: string;
}

/**
 * 3D-shaded white/gold folded paper airplane with GPU-composited glide animation.
 */
export function FloatingPaperPlane({
  className = 'w-16 h-12',
  gold = false,
  staticPose = false,
}: PropStyle & { gold?: boolean; staticPose?: boolean }) {
  return (
    <svg
      viewBox="0 0 80 56"
      fill="none"
      className={staticPose ? className : `animate-float-prop ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gold ? 'planeTopGold' : 'planeTopWhite'} x1="6" y1="8" x2="74" y2="36" gradientUnits="userSpaceOnUse">
          <stop stopColor={gold ? '#FFE07A' : '#F4F9FF'} />
          <stop offset="1" stopColor={gold ? '#F5B025' : '#C6DCF0'} />
        </linearGradient>
        <linearGradient id={gold ? 'planeFoldGold' : 'planeFoldWhite'} x1="20" y1="24" x2="74" y2="48" gradientUnits="userSpaceOnUse">
          <stop stopColor={gold ? '#D98A14' : '#8BAAC8'} />
          <stop offset="1" stopColor={gold ? '#B86E08' : '#6A8CAE'} />
        </linearGradient>
      </defs>
      <path
        d="M4 22L74 6L34 38L4 22Z"
        fill={`url(#${gold ? 'planeTopGold' : 'planeTopWhite'})`}
        stroke={gold ? '#D98A14' : '#96B4D0'}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M34 38L74 6L46 48L34 38Z"
        fill={gold ? '#F7C948' : '#E3EFFA'}
        stroke={gold ? '#D98A14' : '#96B4D0'}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path d="M34 38L46 48L38 33L74 6L28 31L34 38Z" fill={`url(#${gold ? 'planeFoldGold' : 'planeFoldWhite'})`} />
    </svg>
  );
}

/**
 * Paper airplane actively flying & banking along a curved dashed sky path.
 */
export function FlyingPaperPlaneTrail({
  variant = 'loop',
  gold = false,
  className = '',
}: {
  variant?: 'loop' | 'swoopRight' | 'swoopLeft';
  gold?: boolean;
  className?: string;
}) {
  const configs = {
    loop: {
      w: 176,
      h: 205,
      path: 'M 14 176 C 84 162, 148 118, 142 62 C 136 22, 82 22, 66 56 C 52 88, 102 108, 152 44',
      stroke: gold ? '#E8B84E' : '#8FB0CE',
      planeClass: 'w-14 h-10',
      animClass: 'animate-plane-fly-slow',
    },
    swoopRight: {
      w: 170,
      h: 110,
      path: 'M 10 92 C 46 82, 88 44, 154 20',
      stroke: gold ? '#E8B84E' : '#8FB0CE',
      planeClass: 'w-14 h-10',
      animClass: 'animate-plane-fly',
    },
    swoopLeft: {
      w: 170,
      h: 110,
      path: 'M 160 88 C 118 76, 74 38, 14 18',
      stroke: gold ? '#E5B44B' : '#8FB0CE',
      planeClass: 'w-14 h-10',
      animClass: 'animate-plane-fly',
    },
  } as const;

  const cfg = configs[variant];

  return (
    <div
      className={`relative pointer-events-none select-none ${className}`}
      style={{ width: cfg.w, height: cfg.h }}
      aria-hidden="true"
    >
      <svg viewBox={`0 0 ${cfg.w} ${cfg.h}`} fill="none" className="w-full h-full overflow-visible">
        <path
          d={cfg.path}
          stroke={cfg.stroke}
          strokeWidth="2.2"
          strokeDasharray="6 6"
          strokeLinecap="round"
          className="animate-dash-flow opacity-80"
        />
      </svg>
      <div
        className={`absolute top-0 left-0 ${cfg.animClass}`}
        style={{ offsetPath: `path('${cfg.path}')` }}
      >
        <FloatingPaperPlane className={cfg.planeClass} gold={gold} staticPose />
      </div>
    </div>
  );
}

/**
 * 3D-shaded vintage slate camera floating on the left margin of Curriculum/Campus Life.
 */
export function FloatingVintageCamera({ className = 'w-20 h-16' }: PropStyle) {
  return (
    <svg
      viewBox="0 0 96 76"
      fill="none"
      className={`animate-float-prop ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="camBody" x1="12" y1="20" x2="84" y2="66" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8596A8" />
          <stop offset="1" stopColor="#526273" />
        </linearGradient>
        <linearGradient id="camTop" x1="12" y1="14" x2="84" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#EFF4F8" />
          <stop offset="1" stopColor="#CBD7E3" />
        </linearGradient>
        <radialGradient id="camLens" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(48 44) rotate(45) scale(16)">
          <stop stopColor="#465A6E" />
          <stop offset="0.6" stopColor="#1D2B3A" />
          <stop offset="1" stopColor="#0E1721" />
        </radialGradient>
      </defs>
      <ellipse cx="48" cy="70" rx="30" ry="4" fill="#1A2E4C" fillOpacity="0.1" />
      <rect x="20" y="10" width="14" height="8" rx="3" fill="#CBD7E3" />
      <rect x="64" y="12" width="10" height="6" rx="2" fill="#F59E0B" />
      <rect x="10" y="18" width="76" height="48" rx="12" fill="url(#camBody)" />
      <path d="M10 28C10 22.477 14.477 18 20 18H76C81.523 18 86 22.477 86 28V31H10V28Z" fill="url(#camTop)" />
      <circle cx="48" cy="44" r="17" fill="#DCE5EE" stroke="#697B8E" strokeWidth="2.5" />
      <circle cx="48" cy="44" r="12.5" fill="url(#camLens)" />
      <circle cx="43.5" cy="39.5" r="3.5" fill="#9BD2F5" fillOpacity="0.65" />
      <circle cx="52" cy="48" r="1.6" fill="#FFFFFF" fillOpacity="0.45" />
      <circle cx="74" cy="24.5" r="3" fill="#3B82F6" />
    </svg>
  );
}

/**
 * Pair of floating 3D red & yellow wooden pencils.
 */
export function FloatingPencilsPair({ className = 'w-16 h-16' }: PropStyle) {
  return (
    <svg
      viewBox="0 0 80 80"
      fill="none"
      className={`animate-float-alt ${className}`}
      aria-hidden="true"
    >
      <g transform="rotate(-28 32 42)">
        <rect x="20" y="18" width="11" height="42" rx="3" fill="#EF6461" />
        <rect x="20" y="18" width="4" height="42" rx="1.5" fill="#FF8B88" fillOpacity="0.55" />
        <rect x="20" y="54" width="11" height="6" rx="1" fill="#D4DFE8" />
        <rect x="20" y="59" width="11" height="7" rx="3" fill="#F8A5B8" />
        <path d="M20 18L25.5 6L31 18H20Z" fill="#F7D7B5" />
        <path d="M23.5 10.5L25.5 6L27.5 10.5H23.5Z" fill="#2A3B4C" />
      </g>
      <g transform="rotate(-10 52 40)">
        <rect x="44" y="16" width="11" height="44" rx="3" fill="#F8BD36" />
        <rect x="44" y="16" width="4" height="44" rx="1.5" fill="#FFE082" fillOpacity="0.6" />
        <rect x="44" y="54" width="11" height="6" rx="1" fill="#D4DFE8" />
        <rect x="44" y="59" width="11" height="7" rx="3" fill="#F8A5B8" />
        <path d="M44 16L49.5 4L55 16H44Z" fill="#F7D7B5" />
        <path d="M47.5 8.5L49.5 4L51.5 8.5H47.5Z" fill="#2A3B4C" />
      </g>
    </svg>
  );
}

/**
 * Perfectly spherical 3D soccer ball (strictly circular clipPath) with natural
 * gravity bounce, elastic squash-and-stretch on impact, gentle spin, and synced ground shadow.
 */
export function FloatingSoccerBall({ className = 'w-18 h-24' }: PropStyle) {
  return (
    <svg
      viewBox="0 0 72 80"
      fill="none"
      className={`overflow-visible ${className}`}
      aria-hidden="true"
    >
      <defs>
        <clipPath id="soccerSphereClip">
          <circle cx="36" cy="34" r="23.5" />
        </clipPath>
        <radialGradient id="ballBaseShade" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(28 24) rotate(52) scale(36)">
          <stop stopColor="#FFFFFF" />
          <stop offset="0.62" stopColor="#ECF2F7" />
          <stop offset="0.88" stopColor="#CFDCE8" />
          <stop offset="1" stopColor="#AEBFD0" />
        </radialGradient>
        <radialGradient id="ballRimOverlay" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(27 23) rotate(50) scale(36)">
          <stop offset="0.55" stopColor="#0F172A" stopOpacity="0" />
          <stop offset="1" stopColor="#0F172A" stopOpacity="0.22" />
        </radialGradient>
      </defs>

      {/* Synced ground contact shadow that shrinks as the ball rises */}
      <ellipse
        cx="36"
        cy="68"
        rx="20"
        ry="4.8"
        fill="#1E3A5F"
        className="animate-ball-shadow"
      />

      {/* Bouncing + squashing ball group */}
      <g className="animate-ball-bounce">
        {/* Base spherical body */}
        <circle cx="36" cy="34" r="23.5" fill="url(#ballBaseShade)" />

        {/* Clipped geodesic football panels rotating cleanly inside the round sphere */}
        <g clipPath="url(#soccerSphereClip)">
          <g className="animate-ball-spin">
            {/* Subtle stitched hex seam lines radiating from center pentagon */}
            <g stroke="#94A6B8" strokeWidth="1.2" strokeLinecap="round">
              <line x1="36" y1="25" x2="36" y2="11" />
              <line x1="44.5" y1="31" x2="57" y2="27" />
              <line x1="41" y1="41" x2="49" y2="52" />
              <line x1="31" y1="41" x2="23" y2="52" />
              <line x1="27.5" y1="31" x2="15" y2="27" />
            </g>

            {/* Center dark pentagon */}
            <polygon points="36,25 44.5,31 41.2,41 30.8,41 27.5,31" fill="#233242" />

            {/* 5 peripheral horizon pentagons (cleanly clipped by sphere!) */}
            <polygon points="36,11 43,7 41,0 31,0 29,7" fill="#233242" />
            <polygon points="57,27 63,22 68,31 61,38 55,34" fill="#233242" />
            <polygon points="49,52 57,51 59,60 49,63 45,57" fill="#233242" />
            <polygon points="23,52 27,57 23,63 13,60 15,51" fill="#233242" />
            <polygon points="15,27 17,34 11,38 4,31 9,22" fill="#233242" />
          </g>

          {/* 3D spherical lighting overlay & crisp glossy highlight */}
          <circle cx="36" cy="34" r="23.5" fill="url(#ballRimOverlay)" />
          <ellipse
            cx="28"
            cy="22"
            rx="7"
            ry="4"
            transform="rotate(-28 28 22)"
            fill="#FFFFFF"
            fillOpacity="0.65"
          />
        </g>

        {/* Clean circular outer outline for crisp finish */}
        <circle cx="36" cy="34" r="23.5" stroke="#B6C6D6" strokeWidth="1.2" />
      </g>
    </svg>
  );
}

/**
 * 3D green chemistry Erlenmeyer flask with rising bubbles.
 */
export function FloatingChemistryFlask({ className = 'w-16 h-20' }: PropStyle) {
  return (
    <svg
      viewBox="0 0 72 88"
      fill="none"
      className={`animate-float-alt ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="flaskLiquid" x1="16" y1="50" x2="56" y2="78" gradientUnits="userSpaceOnUse">
          <stop stopColor="#5BE2BA" />
          <stop offset="1" stopColor="#1E9E89" />
        </linearGradient>
        <linearGradient id="flaskGlass" x1="20" y1="22" x2="56" y2="80" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" stopOpacity="0.92" />
          <stop offset="1" stopColor="#D7ECF5" stopOpacity="0.72" />
        </linearGradient>
      </defs>
      <circle cx="33" cy="18" r="3.2" fill="#7CE6CA" className="animate-bubble-rise" />
      <circle cx="41" cy="13" r="2.2" fill="#A5F1DC" className="animate-bubble-rise-delay" />
      <path
        d="M27 24H45M29 24V40L15 68C13.2 71.5 15.8 76 19.8 76H52.2C56.2 76 58.8 71.5 57 68L43 40V24"
        fill="url(#flaskGlass)"
        stroke="#8BB6CA"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M22.5 54C28 52 34 56 40 54.5C44 53.5 47 52.8 49.5 54L55.2 66.8C56.4 69.6 54.3 73 51.2 73H20.8C17.7 73 15.6 69.6 16.8 66.8L22.5 54Z"
        fill="url(#flaskLiquid)"
      />
      <circle cx="31" cy="64" r="3" fill="#B2F7E2" fillOpacity="0.75" />
      <circle cx="42" cy="61" r="2" fill="#D5FBF0" fillOpacity="0.8" />
      <path d="M23 48L19 60" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.85" />
    </svg>
  );
}

/**
 * Cute 3D coral twin-bell alarm clock with periodic playful ring wiggle.
 */
export function FloatingAlarmClock({ className = 'w-16 h-16' }: PropStyle) {
  return (
    <svg
      viewBox="0 0 76 76"
      fill="none"
      className={`animate-ring-bell ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="clkBody" x1="16" y1="16" x2="60" y2="62" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FF8970" />
          <stop offset="1" stopColor="#E45344" />
        </linearGradient>
      </defs>
      <path d="M24 60L18 68M52 60L58 68" stroke="#D94B3D" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M16 25C13 18 18 11 25 14L29 20L19 28L16 25Z" fill="#FBBF24" />
      <path d="M60 25C63 18 58 11 51 14L47 20L57 28L60 25Z" fill="#FBBF24" />
      <path d="M31 12C34 9 42 9 45 12" stroke="#94A3B8" strokeWidth="2.8" strokeLinecap="round" />
      <circle cx="38" cy="40" r="23" fill="url(#clkBody)" />
      <circle cx="38" cy="40" r="17.5" fill="#FFFDF9" />
      <line x1="38" y1="25" x2="38" y2="28" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
      <line x1="38" y1="52" x2="38" y2="55" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
      <line x1="23" y1="40" x2="26" y2="40" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
      <line x1="50" y1="40" x2="53" y2="40" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
      <line x1="38" y1="40" x2="38" y2="30" stroke="#1A2E4C" strokeWidth="2.8" strokeLinecap="round" />
      <line x1="38" y1="40" x2="46" y2="43" stroke="#E45344" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="38" cy="40" r="2.5" fill="#1A2E4C" />
    </svg>
  );
}

/**
 * Floating 3D Graduation Cap with gentle sway.
 */
export function FloatingGradCap({ className = 'w-16 h-14' }: PropStyle) {
  return (
    <svg
      viewBox="0 0 80 64"
      fill="none"
      className={`animate-float-prop ${className}`}
      aria-hidden="true"
    >
      <path d="M40 10L74 23L40 36L6 23L40 10Z" fill="#3B4958" />
      <path d="M40 10L74 23L40 31L6 23L40 10Z" fill="#4E5F71" />
      <path d="M21 29V42C21 46.5 29.5 50 40 50C50.5 50 59 46.5 59 42V29L40 36L21 29Z" fill="#2B3744" />
      <path d="M40 22L22 30V45" stroke="#F5B025" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="22" cy="48" r="3.5" fill="#F8C846" />
    </svg>
  );
}

/**
 * Floating 3D colorful musical notes.
 */
export function FloatingMusicNotes({ className = 'w-14 h-16' }: PropStyle) {
  return (
    <svg
      viewBox="0 0 64 72"
      fill="none"
      className={`animate-bob-gentle ${className}`}
      aria-hidden="true"
    >
      <path d="M24 38V14L44 10V32" stroke="#F26363" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <ellipse cx="18" cy="39" rx="7" ry="5.5" transform="rotate(-15 18 39)" fill="#F26363" />
      <ellipse cx="38" cy="33" rx="7" ry="5.5" transform="rotate(-15 38 33)" fill="#F26363" />
      <path d="M48 60V42L58 40" stroke="#4D8CE8" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" />
      <ellipse cx="43.5" cy="61" rx="5.5" ry="4.2" transform="rotate(-15 43.5 61)" fill="#4D8CE8" />
    </svg>
  );
}

/**
 * Floating autumn leaf drifting gently in wind.
 */
export function FloatingAutumnLeaf({
  className = 'w-10 h-10',
  tone = 'amber',
}: PropStyle & { tone?: 'amber' | 'terracotta' }) {
  const fill = tone === 'amber' ? '#F3B23E' : '#D9653B';
  const vein = tone === 'amber' ? '#C78212' : '#A13D1A';
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={`animate-leaf-drift ${className}`}
      aria-hidden="true"
    >
      <path
        d="M24 4C27 12 36 14 40 12C37 19 40 27 44 29C35 31 32 36 33 41C27 38 25 38 24 40C23 38 21 38 15 41C16 36 13 31 4 29C8 27 11 19 8 12C12 14 21 12 24 4Z"
        fill={fill}
      />
      <path d="M24 12V44M24 22L33 17M24 26L15 21M24 31L33 28" stroke={vein} strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Animated 3D Science Atom icon for Annual Science Fair card.
 */
export function AnimatedScienceAtom({ className = 'w-24 h-24' }: PropStyle) {
  return (
    <svg viewBox="0 0 110 110" fill="none" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="atomCore" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(51 50) scale(14)">
          <stop stopColor="#FFE17D" />
          <stop offset="0.65" stopColor="#F59E0B" />
          <stop offset="1" stopColor="#C86D05" />
        </radialGradient>
      </defs>
      <g stroke="#96A9BC" strokeWidth="3.2" strokeLinecap="round">
        <ellipse cx="55" cy="55" rx="42" ry="16" transform="rotate(-32 55 55)" />
        <ellipse cx="55" cy="55" rx="42" ry="16" transform="rotate(32 55 55)" />
        <ellipse cx="55" cy="55" rx="42" ry="16" transform="rotate(90 55 55)" />
      </g>
      <g className="animate-orbit-slow">
        <circle cx="24" cy="34" r="6" fill="#38B2AC" />
        <circle cx="88" cy="74" r="6" fill="#EF5350" />
        <circle cx="55" cy="14" r="5.5" fill="#FBBF24" />
      </g>
      <circle cx="55" cy="55" r="12" fill="url(#atomCore)" />
      <circle cx="51" cy="50" r="3.5" fill="#FFF7D6" fillOpacity="0.85" />
    </svg>
  );
}

/**
 * Animated 3D Piano & Violin icon for Winter Music & Cultural Concert card.
 */
export function AnimatedPianoViolin({ className = 'w-32 h-24' }: PropStyle) {
  return (
    <svg viewBox="0 0 148 106" fill="none" className={className} aria-hidden="true">
      <g className="animate-bob-gentle">
        <path d="M22 40V22L32 20" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
        <circle cx="19" cy="41" r="4" fill="#F59E0B" />
        <path d="M46 30V14L62 11V26" stroke="#EF5350" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="43" cy="31" r="4" fill="#EF5350" />
        <circle cx="59" cy="27" r="4" fill="#EF5350" />
        <path d="M124 38V22L133 24" stroke="#7C6AE6" strokeWidth="3" strokeLinecap="round" />
        <circle cx="121" cy="39" r="4" fill="#7C6AE6" />
      </g>

      <g transform="rotate(14 88 38)">
        <rect x="86" y="10" width="6" height="32" rx="2" fill="#3B2720" />
        <ellipse cx="89" cy="45" rx="13" ry="15" fill="#B66235" />
        <ellipse cx="89" cy="60" rx="16" ry="14" fill="#A0522D" />
        <ellipse cx="89" cy="45" rx="10" ry="12" fill="#C97445" />
        <rect x="86.5" y="42" width="5" height="22" rx="1.5" fill="#3B2720" />
        <circle cx="89" cy="9" r="3.5" fill="#9A4E27" />
      </g>

      <path d="M12 66C46 58 102 58 136 66L140 94C102 102 46 102 8 94L12 66Z" fill="#E2EAF2" />
      <path d="M14 63C47 56 101 56 134 63L138 89C101 97 47 97 10 89L14 63Z" fill="#FFFFFF" stroke="#CFDCE8" strokeWidth="1.5" />
      {[28, 44, 60, 74, 90, 106, 122].map((x) => (
        <line key={x} x1={x} y1="60" x2={x} y2="93" stroke="#D1DEE9" strokeWidth="1.5" />
      ))}
      {[23, 39, 69, 85, 101, 117].map((x) => (
        <rect key={x} x={x} y="58" width="9" height="19" rx="2" fill="#243447" />
      ))}
    </svg>
  );
}

/**
 * Animated 3D Running Sneaker icon for Annual Sports Day card.
 */
export function AnimatedSportsSneaker({ className = 'w-28 h-24' }: PropStyle) {
  return (
    <svg
      viewBox="0 0 132 96"
      fill="none"
      className={`animate-bob-gentle ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="shoeOrange" x1="20" y1="22" x2="112" y2="74" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FF974D" />
          <stop offset="1" stopColor="#E65F25" />
        </linearGradient>
      </defs>
      <line x1="8" y1="62" x2="22" y2="62" stroke="#CBD8E6" strokeWidth="3" strokeLinecap="round" />
      <line x1="12" y1="71" x2="26" y2="71" stroke="#CBD8E6" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="72" cy="82" rx="44" ry="6" fill="#CBD8E6" fillOpacity="0.45" />
      <path
        d="M32 24C34 34 42 40 50 38L66 28C74 44 86 52 108 55C116 56 120 62 119 69H27C23 58 24 38 32 24Z"
        fill="url(#shoeOrange)"
      />
      <path d="M56 46L66 66M66 43L76 66M76 46L84 66" stroke="#FFFFFF" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M68 33L74 37M73 39L79 43M79 44L85 48" stroke="#FFF4E6" strokeWidth="2.8" strokeLinecap="round" />
      <rect x="24" y="65" width="96" height="10" rx="5" fill="#FFFFFF" stroke="#E1EAF2" strokeWidth="1.5" />
      <path d="M26 74H118C117 78 113 79 108 79H34C29 79 26 77 26 74Z" fill="#3B4958" />
    </svg>
  );
}

/**
 * Crisp 3D-shaded circular Parent Avatar (zero blur!) for What Parents Say cards.
 */
export function ParentAvatar3D({ variant }: { variant: 0 | 1 | 2 }) {
  const palettes = [
    { bg: '#D6EEF8', skin: '#E9B58F', hair: '#2D2624', shirt: '#3B82F6', glasses: true },
    { bg: '#D7F2E3', skin: '#E0A882', hair: '#2B211E', shirt: '#EF6C4D', glasses: false },
    { bg: '#FCE6D4', skin: '#E8B38E', hair: '#3B251E', shirt: '#7C5CE6', glasses: false },
  ] as const;
  const p = palettes[variant];

  return (
    <svg viewBox="0 0 64 64" fill="none" className="w-12 h-12 rounded-full shrink-0 shadow-sm" aria-hidden="true">
      <circle cx="32" cy="32" r="32" fill={p.bg} />
      <path d="M12 62C14 49 22 44 32 44C42 44 50 49 52 62" fill={p.shirt} />
      <rect x="27" y="38" width="10" height="10" rx="4" fill={p.skin} />
      {variant === 2 && <path d="M17 28C17 16 47 16 47 28V44C47 46 44 48 41 47H23C20 48 17 46 17 44V28Z" fill={p.hair} />}
      <ellipse cx="32" cy="29" rx="12.5" ry="14" fill={p.skin} />
      <path
        d={
          variant === 2
            ? 'M19 26C19 16 45 16 45 26C41 21 36 20 32 20C28 20 23 21 19 26Z'
            : 'M19.5 26C19.5 15 44.5 15 44.5 26C42 20.5 36 18.5 32 18.5C27 18.5 22 21 19.5 26Z'
        }
        fill={p.hair}
      />
      <circle cx="27.5" cy="29" r="1.7" fill="#1E293B" />
      <circle cx="36.5" cy="29" r="1.7" fill="#1E293B" />
      {p.glasses && (
        <g stroke="#2C3E50" strokeWidth="1.5">
          <circle cx="27.5" cy="29" r="4" fill="none" />
          <circle cx="36.5" cy="29" r="4" fill="none" />
          <line x1="31.5" y1="29" x2="32.5" y2="29" />
        </g>
      )}
      <path d="M28.5 35C30 37 34 37 35.5 35" stroke="#8A4D33" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
