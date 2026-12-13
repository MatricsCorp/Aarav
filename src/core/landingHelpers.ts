import type { Language } from '../types/school';

export interface NewsletterValidationResult {
  valid: boolean;
  normalized: string;
  errorEn?: string;
  errorHi?: string;
}

const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Validates and normalizes an email address for the school newsletter signup.
 */
export function validateNewsletterEmail(rawEmail: string): NewsletterValidationResult {
  const normalized = rawEmail.trim().toLowerCase();
  if (!normalized) {
    return {
      valid: false,
      normalized: '',
      errorEn: 'Please enter your email address to subscribe.',
      errorHi: 'सदस्यता के लिए कृपया अपना ईमेल पता दर्ज करें।',
    };
  }
  if (!SIMPLE_EMAIL_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      errorEn: 'Please enter a valid email address (e.g. parent@example.com).',
      errorHi: 'कृपया एक मान्य ईमेल पता दर्ज करें (उदा. parent@example.com)।',
    };
  }
  return { valid: true, normalized };
}

/**
 * Safely wraps a carousel index forward or backward by any integer delta.
 */
export function wrapCarouselIndex(currentIndex: number, delta: number, total: number): number {
  if (total <= 0) return 0;
  const mod = (currentIndex + delta) % total;
  return mod < 0 ? mod + total : mod;
}

/**
 * Returns the [previous, active, next] trio centered on activeIndex for 3-up carousels.
 */
export function getVisibleCarouselTrio<T>(items: readonly T[], activeIndex: number): [T, T, T] | [] {
  if (items.length === 0) return [];
  const safeCenter = wrapCarouselIndex(activeIndex, 0, items.length);
  const prevIdx = wrapCarouselIndex(safeCenter, -1, items.length);
  const nextIdx = wrapCarouselIndex(safeCenter, 1, items.length);
  return [items[prevIdx], items[safeCenter], items[nextIdx]];
}

/**
 * Expands a short session string like "2026-27" into "2026 – 2027" for display badges.
 */
export function expandAcademicSessionRange(activeSession: string): string {
  const match = activeSession.trim().match(/^(\d{4})-(\d{2})$/);
  if (!match) return activeSession.trim();
  const startYear = match[1];
  const endShort = match[2];
  const century = startYear.slice(0, 2);
  return `${startYear} – ${century}${endShort}`;
}

/**
 * Produces the localized enrollment banner text matching the school's active session.
 */
export function formatEnrollmentBanner(activeSession: string, language: Language): string {
  const expanded = expandAcademicSessionRange(activeSession);
  if (language === 'hi') {
    return `प्रवेश प्रारंभ ${expanded} · नर्सरी से कक्षा 8 (आयु 3 से 14 वर्ष)`;
  }
  return `Now Enrolling for ${expanded} · Ages 3 to 14 (Nursery – Class 8)`;
}
