import { useEffect, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Film,
  Images,
  Pause,
  Play,
  X,
} from 'lucide-react';
import heroCampusDioramaImg from '../assets/images/hero_campus_diorama_1797186339282.jpg';
import { AaravSunriseCrest } from './SchoolCrestLogo';

export const CAMPUS_TOUR_VIDEO_SRC = '/assets/aistudio/gemini_generated_video_74d74905_7e96336b.mp4';

export interface CampusGalleryItem {
  src: string;
  title: string;
  caption: string;
  tag: string;
}

interface ResilientImageProps {
  src: string;
  alt: string;
  fallbackTitle: string;
  className?: string;
  style?: React.CSSProperties;
}

export function ResilientImage({ src, alt, fallbackTitle, className = '', style }: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`bg-gradient-to-br from-[#EAF5FC] via-[#DCF0FA] to-[#CBE6F7] flex flex-col items-center justify-center p-6 text-center ${className}`}
      >
        <p className="font-display text-base font-bold text-[#1A2E4C]">{fallbackTitle}</p>
        <p className="text-xs text-[#486581] mt-1">Aarav National Public School · Nagarda</p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      style={style}
    />
  );
}

interface VirtualTourModalProps {
  open: boolean;
  isHi: boolean;
  galleryItems: CampusGalleryItem[];
  onClose: () => void;
  onJumpToAdmissions: () => void;
}

export function VirtualTourModal({
  open,
  isHi,
  galleryItems,
  onClose,
  onJumpToAdmissions,
}: VirtualTourModalProps) {
  const [mode, setMode] = useState<'video' | 'photos'>('video');
  const [slideIndex, setSlideIndex] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!open || mode !== 'photos' || !playing || galleryItems.length === 0) return;
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % galleryItems.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [open, mode, playing, galleryItems.length]);

  if (!open) return null;

  const activeSlide = galleryItems[slideIndex] ?? galleryItems[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Aarav Public School Virtual Campus Tour"
      className="fixed inset-0 z-50 bg-[#14283D]/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#DCE8F2] rounded-3xl max-w-3xl w-full overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 bg-[#F4F9FD] border-b border-[#E1ECF5] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AaravSunriseCrest className="w-8 h-7 shrink-0" />
            <div>
              <p className="text-sm font-extrabold text-[#1A2E4C]">
                {isHi ? 'आरव पब्लिक स्कूल — वर्चुअल कैंपस टूर' : 'Aarav Public School — Virtual Campus Tour'}
              </p>
              <p className="text-[11px] text-[#526B84]">
                {isHi ? 'नगरदा, छत्तीसगढ़ · इंटरैक्टिव परिसर झलक' : 'Nagarda, Chhattisgarh · Interactive Campus Showcase'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center p-1 bg-[#E7F1F9] rounded-full">
              <button
                type="button"
                onClick={() => setMode('video')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-full transition-colors whitespace-nowrap ${
                  mode === 'video' ? 'bg-white text-[#1A2E4C] shadow-sm' : 'text-[#486581] hover:text-[#1A2E4C]'
                }`}
              >
                <Film className="w-3.5 h-3.5" />
                <span>{isHi ? 'कैंपस वीडियो' : 'Campus Film'}</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('photos')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-full transition-colors whitespace-nowrap ${
                  mode === 'photos' ? 'bg-white text-[#1A2E4C] shadow-sm' : 'text-[#486581] hover:text-[#1A2E4C]'
                }`}
              >
                <Images className="w-3.5 h-3.5" />
                <span>{isHi ? 'परिसर फ़ोटो' : 'Photo Chapters'}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close virtual campus tour"
              className="p-2 text-[#1A2E4C] hover:bg-[#E1ECF5] rounded-full min-h-[40px] min-w-[40px] flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Media Viewport */}
        {mode === 'video' ? (
          <div className="relative aspect-video bg-[#132638]">
            <video
              src={CAMPUS_TOUR_VIDEO_SRC}
              controls
              autoPlay
              muted
              playsInline
              loop
              poster={heroCampusDioramaImg}
              className="w-full h-full object-contain bg-[#132638]"
            >
              {isHi
                ? 'आपका ब्राउज़र वीडियो प्लेबैक का समर्थन नहीं करता।'
                : 'Your browser does not support video playback.'}
            </video>
          </div>
        ) : (
          activeSlide && (
            <div className="relative aspect-video bg-[#132638] overflow-hidden">
              <ResilientImage
                src={activeSlide.src}
                alt={activeSlide.title}
                fallbackTitle={activeSlide.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#132638]/95 via-[#132638]/55 to-transparent p-6 text-white">
                <p className="text-xs font-bold text-[#FBBF24]">{activeSlide.tag}</p>
                <h3 className="font-display text-xl sm:text-2xl font-extrabold mt-0.5">{activeSlide.title}</h3>
                <p className="text-xs sm:text-sm text-slate-200 mt-1 max-w-2xl">{activeSlide.caption}</p>
              </div>
            </div>
          )
        )}

        {/* Controls Footer */}
        <div className="px-5 sm:px-6 py-4 bg-white flex flex-wrap items-center justify-between gap-3">
          {mode === 'photos' ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#215568] hover:bg-[#194454] rounded-full"
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {playing ? (isHi ? 'रोकें' : 'Pause') : isHi ? 'चलाएँ' : 'Play'}
              </button>
              <button
                type="button"
                onClick={() => setSlideIndex((i) => (i - 1 + galleryItems.length) % galleryItems.length)}
                aria-label="Previous campus photo chapter"
                className="p-2 text-[#1A2E4C] bg-[#EEF5FB] hover:bg-[#DCEAF7] rounded-full"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSlideIndex((i) => (i + 1) % galleryItems.length)}
                aria-label="Next campus photo chapter"
                className="p-2 text-[#1A2E4C] bg-[#EEF5FB] hover:bg-[#DCEAF7] rounded-full"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <p className="text-xs text-[#526B84]">
              {isHi
                ? 'परिसर की वास्तविक तस्वीरें देखने के लिए “परिसर फ़ोटो” चुनें।'
                : 'Switch to Photo Chapters anytime to explore our Nagarda classrooms & aid drives.'}
            </p>
          )}

          <button
            type="button"
            onClick={onJumpToAdmissions}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-[#FF784E] to-[#F25C38] hover:from-[#F76A3F] hover:to-[#E24E2A] rounded-full shadow-sm whitespace-nowrap shrink-0"
          >
            <span>{isHi ? 'प्रवेश आवेदन करें' : 'Apply for Admission'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

interface GalleryLightboxProps {
  items: CampusGalleryItem[];
  activeIndex: number | null;
  onClose: () => void;
  onNavigate: (nextIndex: number) => void;
}

export function GalleryLightboxModal({ items, activeIndex, onClose, onNavigate }: GalleryLightboxProps) {
  if (activeIndex === null || !items[activeIndex]) return null;
  const item = items[activeIndex];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Campus Photo Preview"
      className="fixed inset-0 z-50 bg-[#14283D]/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-3xl w-full overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative aspect-[16/10] bg-[#EAF4FC]">
          <ResilientImage
            src={item.src}
            alt={item.title}
            fallbackTitle={item.title}
            className="w-full h-full object-cover"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close photo preview"
            className="absolute top-3 right-3 p-2 bg-white/95 text-[#1A2E4C] hover:bg-white rounded-full shadow min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold text-[#F25C38]">{item.tag}</p>
            <h3 className="font-display text-lg font-extrabold text-[#1A2E4C]">{item.title}</h3>
            <p className="text-xs text-[#526B84] mt-0.5">{item.caption}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate((activeIndex - 1 + items.length) % items.length)}
              aria-label="Previous campus photo"
              className="p-2 text-[#1A2E4C] bg-[#EEF5FB] hover:bg-[#DCEAF7] rounded-full min-h-[40px] min-w-[40px] flex items-center justify-center"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate((activeIndex + 1) % items.length)}
              aria-label="Next campus photo"
              className="p-2 text-[#1A2E4C] bg-[#EEF5FB] hover:bg-[#DCEAF7] rounded-full min-h-[40px] min-w-[40px] flex items-center justify-center"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
