import React from 'react';

interface CrestProps {
  className?: string;
}

/**
 * Custom vector crest for Aarav National Public School:
 * Open royal-blue & golden-marigold book, rising learner silhouette, and golden stars.
 */
export function SchoolCrestLogo({ className = 'w-11 h-11' }: CrestProps) {
  return (
    <svg
      viewBox="0 0 64 56"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Top golden stars */}
      <path
        d="M32 2L33.3 5.2L36.8 5.5L34.1 7.8L34.9 11.2L32 9.4L29.1 11.2L29.9 7.8L27.2 5.5L30.7 5.2L32 2Z"
        fill="#F8BD2B"
      />
      <path
        d="M22.5 6.8L23.4 9L25.8 9.2L23.9 10.8L24.5 13.1L22.5 11.9L20.5 13.1L21.1 10.8L19.2 9.2L21.6 9L22.5 6.8Z"
        fill="#F5A623"
      />
      <path
        d="M41.5 6.8L42.4 9L44.8 9.2L42.9 10.8L43.5 13.1L41.5 11.9L39.5 13.1L40.1 10.8L38.2 9.2L40.6 9L41.5 6.8Z"
        fill="#F5A623"
      />

      {/* Golden head / rising sun */}
      <circle cx="32" cy="17.5" r="4.2" fill="#F8BD2B" />

      {/* Joyful reaching learner figure */}
      <path
        d="M21 18.5C24.5 23.2 28.4 25.4 32 25.4C35.6 25.4 39.5 23.2 43 18.5C43.7 17.6 45 18.4 44.3 19.6C41.2 25.2 37.3 28.8 35.6 31.2V40.2C33.4 41.2 30.6 41.2 28.4 40.2V31.2C26.7 28.8 22.8 25.2 19.7 19.6C19 18.4 20.3 17.6 21 18.5Z"
        fill="#1557C0"
      />

      {/* Golden inner pages */}
      <path
        d="M11 25.5C18.5 26 25.2 29.8 30.8 39.5C24.2 36.2 17.2 35.2 10.2 36.4L11 25.5Z"
        fill="#F8BD2B"
      />
      <path
        d="M53 25.5C45.5 26 38.8 29.8 33.2 39.5C39.8 36.2 46.8 35.2 53.8 36.4L53 25.5Z"
        fill="#F8BD2B"
      />

      {/* Crisp white page highlight */}
      <path
        d="M9.5 31.2C17.2 30.6 24.4 33.2 31 41.6C24.4 38.8 16.5 38.4 8.5 40.2L9.5 31.2Z"
        fill="#FFFFFF"
      />
      <path
        d="M54.5 31.2C46.8 30.6 39.6 33.2 33 41.6C39.6 38.8 47.5 38.4 55.5 40.2L54.5 31.2Z"
        fill="#FFFFFF"
      />

      {/* Outer deep royal-blue book covers */}
      <path
        d="M5.5 32.5L9.2 31.8L8.4 41.8C16.8 39.8 24.6 40.6 31.5 45.4L32 48.2C24.2 43.2 15.2 42.6 5.2 45.2C4.4 45.4 3.8 44.7 3.9 43.9L5.5 32.5Z"
        fill="#0E2D73"
      />
      <path
        d="M58.5 32.5L54.8 31.8L55.6 41.8C47.2 39.8 39.4 40.6 32.5 45.4L32 48.2C39.8 43.2 48.8 42.6 58.8 45.2C59.6 45.4 60.2 44.7 60.1 43.9L58.5 32.5Z"
        fill="#0E2D73"
      />

      {/* Golden bottom book spine ribbon */}
      <path
        d="M12.5 47.2C20.2 45.6 26.8 47.2 32 51.2C37.2 47.2 43.8 45.6 51.5 47.2"
        stroke="#F8BD2B"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Dimensional 3D-inspired icons for the 4 hero pillar cards matching the school theme.
 */
export function AcademicBookEmblem({ className = 'w-12 h-12' }: CrestProps) {
  return (
    <svg viewBox="0 0 64 56" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="bkBlue" x1="8" y1="16" x2="56" y2="48" gradientUnits="userSpaceOnUse">
          <stop stopColor="#2B7BFF" />
          <stop offset="1" stopColor="#0E44A8" />
        </linearGradient>
        <linearGradient id="bkGold" x1="12" y1="10" x2="52" y2="38" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFE082" />
          <stop offset="1" stopColor="#F5A623" />
        </linearGradient>
      </defs>
      {/* Blue outer book cover */}
      <path d="M6 21L32 14L58 21L53 45L32 50L11 45L6 21Z" fill="url(#bkBlue)" />
      {/* White page stack */}
      <path d="M10 19L32 14L54 19L50 40L32 44L14 40L10 19Z" fill="#FFFFFF" />
      {/* Golden open pages */}
      <path d="M12 16C19.5 14 26.5 15.5 32 20.5V41.5C26 37 19.5 35.8 13.5 37.5L12 16Z" fill="url(#bkGold)" />
      <path d="M52 16C44.5 14 37.5 15.5 32 20.5V41.5C38 37 44.5 35.8 50.5 37.5L52 16Z" fill="#FFC94A" />
      <path d="M32 20.5V44.5" stroke="#D98A12" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function HolisticTrophyEmblem({ className = 'w-12 h-12' }: CrestProps) {
  return (
    <svg viewBox="0 0 64 56" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="trGold" x1="18" y1="8" x2="46" y2="42" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFE17D" />
          <stop offset="0.55" stopColor="#F7B519" />
          <stop offset="1" stopColor="#D48408" />
        </linearGradient>
      </defs>
      {/* Handles */}
      <path d="M20 13H13C13 21.5 16.5 26 22 27" stroke="#E89D12" strokeWidth="4" strokeLinecap="round" />
      <path d="M44 13H51C51 21.5 47.5 26 42 27" stroke="#E89D12" strokeWidth="4" strokeLinecap="round" />
      {/* Cup body */}
      <path d="M19 8H45V20C45 27.5 39.2 33 32 33C24.8 33 19 27.5 19 20V8Z" fill="url(#trGold)" />
      {/* Shine highlight */}
      <path d="M24 12V20C24 23.5 25.8 26.5 28.5 28" stroke="#FFF4C2" strokeWidth="2.5" strokeLinecap="round" />
      {/* Stem */}
      <rect x="29" y="32" width="6" height="9" rx="2" fill="#E39710" />
      {/* Base */}
      <path d="M21 43C21 40.8 22.8 39 25 39H39C41.2 39 43 40.8 43 43V46H21V43Z" fill="#0E2356" />
      <rect x="19" y="45" width="26" height="4" rx="2" fill="#1557C0" />
    </svg>
  );
}

export function FacilitiesFlaskEmblem({ className = 'w-12 h-12' }: CrestProps) {
  return (
    <svg viewBox="0 0 64 56" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="flLiquid" x1="20" y1="30" x2="44" y2="48" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4DA3FF" />
          <stop offset="1" stopColor="#1557C0" />
        </linearGradient>
        <linearGradient id="flGlass" x1="20" y1="8" x2="46" y2="48" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E6F3FF" />
          <stop offset="1" stopColor="#BFDDFC" />
        </linearGradient>
      </defs>
      {/* Glass flask outline */}
      <path
        d="M25 8H39M27 8V21.5L15.6 41.2C14.1 43.8 16 47 19 47H45C48 47 49.9 43.8 48.4 41.2L37 21.5V8"
        fill="url(#flGlass)"
        stroke="#2B7BFF"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Glowing blue liquid */}
      <path
        d="M21.8 32.5C25.5 31 29.2 34 32.8 33C36.4 32 39.2 30.8 42.2 32.5L47.3 41.4C48.4 43.3 47 45.6 44.8 45.6H19.2C17 45.6 15.6 43.3 16.7 41.4L21.8 32.5Z"
        fill="url(#flLiquid)"
      />
      {/* Bubbles */}
      <circle cx="29" cy="39" r="2.2" fill="#B8DCFF" />
      <circle cx="36" cy="36.5" r="1.6" fill="#E0F0FF" />
      <circle cx="33" cy="27" r="1.4" fill="#60A5FA" />
    </svg>
  );
}

export function CommunityHeartEmblem({ className = 'w-12 h-12' }: CrestProps) {
  return (
    <svg viewBox="0 0 64 56" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="htRed" x1="22" y1="10" x2="42" y2="34" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FF5A5F" />
          <stop offset="1" stopColor="#D62839" />
        </linearGradient>
        <linearGradient id="hdWarm" x1="12" y1="26" x2="52" y2="48" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFCCA8" />
          <stop offset="1" stopColor="#EEA072" />
        </linearGradient>
      </defs>
      {/* Heart */}
      <path
        d="M32 35.5C32 35.5 19.5 27.6 19.5 18.8C19.5 14.5 22.8 11 26.8 11C29.2 11 31.1 12.2 32 14C32.9 12.2 34.8 11 37.2 11C41.2 11 44.5 14.5 44.5 18.8C44.5 27.6 32 35.5 32 35.5Z"
        fill="url(#htRed)"
      />
      {/* Heart highlight */}
      <path d="M24 18C24 16 25.4 14.6 27.2 14.6" stroke="#FFB8BC" strokeWidth="2.2" strokeLinecap="round" />
      {/* Cupped left hand */}
      <path
        d="M12 24C12 31.5 15.8 40 24.5 44.5L28 47H20C14 43 10.5 35.5 10.5 26C10.5 24.8 11.2 24 12 24Z"
        fill="url(#hdWarm)"
      />
      <path
        d="M14.5 26C15.8 32 19.5 37.2 27.2 41.2C29.4 42.3 30.8 44.5 30.8 47H23.2C17.2 43.2 13.5 36.2 13.5 27.5C13.5 26.5 14.1 26 14.5 26Z"
        fill="#F5B289"
      />
      {/* Cupped right hand */}
      <path
        d="M52 24C52 31.5 48.2 40 39.5 44.5L36 47H44C50 43 53.5 35.5 53.5 26C53.5 24.8 52.8 24 52 24Z"
        fill="url(#hdWarm)"
      />
      <path
        d="M49.5 26C48.2 32 44.5 37.2 36.8 41.2C34.6 42.3 33.2 44.5 33.2 47H40.8C46.8 43.2 50.5 36.2 50.5 27.5C50.5 26.5 49.9 26 49.5 26Z"
        fill="#F5B289"
      />
    </svg>
  );
}

export function GoldenSwoosh({ className = 'w-full h-3' }: CrestProps) {
  return (
    <svg viewBox="0 0 240 16" fill="none" className={className} preserveAspectRatio="none" aria-hidden="true">
      <path
        d="M4 11.5C68 3.2 158 2.2 236 10.5"
        stroke="#F8BD2B"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Friendly smiling-sun rising over an open book emblem matching the Aarav Public School visual identity.
 */
export function AaravSunriseCrest({ className = 'w-11 h-10', light = false }: CrestProps & { light?: boolean }) {
  const strokeColor = light ? '#FFFFFF' : '#1E3A5F';
  const pageFill = light ? '#FFFFFF' : '#FFFDF7';
  return (
    <svg
      viewBox="0 0 64 56"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Sun rays */}
      <g stroke="#F59E0B" strokeWidth="2.4" strokeLinecap="round">
        <line x1="32" y1="5" x2="32" y2="10" />
        <line x1="20" y1="8.5" x2="23" y2="12.5" />
        <line x1="44" y1="8.5" x2="41" y2="12.5" />
        <line x1="12" y1="16.5" x2="16.5" y2="19" />
        <line x1="52" y1="16.5" x2="47.5" y2="19" />
        <line x1="9" y1="26" x2="14" y2="26" />
        <line x1="55" y1="26" x2="50" y2="26" />
      </g>

      {/* Rising golden sun dome */}
      <path
        d="M18 32C18 24.268 24.268 18 32 18C39.732 18 46 24.268 46 32H18Z"
        fill="#FBBF24"
        stroke={strokeColor}
        strokeWidth="1.8"
      />
      {/* Friendly smiling face */}
      <circle cx="27.5" cy="25.5" r="1.4" fill="#1E3A5F" />
      <circle cx="36.5" cy="25.5" r="1.4" fill="#1E3A5F" />
      <path d="M29 28.5C30.2 30 33.8 30 35 28.5" stroke="#1E3A5F" strokeWidth="1.6" strokeLinecap="round" />

      {/* Open book pages */}
      <path
        d="M11 33.5C18.5 31.8 26 32.8 32 37.5C38 32.8 45.5 31.8 53 33.5L56 44.5C47.5 42.5 39 43.4 32 47.5C25 43.4 16.5 42.5 8 44.5L11 33.5Z"
        fill={pageFill}
        stroke={strokeColor}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Subtle page lines & center spine */}
      <line x1="32" y1="37.5" x2="32" y2="47.5" stroke={strokeColor} strokeWidth="1.8" />
      <path d="M15 37.5C20 36.7 25 37.3 28.5 39.2" stroke="#F59E0B" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M49 37.5C44 36.7 39 37.3 35.5 39.2" stroke="#F59E0B" strokeWidth="1.5" strokeLinecap="round" />
      {/* Warm book cover base */}
      <path
        d="M7 46.5C15.5 44.8 24.5 45.8 32 49.5C39.5 45.8 48.5 44.8 57 46.5"
        stroke="#F97316"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

