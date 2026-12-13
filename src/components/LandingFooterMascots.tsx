/**
 * Animated 3D-shaded Golden Open Envelope with rising white letter & cascading sparkle stars
 * positioned next to the Newsletter bar (matching the video footer).
 */
export function AnimatedGoldenEnvelope({ className = 'w-28 h-24' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 130 112"
      fill="none"
      className={`animate-float-prop ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="envGold" x1="20" y1="38" x2="112" y2="96" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFE17D" />
          <stop offset="0.55" stopColor="#F6B737" />
          <stop offset="1" stopColor="#DE9314" />
        </linearGradient>
        <linearGradient id="envFlap" x1="20" y1="36" x2="110" y2="70" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F8C846" />
          <stop offset="1" stopColor="#E19918" />
        </linearGradient>
      </defs>

      {/* Sparkling golden stars */}
      <g className="animate-twinkle">
        <path d="M114 24L116 29L121 31L116 33L114 38L112 33L107 31L112 29L114 24Z" fill="#FDE047" />
        <path d="M18 30L19.5 33.5L23 35L19.5 36.5L18 40L16.5 36.5L13 35L16.5 33.5L18 30Z" fill="#FEF08A" />
        <circle cx="104" cy="14" r="2.5" fill="#FDE68A" />
      </g>

      {/* Back of open envelope */}
      <path d="M22 44L66 16L110 44V88C110 92.4 106.4 96 102 96H30C25.6 96 22 92.4 22 88V44Z" fill="#D98B12" />

      {/* Crisp white letter peeking out */}
      <g className="animate-bob-gentle">
        <rect x="33" y="20" width="66" height="58" rx="7" fill="#FFFFFF" />
        <line x1="45" y1="34" x2="86" y2="34" stroke="#B6C8D8" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="45" y1="45" x2="78" y2="45" stroke="#B6C8D8" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="45" y1="56" x2="70" y2="56" stroke="#D5E1EC" strokeWidth="3.5" strokeLinecap="round" />
      </g>

      {/* Front folded golden pocket */}
      <path d="M22 46L66 72L110 46V88C110 92.4 106.4 96 102 96H30C25.6 96 22 92.4 22 88V46Z" fill="url(#envGold)" />
      <path d="M24 93L66 64L108 93" stroke="#E09412" strokeWidth="1.5" strokeOpacity="0.6" />
      <path d="M22 46L66 72L110 46" stroke="url(#envFlap)" strokeWidth="2.2" />
    </svg>
  );
}

/**
 * Animated 3D-shaded Waving School Robot Mascot (100% alpha transparent over teal footer!).
 */
export function AnimatedFooterRobot({ className = 'w-28 h-32' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 132 146"
      fill="none"
      className={`animate-bob-gentle ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="botMetal" x1="34" y1="16" x2="100" y2="118" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F1F6FA" />
          <stop offset="0.55" stopColor="#C3D1DD" />
          <stop offset="1" stopColor="#8EA0B2" />
        </linearGradient>
        <linearGradient id="botScreen" x1="42" y1="28" x2="90" y2="62" gradientUnits="userSpaceOnUse">
          <stop stopColor="#263B4D" />
          <stop offset="1" stopColor="#12202C" />
        </linearGradient>
      </defs>

      {/* Ground contact shadow */}
      <ellipse cx="66" cy="138" rx="30" ry="5" fill="#102C37" fillOpacity="0.45" />

      {/* Waving left arm */}
      <g className="animate-wave-arm">
        <path d="M40 82L22 68" stroke="#6E8091" strokeWidth="8" strokeLinecap="round" />
        <ellipse cx="26" cy="71" rx="9" ry="7" transform="rotate(34 26 71)" fill="url(#botMetal)" />
        <circle cx="17" cy="60" r="6" fill="#9FB1C2" />
        <path d="M13 55L10 49M17 54L16 47M21 55L23 49" stroke="#CBD8E4" strokeWidth="2.8" strokeLinecap="round" />
      </g>

      {/* Right arm */}
      <path d="M92 82L108 102" stroke="#6E8091" strokeWidth="8" strokeLinecap="round" />
      <ellipse cx="101" cy="94" rx="8" ry="11" transform="rotate(-35 101 94)" fill="url(#botMetal)" />
      <circle cx="110" cy="107" r="6" fill="#8EA0B2" />

      {/* Legs & feet */}
      <rect x="49" y="114" width="9" height="14" rx="4" fill="#6E8091" />
      <rect x="74" y="114" width="9" height="14" rx="4" fill="#6E8091" />
      <path d="M40 133C40 127 46 124 53.5 124C61 124 63 127 63 133H40Z" fill="url(#botMetal)" />
      <path d="M69 133C69 127 71 124 78.5 124C86 124 92 127 92 133H69Z" fill="url(#botMetal)" />

      {/* Torso */}
      <rect x="40" y="72" width="52" height="46" rx="18" fill="url(#botMetal)" />
      <rect x="51" y="84" width="30" height="18" rx="6" fill="#DCE6EF" stroke="#9BB0C2" strokeWidth="1.5" />
      <circle cx="59" cy="92" r="3" fill="#F59E0B" />
      <circle cx="66" cy="95" r="3.2" fill="#EF5350" />
      <circle cx="73" cy="92" r="3" fill="#3B82F6" />

      {/* Neck & Ear pods */}
      <rect x="58" y="64" width="16" height="10" rx="4" fill="#627384" />
      <rect x="30" y="34" width="9" height="22" rx="4.5" fill="#9EB0C1" />
      <rect x="93" y="34" width="9" height="22" rx="4.5" fill="#9EB0C1" />

      {/* Rounded 3D Head */}
      <rect x="36" y="18" width="60" height="48" rx="20" fill="url(#botMetal)" />
      <ellipse cx="56" cy="24" rx="14" ry="3.5" fill="#FFFFFF" fillOpacity="0.65" />

      {/* Dark glass visor + blinking cyan happy eyes */}
      <rect x="44" y="27" width="44" height="30" rx="11" fill="url(#botScreen)" />
      <g className="animate-eye-blink">
        <path d="M51 42C51 37.5 54.5 35 58 35C61.5 35 63 37.5 63 42H51Z" fill="#5EEAD4" />
        <path d="M69 42C69 37.5 70.5 35 74 35C77.5 35 81 37.5 81 42H69Z" fill="#5EEAD4" />
      </g>
      <path d="M60 47.5C63 51 69 51 72 47.5" stroke="#5EEAD4" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Animated 3D-shaded Playful Orange Tabby Kitten Mascot with swaying tail (100% alpha transparent!).
 */
export function AnimatedFooterCat({ className = 'w-28 h-24' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 132 108"
      fill="none"
      className={`animate-float-slow ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="catOrange" x1="22" y1="22" x2="104" y2="96" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFBC5E" />
          <stop offset="0.6" stopColor="#F5932C" />
          <stop offset="1" stopColor="#D66D14" />
        </linearGradient>
      </defs>

      <ellipse cx="62" cy="99" rx="40" ry="6" fill="#102C37" fillOpacity="0.45" />

      {/* Swaying striped tail */}
      <g className="animate-tail-sway">
        <path
          d="M92 80C108 78 114 60 112 44C111 36 118 32 122 36"
          stroke="#F5932C"
          strokeWidth="11"
          strokeLinecap="round"
        />
        <path d="M113 43C113 38 117 34 121 36" stroke="#FFFDF8" strokeWidth="10" strokeLinecap="round" />
        <path d="M107 62L115 60M108 51L115 50" stroke="#C75C0C" strokeWidth="3.5" strokeLinecap="round" />
      </g>

      <path d="M40 62C40 50 96 52 96 76V88C96 93 92 96 86 96H44C38 96 36 91 36 86L40 62Z" fill="url(#catOrange)" />
      <path d="M68 58C72 64 74 68 74 74M80 60C84 65 86 70 86 76" stroke="#C75C0C" strokeWidth="4.5" strokeLinecap="round" />

      <ellipse cx="36" cy="92" rx="9" ry="5.5" fill="#FFFDF8" />
      <ellipse cx="52" cy="94" rx="9" ry="5.5" fill="#FFFDF8" />
      <ellipse cx="86" cy="93" rx="9" ry="5.5" fill="#FFFDF8" />

      <path d="M32 62C42 68 54 67 62 61" stroke="#DF3B3B" strokeWidth="5.5" strokeLinecap="round" />
      <circle cx="44" cy="69" r="5" fill="#FBBF24" stroke="#C9830B" strokeWidth="1.2" />

      <path d="M22 32L20 14L36 24L22 32Z" fill="#F5932C" />
      <path d="M24 28L23 18L33 24L24 28Z" fill="#F9B4B4" />
      <path d="M56 26L62 10L46 22L56 26Z" fill="#F5932C" />
      <path d="M54 24L59 14L49 22L54 24Z" fill="#F9B4B4" />

      <ellipse cx="42" cy="42" rx="23" ry="20" fill="url(#catOrange)" />
      <path d="M38 24V29M43 23V29M48 25V30" stroke="#C75C0C" strokeWidth="2.8" strokeLinecap="round" />
      <ellipse cx="40" cy="51" rx="11.5" ry="9" fill="#FFFDF8" />
      <path d="M37 46H43L40 49.5L37 46Z" fill="#F472B6" />
      <path d="M36 52C38 54 40 53 40 51C40 53 42 54 44 52" stroke="#6B3A1E" strokeWidth="1.8" strokeLinecap="round" />

      <g className="animate-eye-blink">
        <circle cx="32" cy="41" r="3.4" fill="#231F20" />
        <circle cx="49" cy="41" r="3.4" fill="#231F20" />
        <circle cx="31" cy="39.8" r="1.2" fill="#FFFFFF" />
        <circle cx="48" cy="39.8" r="1.2" fill="#FFFFFF" />
      </g>

      <path d="M14 45L25 46M13 50L25 49M55 46L66 44M55 49L66 49" stroke="#FFFDF8" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Floating 3D Torus Rings on the left edge of the teal footer (matching the video).
 */
export function FloatingFooterRings({ className = 'w-16 h-24' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 96"
      fill="none"
      className={`animate-float-slow ${className}`}
      aria-hidden="true"
    >
      <circle cx="24" cy="24" r="12" stroke="#707CEB" strokeWidth="7" strokeOpacity="0.82" />
      <circle cx="44" cy="58" r="7" stroke="#F6B737" strokeWidth="4.5" strokeOpacity="0.92" />
    </svg>
  );
}
