import { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Atom,
  BookOpen,
  Bus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Globe,
  Heart,
  Languages,
  Leaf,
  Mail,
  MapPin,
  Menu,
  Phone,
  Play,
  Printer,
  Send,
  Sparkles,
  Star,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, MotionConfig, motion, useScroll, useTransform } from 'motion/react';
import campusPlaygroundImg from '../assets/images/campus_life_playground_3d_1797186341332.jpg';
import classroomImg from '../assets/images/classroom_primary_learning_1797037940796.jpg';
import curriculumArtsImg from '../assets/images/curriculum_arts_3d_1797186338670.jpg';
import curriculumSportsImg from '../assets/images/curriculum_sports_3d_1797186339621.jpg';
import curriculumSteamImg from '../assets/images/curriculum_steam_3d_1797186339751.jpg';
import earlyYearsImg from '../assets/images/early_years_activity_1797037942283.jpg';
import foundationAidImg from '../assets/images/foundation_books_aid_1797037941508.jpg';
import heroCampusImg from '../assets/images/hero_anps_campus_1797037940766.jpg';
import heroCampusDioramaImg from '../assets/images/hero_campus_diorama_alpha.png';
import mascotOwlScholarImg from '../assets/images/mascot_owl_scholar_alpha.png';
import {
  formatEnrollmentBanner,
  getVisibleCarouselTrio,
  validateNewsletterEmail,
  wrapCarouselIndex,
} from '../core/landingHelpers';
import { formatINR } from '../core/schoolEngine';
import type { SchoolStore } from '../state/useSchoolStore';
import type { NavSection } from './DashboardView';
import { LandingAdmissionsAndPortals } from './LandingAdmissionsAndPortals';
import {
  AnimatedPianoViolin,
  AnimatedScienceAtom,
  AnimatedSportsSneaker,
  FloatingAlarmClock,
  FloatingAutumnLeaf,
  FloatingChemistryFlask,
  FloatingGradCap,
  FloatingMusicNotes,
  FloatingPencilsPair,
  FloatingSoccerBall,
  FloatingVintageCamera,
  FlyingPaperPlaneTrail,
  ParentAvatar3D,
} from './LandingAnimatedArt';
import {
  AnimatedFooterCat,
  AnimatedFooterRobot,
  AnimatedGoldenEnvelope,
  FloatingFooterRings,
} from './LandingFooterMascots';
import {
  GalleryLightboxModal,
  ResilientImage,
  VirtualTourModal,
  type CampusGalleryItem,
} from './LandingModals';
import type { PrintablePayload } from './PrintableDocumentModal';
import { AaravSunriseCrest } from './SchoolCrestLogo';

interface Props {
  store: SchoolStore;
  onEnterWorkspace: (section?: NavSection) => void;
  onPrint: (doc: PrintablePayload) => void;
}

interface CurriculumTrack {
  id: 'steam' | 'arts' | 'sports';
  titleEn: string;
  titleHi: string;
  subtitleEn: string;
  subtitleHi: string;
  detailsEn: string;
  detailsHi: string;
  highlightsEn: string[];
  highlightsHi: string[];
  bgHex: string;
  borderClass: string;
  accentTextClass: string;
  imageSrc: string;
  imageAlt: string;
}

interface ParentTestimonial {
  id: string;
  parentName: string;
  parentNameHi: string;
  roleEn: string;
  roleHi: string;
  quoteEn: string;
  quoteHi: string;
  avatarVariant: 0 | 1 | 2;
}

const SPRING_EASE = [0.16, 1, 0.3, 1] as const;

export function LandingPageView({ store, onEnterWorkspace, onPrint }: Props) {
  const { state, language, setLanguage } = store;
  const isHi = language === 'hi';

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [activeCurriculumIdx, setActiveCurriculumIdx] = useState(0);
  const [showFeeTable, setShowFeeTable] = useState(false);
  const [activeTestimonialIdx, setActiveTestimonialIdx] = useState(1);

  // Modals
  const [tourOpen, setTourOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Newsletter state
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterError, setNewsletterError] = useState<string | null>(null);
  const [newsletterSubscribed, setNewsletterSubscribed] = useState<string | null>(null);

  // Scroll-linked parallax refs for smooth video-like drifting props
  const heroSectionRef = useRef<HTMLElement | null>(null);
  const curriculumRef = useRef<HTMLElement | null>(null);
  const campusLifeRef = useRef<HTMLElement | null>(null);
  const eventsRef = useRef<HTMLElement | null>(null);

  const { scrollYProgress: heroScroll } = useScroll({
    target: heroSectionRef,
    offset: ['start start', 'end start'],
  });
  const heroIslandY = useTransform(heroScroll, [0, 1], [0, -34]);

  const { scrollYProgress: curriculumScroll } = useScroll({
    target: curriculumRef,
    offset: ['start end', 'end start'],
  });
  const cameraDriftY = useTransform(curriculumScroll, [0, 1], [28, -28]);

  const { scrollYProgress: campusScroll } = useScroll({
    target: campusLifeRef,
    offset: ['start end', 'end start'],
  });
  const pencilsY = useTransform(campusScroll, [0, 1], [24, -26]);
  const clockY = useTransform(campusScroll, [0, 1], [-18, 28]);

  const { scrollYProgress: eventsScroll } = useScroll({
    target: eventsRef,
    offset: ['start end', 'end start'],
  });
  const owlFloatY = useTransform(eventsScroll, [0, 1], [26, -18]);

  const foundationSummary = useMemo(() => {
    const totalGrants = state.foundationRecords
      .filter((r) => r.recordType === 'donation')
      .reduce((sum, r) => sum + r.amount, 0);
    const totalAidDisbursed = state.foundationRecords
      .filter((r) => r.recordType !== 'donation')
      .reduce((sum, r) => sum + r.amount, 0);
    const totalBooks = state.libraryBooks.reduce((sum, b) => sum + b.totalCopies, 0);
    return {
      totalGrants,
      totalAidDisbursed,
      totalBooks,
      routeCount: state.transportRoutes.length,
    };
  }, [state.foundationRecords, state.libraryBooks, state.transportRoutes]);

  const curriculumTracks: CurriculumTrack[] = useMemo(
    () => [
      {
        id: 'steam',
        titleEn: 'Science & STEAM',
        titleHi: 'विज्ञान एवं STEAM',
        subtitleEn: 'Hands-on experiments, numeracy & robotics thinking',
        subtitleHi: 'प्रायोगिक विज्ञान, गणित और रचनात्मक समस्या-समाधान',
        detailsEn:
          'From Nursery counting blocks to Class 8 science models, learners explore environmental studies, mathematics, and real-world experiments in both Hindi and English.',
        detailsHi:
          'नर्सरी से कक्षा 8 तक विद्यार्थी द्विभाषी कक्षाओं में गणित, पर्यावरण अध्ययन और प्रायोगिक मॉडल के माध्यम से विषय की गहरी समझ बनाते हैं।',
        highlightsEn: ['Bilingual Hindi & English Medium', 'Interactive Science & Math Labs', 'Daily Homework & Diary Tracking'],
        highlightsHi: ['हिन्दी एवं अंग्रेज़ी द्विभाषी माध्यम', 'प्रायोगिक विज्ञान व गणित अभ्यास', 'दैनिक गृहकार्य एवं डायरी प्रणाली'],
        bgHex: '#BDE8E1',
        borderClass: 'border-[#A7DDD4]',
        accentTextClass: 'text-[#156577]',
        imageSrc: curriculumSteamImg,
        imageAlt: '3D Pixar illustration of a cheerful child looking through a telescope at Saturn and golden stars',
      },
      {
        id: 'arts',
        titleEn: 'Arts & Music',
        titleHi: 'कला एवं संगीत',
        subtitleEn: 'Painting, storytelling, rhythm & cultural expression',
        subtitleHi: 'चित्रकला, कथावाचन, संगीत और सांस्कृतिक अभिव्यक्ति',
        detailsEn:
          'Every week features dedicated art tables, Hindi poetry recitals, singing assemblies, and local Chhattisgarhi folk craft so children build confidence alongside academics.',
        detailsHi:
          'प्रत्येक सप्ताह चित्रकला, कविता पाठ, विद्यालय संगीत और स्थानीय सांस्कृतिक गतिविधियों से बच्चों में आत्मविश्वास और सृजनात्मकता विकसित होती है।',
        highlightsEn: ['Drawing & Craft Studios', 'Morning Choir & Cultural Concerts', 'Early Years Story Circles'],
        highlightsHi: ['चित्रकला व हस्तशिल्प कक्षाएँ', 'संगीत व वार्षिक सांस्कृतिक समारोह', 'नर्सरी–UKG कथा व कविता सत्र'],
        bgHex: '#F6D3AC',
        borderClass: 'border-[#E8BF92]',
        accentTextClass: 'text-[#A65E13]',
        imageSrc: curriculumArtsImg,
        imageAlt: '3D Pixar illustration of a wooden artist palette with colorful paints, brushes, violin, and green music notes',
      },
      {
        id: 'sports',
        titleEn: 'Sports & Wellness',
        titleHi: 'खेल एवं स्वास्थ्य',
        subtitleEn: 'Morning PT, athletics, teamwork & child safety',
        subtitleHi: 'प्रातःकालीन पीटी, खेलकूद, टीम भावना और सुरक्षित परिसर',
        detailsEn:
          'Structured outdoor games, annual house athletics, yoga & morning assembly drills, and verified annual health checkups keep every student active and cared for.',
        detailsHi:
          'नियमित मैदानी खेल, वार्षिक खेल दिवस, योग और वार्षिक स्वास्थ्य परीक्षण प्रत्येक विद्यार्थी के शारीरिक और मानसिक स्वास्थ्य का ध्यान रखते हैं।',
        highlightsEn: ['Inter-House Sports Day & Sprints', 'Annual Health & Vision Checkups', 'Verified Safe Gate & Bus Network'],
        highlightsHi: ['हाउस स्पोर्ट्स डे व दौड़ प्रतियोगिता', 'वार्षिक स्वास्थ्य एवं नेत्र जांच', 'सुरक्षित बस एवं अधिकृत पिकअप जांच'],
        bgHex: '#E0CAD7',
        borderClass: 'border-[#D2B6C7]',
        accentTextClass: 'text-[#8C3762]',
        imageSrc: curriculumSportsImg,
        imageAlt: '3D Pixar illustration of an orange basketball and golden championship trophy with glowing motion swirl',
      },
    ],
    []
  );

  const campusLifeCards = useMemo(
    () => [
      {
        id: 'playground',
        imageSrc: campusPlaygroundImg,
        titleEn: 'Eco-Campus & Outdoor Play',
        titleHi: 'हरित परिसर एवं खेल मैदान',
        descEn: 'Watch our virtual campus showcase of safe outdoor play areas, slides, green gardens, and joyful morning assemblies.',
        descHi: 'सुरक्षित खेल मैदान, झूले, स्वच्छ हरित प्रांगण और आनंदमय प्रातःकालीन सभा की झलक देखें।',
        isVideoTrigger: true,
        galleryIdx: 0,
      },
      {
        id: 'studio',
        imageSrc: earlyYearsImg,
        titleEn: 'Creative Arts & Early Years',
        titleHi: 'कला स्टूडियो एवं नर्सरी कक्ष',
        descEn: 'Bright sunlit rooms where Nursery to Class 8 students paint, read storybooks, and collaborate in small groups.',
        descHi: 'नर्सरी से कक्षा 8 के बच्चों के लिए चित्रकला, कहानी पुस्तकों और समूह गतिविधियों से भरपूर कक्षाएँ।',
        isVideoTrigger: false,
        galleryIdx: 2,
      },
      {
        id: 'lab',
        imageSrc: classroomImg,
        titleEn: 'Hands-On Discovery & Reading',
        titleHi: 'प्रायोगिक विज्ञान एवं पुस्तकालय',
        descEn: 'Guided classroom experiments, bilingual workbooks, and our catalogued school library nurture everyday curiosity.',
        descHi: 'शिक्षक के मार्गदर्शन में विज्ञान प्रयोग, दैनिक अभ्यास पुस्तिकाएँ और विद्यालय पुस्तकालय।',
        isVideoTrigger: false,
        galleryIdx: 1,
      },
    ],
    []
  );

  const galleryItems: CampusGalleryItem[] = useMemo(
    () => [
      {
        src: heroCampusImg,
        title: isHi ? 'प्रातःकालीन विद्यालय प्रांगण' : 'Sunlit Morning Campus Courtyard',
        caption: isHi
          ? 'नगरदा, छत्तीसगढ़ में सुरक्षित एवं स्वच्छ विद्यालय परिसर।'
          : 'Safe, welcoming morning arrival at our Nagarda, Chhattisgarh campus.',
        tag: isHi ? 'परिसर' : 'Campus',
      },
      {
        src: classroomImg,
        title: isHi ? 'प्राथमिक एवं माध्यमिक कक्षा शिक्षण' : 'Guided Primary & Middle Classrooms',
        caption: isHi
          ? 'प्रत्येक विद्यार्थी पर व्यक्तिगत ध्यान, दैनिक अभ्यास और द्विभाषी शिक्षण।'
          : 'Small-class attention, bilingual Hindi & English instruction, and daily notebooks.',
        tag: isHi ? 'शिक्षा' : 'Academics',
      },
      {
        src: earlyYearsImg,
        title: isHi ? 'प्रारंभिक बाल्यावस्था गतिविधि कक्ष' : 'Joyful Early Years Activity Room',
        caption: isHi
          ? 'नर्सरी, LKG व UKG के बच्चों के लिए खेल-खेल में सीखने का वातावरण।'
          : 'Tactile counting blocks, story circles, and phonics for Nursery, LKG & UKG.',
        tag: isHi ? 'नर्सरी – UKG' : 'Early Years',
      },
      {
        src: foundationAidImg,
        title: isHi ? 'ए न्यू होप वेलफ़ेयर फ़ाउंडेशन सहयोग' : 'A New Hope Welfare Foundation Aid Drive',
        caption: isHi
          ? 'पात्र विद्यार्थियों को छात्रवृत्ति, स्कूल बैग और कॉपी-किताबों का वितरण।'
          : 'Annual scholarship support, school bags, and storybooks for rural learners.',
        tag: isHi ? 'छात्रवृत्ति' : 'Welfare',
      },
    ],
    [isHi]
  );

  const testimonials: ParentTestimonial[] = useMemo(
    () => [
      {
        id: 't1',
        parentName: 'Ramesh Kumar Sahu',
        parentNameHi: 'रमेश कुमार साहू',
        roleEn: 'Father of Aarav (Class 5) & Ananya (Class 3)',
        roleHi: 'अभिभावक — आरव (कक्षा 5) व अनन्या (कक्षा 3)',
        quoteEn:
          'Having both children’s attendance, homework, and printed fee receipts in one bilingual Parent Portal gives our family complete peace of mind.',
        quoteHi:
          'दोनों बच्चों की उपस्थिति, दैनिक गृहकार्य और पक्की फ़ीस रसीद एक ही द्विभाषी अभिभावक पोर्टल पर मिलने से हमें पूरा भरोसा मिलता है।',
        avatarVariant: 0,
      },
      {
        id: 't2',
        parentName: 'Harish Verma',
        parentNameHi: 'हरीश वर्मा',
        roleEn: 'Parent · Ward 4, Nagarda',
        roleHi: 'अभिभावक · वार्ड 4, नगरदा',
        quoteEn:
          'The teachers know every child by name. My son looks forward to science experiments, morning assembly, and his weekly library storybooks.',
        quoteHi:
          'यहाँ शिक्षक हर बच्चे पर व्यक्तिगत ध्यान देते हैं। मेरा बेटा विज्ञान प्रयोगों और पुस्तकालय की कहानियों के लिए रोज़ उत्साह से स्कूल जाता है।',
        avatarVariant: 1,
      },
      {
        id: 't3',
        parentName: 'Meena Kashyap',
        parentNameHi: 'मीना कश्यप',
        roleEn: 'Mother of Priya (Class 5) · Foundation Scholar',
        roleHi: 'माता — प्रिया (कक्षा 5) · फ़ाउंडेशन छात्रवृत्ति',
        quoteEn:
          'A New Hope Welfare Foundation’s scholarship and notebook support helped our daughter excel in English and Math without any financial worry.',
        quoteHi:
          'ए न्यू होप वेलफ़ेयर फ़ाउंडेशन की छात्रवृत्ति और पुस्तक सहायता से हमारी बेटी बिना किसी आर्थिक चिंता के पढ़ाई में आगे बढ़ रही है।',
        avatarVariant: 2,
      },
    ],
    []
  );

  const upcomingEvents = useMemo(
    () => [
      {
        id: 'evt-science',
        titleEn: 'Annual Science Fair',
        titleHi: 'वार्षिक विज्ञान मेला',
        dateEn: 'Oct 15',
        dateHi: '15 अक्टूबर',
        descEn: 'Student solar models, eco-village prototypes & live STEAM demonstrations for parents.',
        descHi: 'सौर मॉडल, स्वच्छ ग्राम परियोजनाएँ और विद्यार्थियों द्वारा विज्ञान प्रयोग प्रदर्शनी।',
        iconKind: 'atom' as const,
        align: 'left' as const,
        dotColor: 'bg-[#1C4E63]',
      },
      {
        id: 'evt-music',
        titleEn: 'Winter Music & Cultural Concert',
        titleHi: 'शीतकालीन संगीत एवं सांस्कृतिक समारोह',
        dateEn: 'Dec 20',
        dateHi: '20 दिसम्बर',
        descEn: 'Bilingual choir, folk dance, poetry recitals & annual prize distribution with families.',
        descHi: 'समूह गान, लोक नृत्य, कविता पाठ और अभिभावकों के साथ वार्षिक पुरस्कार वितरण।',
        iconKind: 'music' as const,
        align: 'center' as const,
        dotColor: 'bg-[#F59E0B]',
      },
      {
        id: 'evt-sports',
        titleEn: 'Annual Sports Day 2027',
        titleHi: 'वार्षिक खेल दिवस 2027',
        dateEn: 'Mar 5',
        dateHi: '5 मार्च',
        descEn: 'Inter-house 100m sprints, relay races, march-past & Narmada House championship trophy.',
        descHi: 'इंटर-हाउस दौड़, रिले रेस, मार्च-पास्ट और वार्षिक खेल ट्रॉफी समारोह।',
        iconKind: 'sports' as const,
        align: 'right' as const,
        dotColor: 'bg-[#F25C38]',
      },
    ],
    []
  );

  const activeTrack = curriculumTracks[activeCurriculumIdx] ?? curriculumTracks[0];
  const visibleTestimonials = getVisibleCarouselTrio(testimonials, activeTestimonialIdx);

  const navLinks = [
    { href: '#about', label: isHi ? 'परिचय' : 'About Us' },
    { href: '#academics', label: isHi ? 'शिक्षा' : 'Academics' },
    { href: '#admissions', label: isHi ? 'प्रवेश' : 'Admissions' },
    { href: '#campus-life', label: isHi ? 'परिसर जीवन' : 'Campus Life' },
    { href: '#events', label: isHi ? 'कार्यक्रम' : 'Events' },
    { href: '#contact', label: isHi ? 'संपर्क' : 'Contact' },
  ];

  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setNewsletterError(null);
    const check = validateNewsletterEmail(newsletterEmail);
    if (!check.valid) {
      setNewsletterError(isHi ? check.errorHi ?? '' : check.errorEn ?? '');
      return;
    }
    setNewsletterSubscribed(check.normalized);
    setNewsletterEmail('');
  };

  return (
    <MotionConfig reducedMotion="user">
      <div id="top" className="min-h-screen bg-[#F4F9FD] text-[#1A2E4C] overflow-x-clip">
        {/* =================================================================
            TOP NAVIGATION BAR — Crisp White Header matching Reference Video
           ================================================================= */}
        <header className="sticky top-0 z-30 h-[72px] bg-white/95 border-b border-[#E3EDF6] shadow-[0_4px_24px_-12px_rgba(26,46,76,0.08)]">
          <div className="max-w-[1280px] h-full mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 lg:gap-8">
            {/* Zone 1: Sunrise Book Emblem + Clean Brand Wordmark */}
            <a href="#top" className="flex items-center gap-2.5 shrink-0 group">
              <AaravSunriseCrest className="w-10 h-9 sm:w-11 sm:h-10 shrink-0 transition-transform duration-200 group-hover:scale-105" />
              <div className="leading-[1.08]">
                <span className="block font-display text-[13px] sm:text-[15px] font-extrabold tracking-tight text-[#1A2E4C] whitespace-nowrap">
                  {isHi ? 'आरव पब्लिक' : 'AARAV PUBLIC'}
                </span>
                <span className="block font-display text-[13px] sm:text-[15px] font-extrabold tracking-tight text-[#1A2E4C] whitespace-nowrap">
                  {isHi ? 'स्कूल' : 'SCHOOL'}
                </span>
              </div>
            </a>

            {/* Zone 2: Clean Single-Line Navigation Links */}
            <nav aria-label="Primary Website Navigation" className="hidden lg:flex items-center gap-6 xl:gap-7">
              {navLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="text-[13.5px] font-semibold text-[#334E68] hover:text-[#F25C38] transition-colors whitespace-nowrap shrink-0"
                >
                  {link.label}
                </a>
              ))}
            </nav>

            {/* Zone 3: Parent Portal + Golden Amber ENROLL NOW Button */}
            <div className="flex items-center gap-3 sm:gap-4 shrink-0">
              <button
                type="button"
                onClick={() => onEnterWorkspace('parent_portal')}
                className="hidden sm:inline-flex items-center text-[13.5px] font-semibold text-[#1A2E4C] hover:text-[#215568] transition-colors whitespace-nowrap shrink-0 min-h-[40px] px-1"
              >
                {isHi ? 'अभिभावक पोर्टल' : 'Parent Portal'}
              </button>
              <motion.a
                href="#admissions"
                whileHover={{ scale: 1.03, y: -1 }}
                whileTap={{ scale: 0.98 }}
                className="inline-flex items-center justify-center px-5 py-2.5 text-xs sm:text-[13px] font-extrabold tracking-wide text-white bg-gradient-to-b from-[#F8AA1E] to-[#EC940E] hover:from-[#F9B432] hover:to-[#DF8807] rounded-full shadow-[0_6px_18px_rgba(245,158,11,0.34)] transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
              >
                {isHi ? 'प्रवेश लें' : 'ENROLL NOW'}
              </motion.a>
              <button
                type="button"
                onClick={() => setMobileNavOpen((v) => !v)}
                aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileNavOpen}
                className="lg:hidden p-2 text-[#1A2E4C] hover:bg-[#EEF6FC] rounded-xl min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
              >
                {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Mobile Navigation Drawer */}
          {mobileNavOpen && (
            <nav
              aria-label="Mobile Website Navigation"
              className="lg:hidden bg-white border-b border-[#E3EDF6] px-5 py-4 space-y-1 shadow-xl"
            >
              {navLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileNavOpen(false)}
                  className="block px-3 py-2.5 text-sm font-semibold text-[#1A2E4C] hover:bg-[#F1F7FC] rounded-xl transition-colors"
                >
                  {link.label}
                </a>
              ))}
              <div className="pt-3 mt-2 border-t border-[#E6F0F8] grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    onEnterWorkspace('parent_portal');
                  }}
                  className="py-2.5 px-3 text-xs font-bold text-[#1A2E4C] bg-[#EEF6FC] hover:bg-[#DCEAF7] rounded-full min-h-[44px]"
                >
                  {isHi ? 'अभिभावक पोर्टल' : 'Parent Portal'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    onEnterWorkspace('dashboard');
                  }}
                  className="py-2.5 px-3 text-xs font-bold text-white bg-[#215568] hover:bg-[#194454] rounded-full min-h-[44px]"
                >
                  {isHi ? 'स्कूल OS खोलें' : 'Open School OS'}
                </button>
              </div>
            </nav>
          )}
        </header>

        <main>
          {/* =================================================================
              HERO SECTION — "Where Curiosity Meets Bright Futures" + Crisp 4K 3D Diorama
             ================================================================= */}
          <section
            ref={heroSectionRef}
            className="relative overflow-hidden bg-gradient-to-b from-[#F9FCFF] via-[#F3F8FD] to-[#EEF5FC] pt-8 sm:pt-12 lg:pt-14 pb-14 lg:pb-20"
          >
            <div className="relative max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-center">
                {/* Left 6 Cols: Staggered Hero Copy, CTAs, Metrics Strip & Rating Bar */}
                <motion.div
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.65, ease: SPRING_EASE }}
                  className="lg:col-span-6 space-y-5 sm:space-y-6"
                >
                  {/* Enrollment Line + Clean Bilingual Language Switch */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[#E3ECF5] shadow-[0_2px_10px_rgba(26,46,76,0.05)] text-xs font-semibold text-[#334E68]">
                      <Sparkles className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" aria-hidden="true" />
                      <span>{formatEnrollmentBanner(state.config.activeSession, language)}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLanguage(isHi ? 'en' : 'hi')}
                      aria-label="Switch landing page language between English and Hindi"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#215568] bg-white/90 hover:bg-white border border-[#D4E4F2] rounded-full transition-colors whitespace-nowrap shrink-0"
                    >
                      <Languages className="w-3.5 h-3.5" />
                      <span>{isHi ? 'English' : 'हिन्दी'}</span>
                    </button>
                  </div>

                  {/* Dominant Hero Headline */}
                  <h1
                    className="font-display font-extrabold tracking-tight text-[#1A2E4C] leading-[1.08]"
                    style={{ fontSize: 'clamp(2.35rem, 4.3vw, 3.75rem)' }}
                  >
                    <span className="block">{isHi ? 'जहाँ जिज्ञासा मिलती है' : 'Where Curiosity'}</span>
                    <span className="block mt-0.5">
                      <span>{isHi ? '' : 'Meets '}</span>
                      <span className="bg-gradient-to-r from-[#F59E0B] via-[#F97316] to-[#FF6B4A] bg-clip-text text-transparent">
                        {isHi ? 'उज्ज्वल भविष्य से' : 'Bright Futures'}
                      </span>
                    </span>
                  </h1>

                  {/* Value Proposition */}
                  <p className="text-[15px] sm:text-[17px] text-[#486581] leading-relaxed max-w-[46ch]">
                    {isHi
                      ? 'आरव नेशनल पब्लिक स्कूल, नगरदा में हम प्रायोगिक विज्ञान, रचनात्मक कला और द्विभाषी शैक्षणिक उत्कृष्टता के साथ हर बच्चे की प्रतिभा को सँवारते हैं।'
                      : 'At Aarav National Public School, Nagarda, we combine hands-on science, creative arts, and bilingual academic excellence in an inspiring community where every child’s potential is nurtured.'}
                  </p>

                  {/* Primary & Secondary CTA Buttons */}
                  <div className="flex flex-wrap items-center gap-3.5 pt-1">
                    <motion.a
                      href="#admissions"
                      whileHover={{ scale: 1.03, y: -2 }}
                      whileTap={{ scale: 0.98 }}
                      className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-bold text-white bg-gradient-to-r from-[#FF784E] to-[#F25C38] hover:from-[#F66B3F] hover:to-[#E24E2A] rounded-full shadow-[0_10px_24px_rgba(242,92,56,0.3)] transition-colors whitespace-nowrap shrink-0 min-h-[46px]"
                    >
                      <span>{isHi ? `सत्र ${state.config.activeSession} प्रवेश` : `Apply for ${state.config.activeSession}`}</span>
                      <ArrowRight className="w-4 h-4" />
                    </motion.a>

                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.03, y: -2 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setTourOpen(true)}
                      className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-bold text-[#215568] bg-white hover:bg-[#F5FAFE] border-[1.5px] border-[#3F7088] rounded-full shadow-[0_4px_14px_rgba(26,46,76,0.06)] transition-colors whitespace-nowrap shrink-0 min-h-[46px]"
                    >
                      <span className="w-5 h-5 rounded-full bg-[#2B7A9E] text-white flex items-center justify-center shrink-0">
                        <Play className="w-2.5 h-2.5 fill-white ml-0.5" />
                      </span>
                      <span>{isHi ? 'वर्चुअल टूर देखें' : 'Take a Virtual Tour'}</span>
                    </motion.button>
                  </div>

                  {/* 4-Column Inline Highlight Bar (Zero Truncation!) */}
                  <div className="pt-2">
                    <div className="bg-white/95 rounded-2xl border border-[#E4EFF8] shadow-[0_10px_30px_-14px_rgba(26,46,76,0.12)] px-3.5 py-3 grid grid-cols-2 sm:flex sm:items-center sm:justify-between gap-3">
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="w-8 h-8 rounded-xl bg-[#E7F1FC] text-[#2B6CB0] flex items-center justify-center shrink-0">
                          <Users className="w-4 h-4" />
                        </span>
                        <div>
                          <p className="font-mono-tabular text-xs font-extrabold text-[#1A2E4C] leading-tight whitespace-nowrap">12:1</p>
                          <p className="text-[11px] text-[#526B84] leading-tight whitespace-nowrap">
                            {isHi ? 'छात्र अनुपात' : 'Student Ratio'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="w-8 h-8 rounded-xl bg-[#F0E9FC] text-[#6B46C1] flex items-center justify-center shrink-0">
                          <Atom className="w-4 h-4" />
                        </span>
                        <div>
                          <p className="text-xs font-extrabold text-[#1A2E4C] leading-tight whitespace-nowrap">
                            {isHi ? 'STEAM शिक्षा' : 'STEAM-Focused'}
                          </p>
                          <p className="text-[11px] text-[#526B84] leading-tight whitespace-nowrap">
                            {isHi ? 'प्रायोगिक ज्ञान' : 'Learning'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="w-8 h-8 rounded-xl bg-[#E4F7EC] text-[#1E874B] flex items-center justify-center shrink-0">
                          <Leaf className="w-4 h-4" />
                        </span>
                        <div>
                          <p className="text-xs font-extrabold text-[#1A2E4C] leading-tight whitespace-nowrap">
                            {isHi ? 'हरित परिसर' : 'Green'}
                          </p>
                          <p className="text-[11px] text-[#526B84] leading-tight whitespace-nowrap">
                            {isHi ? 'सुरक्षित प्रांगण' : 'Eco-Campus'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="w-8 h-8 rounded-xl bg-[#FEF3DC] text-[#D97706] flex items-center justify-center shrink-0">
                          <Heart className="w-4 h-4" />
                        </span>
                        <div>
                          <p className="font-mono-tabular text-xs font-extrabold text-[#1A2E4C] leading-tight whitespace-nowrap">100%</p>
                          <p className="text-[11px] text-[#526B84] leading-tight whitespace-nowrap">
                            {isHi ? 'संतुष्ट अभिभावक' : 'Happy Parents'}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Rating Strip + Discreet Direct School OS Link */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white border border-[#E4EFF8] shadow-[0_4px_14px_-6px_rgba(26,46,76,0.1)] text-xs font-semibold text-[#334E68]">
                      <span className="flex items-center gap-0.5 text-[#F59E0B]" aria-label="5 out of 5 stars">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} className="w-3.5 h-3.5 fill-[#F59E0B]" />
                        ))}
                      </span>
                      <span>
                        {isHi ? 'नगरदा का विश्वसनीय प्राथमिक एवं माध्यमिक विद्यालय' : 'Top-Rated Primary & Middle School'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onEnterWorkspace('dashboard')}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#215568] hover:text-[#F25C38] transition-colors"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>{isHi ? 'स्कूल ऑपरेटिंग सिस्टम खोलें' : 'Open School OS'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </motion.div>

                {/* Right 6 Cols: Razor-Sharp 3D Isometric School Campus Island (100% True Alpha Transparent PNG!) */}
                <motion.div
                  style={{ y: heroIslandY }}
                  initial={{ opacity: 0, scale: 0.94, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ duration: 0.8, delay: 0.1, ease: SPRING_EASE }}
                  className="lg:col-span-6 flex items-center justify-center"
                >
                  <div className="relative w-full max-w-[650px] animate-float-slow">
                    <ResilientImage
                      src={heroCampusDioramaImg}
                      alt="3D Pixar-style isometric school eco-campus island with solar panels, children painting, science volcano experiment, friendly silver robot, orange kitten, xylophone, guitar player, and floating globe, graduation cap, paper airplane, books, alarm clock, and musical notes"
                      fallbackTitle="Aarav National Public School Campus"
                      className="w-full h-auto select-none"
                    />
                  </div>
                </motion.div>
              </div>
            </div>
          </section>

          {/* =================================================================
              SECTION 1: OUR DYNAMIC CURRICULUM (#academics) + Floating Animated Props
             ================================================================= */}
          <section
            id="academics"
            ref={curriculumRef}
            className="relative py-16 lg:py-22 bg-white border-t border-[#E6F0F8] overflow-hidden"
          >
            {/* Left Floating Vintage Camera + Soft Cloud (xl+) */}
            <motion.div
              style={{ y: cameraDriftY }}
              className="hidden xl:block pointer-events-none absolute left-6 bottom-20 z-10"
              aria-hidden="true"
            >
              <FloatingVintageCamera className="w-24 h-20" />
            </motion.div>

            {/* Right Flying Paper Airplane along Looping Dashed Trail + Music Notes (xl+) */}
            <div className="hidden xl:block pointer-events-none absolute right-4 top-16 z-10" aria-hidden="true">
              <FlyingPaperPlaneTrail variant="loop" />
              <div className="absolute top-44 right-3">
                <FloatingMusicNotes className="w-14 h-16" />
              </div>
            </div>

            <div className="hidden xl:block pointer-events-none absolute right-10 bottom-16 z-10" aria-hidden="true">
              <FloatingChemistryFlask className="w-16 h-20" />
            </div>

            <div className="relative z-20 max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.55, ease: SPRING_EASE }}
                className="text-center max-w-2xl mx-auto mb-10 sm:mb-12 space-y-2"
              >
                <h2 className="font-display text-3xl sm:text-[38px] font-extrabold tracking-tight text-[#1A2E4C]">
                  {isHi ? 'हमारा गतिशील पाठ्यक्रम' : 'Our Dynamic Curriculum'}
                </h2>
                <p className="text-sm sm:text-base text-[#526B84]">
                  {isHi
                    ? 'नर्सरी से कक्षा 8 तक संतुलित विज्ञान, कला, खेल और द्विभाषी शिक्षा'
                    : 'Balanced hands-on discovery from Nursery through Class 8 in Hindi & English.'}
                </p>
              </motion.div>

              {/* 3 Razor-Sharp Full-Bleed Pastel 3D Curriculum Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {curriculumTracks.map((track, idx) => {
                  const isSelected = idx === activeCurriculumIdx;
                  return (
                    <motion.button
                      key={track.id}
                      type="button"
                      onClick={() => setActiveCurriculumIdx(idx)}
                      aria-pressed={isSelected}
                      initial={{ opacity: 0, y: 24 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.2 }}
                      transition={{ duration: 0.55, delay: idx * 0.09, ease: SPRING_EASE }}
                      whileHover={{ y: -6, scale: 1.015 }}
                      whileTap={{ scale: 0.99 }}
                      style={{ backgroundColor: track.bgHex }}
                      className={`group relative text-left rounded-[28px] border overflow-hidden flex flex-col justify-between min-h-[320px] transition-shadow duration-200 ${
                        isSelected
                          ? `${track.borderClass} ring-2 ring-[#1A2E4C]/18 shadow-[0_22px_44px_-16px_rgba(26,46,76,0.22)]`
                          : `${track.borderClass} shadow-[0_10px_28px_-14px_rgba(26,46,76,0.12)] hover:shadow-[0_20px_40px_-14px_rgba(26,46,76,0.18)]`
                      }`}
                    >
                      <div className="px-6 pt-6 pb-2 space-y-1 relative z-10">
                        <h3 className="font-display text-xl font-extrabold text-[#1A2E4C]">
                          {isHi ? track.titleHi : track.titleEn}
                        </h3>
                        <p className="text-xs font-medium text-[#3F5A74] max-w-[28ch]">
                          {isHi ? track.subtitleHi : track.subtitleEn}
                        </p>
                      </div>

                      <div className="relative w-full aspect-[4/3] -mt-2 overflow-hidden">
                        <ResilientImage
                          src={track.imageSrc}
                          alt={track.imageAlt}
                          fallbackTitle={track.titleEn}
                          className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-105 [mask-image:linear-gradient(to_bottom,transparent_0%,black_20%)] [-webkit-mask-image:linear-gradient(to_bottom,transparent_0%,black_20%)]"
                        />
                        {/* Single crisp white circular interactive button at bottom-right */}
                        <span
                          aria-hidden="true"
                          className={`absolute right-4 bottom-4 w-11 h-11 rounded-full bg-white shadow-[0_6px_18px_rgba(26,46,76,0.14)] flex items-center justify-center transition-transform duration-200 group-hover:translate-x-1 ${track.accentTextClass}`}
                        >
                          <ArrowRight className="w-4 h-4" />
                        </span>
                      </div>
                    </motion.button>
                  );
                })}
              </div>

              {/* Animated Pagination Dots */}
              <div className="mt-7 flex items-center justify-center gap-2" role="tablist" aria-label="Curriculum track selector">
                {curriculumTracks.map((track, idx) => {
                  const isCurrent = idx === activeCurriculumIdx;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      role="tab"
                      aria-selected={isCurrent}
                      aria-label={`Select ${track.titleEn}`}
                      onClick={() => setActiveCurriculumIdx(idx)}
                      className="relative h-2.5 flex items-center justify-center focus-visible:outline-none"
                    >
                      <span
                        className={`block h-2.5 rounded-full transition-all duration-300 ${
                          isCurrent ? 'w-8 bg-[#215568]' : 'w-2.5 bg-[#CBD9E6] hover:bg-[#9FB7CC]'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              {/* Active Curriculum Detail Strip + Expandable Transparent Fee Table */}
              <div className="mt-8 bg-[#F6FAFD] border border-[#DFECF6] rounded-[26px] p-6 sm:p-7 space-y-5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeTrack.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.25 }}
                      className="space-y-2 max-w-2xl"
                    >
                      <p className={`text-xs font-bold ${activeTrack.accentTextClass}`}>
                        {isHi ? 'चयनित पाठ्यक्रम विवरण' : 'Selected Program Overview'} · {isHi ? activeTrack.titleHi : activeTrack.titleEn}
                      </p>
                      <p className="text-sm sm:text-[15px] text-[#334E68] leading-relaxed">
                        {isHi ? activeTrack.detailsHi : activeTrack.detailsEn}
                      </p>
                      <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-[#526B84]">
                        {(isHi ? activeTrack.highlightsHi : activeTrack.highlightsEn).map((h, i) => (
                          <span key={h} className="inline-flex items-center gap-2">
                            {i > 0 && <span aria-hidden="true">·</span>}
                            <span>{h}</span>
                          </span>
                        ))}
                      </div>
                    </motion.div>
                  </AnimatePresence>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowFeeTable((v) => !v)}
                      aria-expanded={showFeeTable}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold text-[#1A2E4C] bg-white hover:bg-[#EEF6FC] border border-[#CFE0EE] rounded-full transition-colors whitespace-nowrap min-h-[42px]"
                    >
                      <span>
                        {showFeeTable
                          ? isHi
                            ? 'शुल्क तालिका छिपाएँ'
                            : 'Hide Fee Structure'
                          : isHi
                            ? `सत्र ${state.config.activeSession} शुल्क देखें`
                            : `View ${state.config.activeSession} Fee Structure`}
                      </span>
                    </button>
                  </div>
                </div>

                {showFeeTable && (
                  <div className="bg-white rounded-2xl border border-[#DFECF6] p-4 sm:p-5 overflow-x-auto">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-[#EBF3FA]">
                      <p className="text-xs font-bold text-[#1A2E4C]">
                        {isHi
                          ? `पारदर्शी वार्षिक शुल्क (${state.config.activeSession}) — छात्रवृत्ति व भाई-बहन छूट उपलब्ध`
                          : `Transparent Annual Fee Schedule (${state.config.activeSession}) — Sibling & Foundation Scholarships Available`}
                      </p>
                      <span className="text-[11px] font-semibold text-[#215568]">
                        {isHi ? 'प्रत्येक भुगतान पर क्रमांकित रसीद' : 'Sequential printed & digital receipt'}
                      </span>
                    </div>
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-[#EBF3FA] text-[#526B84]">
                          <th className="py-2 pr-4 font-semibold">{isHi ? 'कक्षा' : 'Class'}</th>
                          <th className="py-2 px-3 font-semibold text-right">{isHi ? 'प्रवेश शुल्क' : 'Admission'}</th>
                          <th className="py-2 px-3 font-semibold text-right">{isHi ? 'वार्षिक ट्यूशन' : 'Annual Tuition'}</th>
                          <th className="py-2 pl-3 font-semibold text-right">{isHi ? 'किस्त योजना' : 'Installment Plan'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F2F7FB]">
                        {state.feeStructures.map((fs) => (
                          <tr key={fs.id}>
                            <td className="py-2.5 pr-4 font-bold text-[#1A2E4C]">{fs.className}</td>
                            <td className="py-2.5 px-3 text-right font-mono-tabular text-[#486581]">
                              {formatINR(fs.admissionFee)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono-tabular font-bold text-[#215568]">
                              {formatINR(fs.tuitionAnnual)}
                            </td>
                            <td className="py-2.5 pl-3 text-right capitalize text-[#526B84]">{fs.installmentPlan}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* =================================================================
              SECTION 2: CAMPUS LIFE & ACTIVITIES (#campus-life) + Floating Props
             ================================================================= */}
          <section
            id="campus-life"
            ref={campusLifeRef}
            className="relative py-16 lg:py-22 bg-gradient-to-b from-[#F4F9FD] to-[#EEF6FC] overflow-hidden"
          >
            {/* Left Floating Pencils & Rotating Soccer Ball (xl+) */}
            <motion.div
              style={{ y: pencilsY }}
              className="hidden xl:block pointer-events-none absolute left-8 top-24 z-10"
              aria-hidden="true"
            >
              <FloatingPencilsPair className="w-16 h-16" />
            </motion.div>
            <div
              className="hidden xl:block pointer-events-none absolute left-8 bottom-12 z-10"
              aria-hidden="true"
            >
              <FloatingSoccerBall className="w-20 h-24" />
            </div>

            {/* Right Floating Ringing Alarm Clock & Bubbling Flask (xl+) */}
            <motion.div
              style={{ y: clockY }}
              className="hidden xl:block pointer-events-none absolute right-8 top-24 z-10"
              aria-hidden="true"
            >
              <FloatingAlarmClock className="w-16 h-16" />
            </motion.div>
            <div className="hidden xl:block pointer-events-none absolute right-10 bottom-12 z-10" aria-hidden="true">
              <FloatingChemistryFlask className="w-14 h-18" />
            </div>

            <div className="relative z-20 max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.55, ease: SPRING_EASE }}
                className="text-center max-w-2xl mx-auto mb-10 sm:mb-12 space-y-2"
              >
                <h2 className="font-display text-3xl sm:text-[38px] font-extrabold tracking-tight text-[#1A2E4C]">
                  {isHi ? 'परिसर जीवन एवं गतिविधियाँ' : 'Campus Life & Activities'}
                </h2>
                <p className="text-sm sm:text-base text-[#526B84]">
                  {isHi
                    ? 'खेल, कला, विज्ञान प्रयोग और सुरक्षित विद्यालय बस सेवा के साथ जीवंत दिनचर्या'
                    : 'Joyful daily clubs, sunlit classrooms, outdoor play, and safe transport across Nagarda.'}
                </p>
              </motion.div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {campusLifeCards.map((card, idx) => (
                  <motion.button
                    key={card.id}
                    type="button"
                    initial={{ opacity: 0, y: 24 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.55, delay: idx * 0.1, ease: SPRING_EASE }}
                    whileHover={{ y: -6 }}
                    onClick={() => {
                      if (card.isVideoTrigger) {
                        setTourOpen(true);
                      } else {
                        setLightboxIndex(card.galleryIdx);
                      }
                    }}
                    className="group text-left bg-white rounded-[26px] border border-[#E2EEF7] shadow-[0_12px_32px_-16px_rgba(26,46,76,0.12)] hover:shadow-[0_22px_42px_-14px_rgba(26,46,76,0.2)] transition-shadow duration-200 overflow-hidden flex flex-col"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#E7F3FB]">
                      <ResilientImage
                        src={card.imageSrc}
                        alt={isHi ? card.titleHi : card.titleEn}
                        fallbackTitle={card.titleEn}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      {card.isVideoTrigger && (
                        <div className="absolute inset-0 bg-[#1A2E4C]/18 group-hover:bg-[#1A2E4C]/28 transition-colors flex items-center justify-center">
                          <span className="animate-bob-gentle w-14 h-14 rounded-full bg-[#1A2E4C]/80 text-white flex items-center justify-center shadow-lg border-2 border-white/80">
                            <Play className="w-6 h-6 fill-white ml-0.5" />
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <h3 className="font-display text-[17px] font-extrabold text-[#1A2E4C]">
                          {isHi ? card.titleHi : card.titleEn}
                        </h3>
                        <p className="text-xs sm:text-[13px] text-[#526B84] leading-relaxed">
                          {isHi ? card.descHi : card.descEn}
                        </p>
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-xs font-bold text-[#215568]">
                          {card.isVideoTrigger
                            ? isHi
                              ? 'वर्चुअल टूर चलाएँ'
                              : 'Play Virtual Tour'
                            : isHi
                              ? 'परिसर फ़ोटो देखें'
                              : 'Explore Campus Photos'}
                        </span>
                        <ChevronRight className="w-4 h-4 text-[#F59E0B] transition-transform group-hover:translate-x-1" />
                      </div>
                    </div>
                  </motion.button>
                ))}
              </div>
            </div>
          </section>

          {/* =================================================================
              SECTION 3: WHAT PARENTS SAY + ABOUT & WELFARE FOUNDATION (#about)
             ================================================================= */}
          <section id="about" className="relative py-16 lg:py-22 bg-white border-y border-[#E6F0F8] overflow-hidden">
            {/* Left Floating Graduation Cap & Drifting Paper Plane + Leaves (xl+) */}
            <div className="hidden xl:block pointer-events-none absolute left-8 top-16 z-10" aria-hidden="true">
              <FloatingGradCap className="w-16 h-14" />
            </div>
            <div className="hidden xl:block pointer-events-none absolute left-10 bottom-44 z-10" aria-hidden="true">
              <FloatingAutumnLeaf className="w-10 h-10" tone="terracotta" />
            </div>

            <div className="relative z-20 max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
              {/* Parent Testimonials Carousel */}
              <div>
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: 0.55, ease: SPRING_EASE }}
                  className="text-center max-w-2xl mx-auto mb-10 space-y-2"
                >
                  <h2 className="font-display text-3xl sm:text-[38px] font-extrabold tracking-tight text-[#1A2E4C]">
                    {isHi ? 'अभिभावक क्या कहते हैं' : 'What Parents Say'}
                  </h2>
                  <p className="text-sm sm:text-base text-[#526B84]">
                    {isHi
                      ? 'नगरदा के परिवारों का भरोसा — पारदर्शी शिक्षा, दैनिक सूचना और स्नेहपूर्ण मार्गदर्शन'
                      : 'Trusted by families across Nagarda for caring teachers, transparent fees, and daily parent updates.'}
                  </p>
                </motion.div>

                <div className="relative flex items-center gap-3 sm:gap-5">
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.94 }}
                    onClick={() => setActiveTestimonialIdx((i) => wrapCarouselIndex(i, -1, testimonials.length))}
                    aria-label="Previous parent testimonial"
                    className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white border border-[#DCE8F2] shadow-sm hover:bg-[#F1F7FC] text-[#1A2E4C] flex items-center justify-center shrink-0 transition-colors"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </motion.button>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5 flex-1 items-stretch">
                    {visibleTestimonials.map((item, idx) => {
                      const isCenter = idx === 1;
                      return (
                        <motion.article
                          key={`${item.id}-${activeTestimonialIdx}-${idx}`}
                          initial={{ opacity: 0.65, scale: isCenter ? 0.96 : 0.94 }}
                          animate={{ opacity: isCenter ? 1 : 0.9, scale: isCenter ? 1.02 : 0.98 }}
                          transition={{ duration: 0.35, ease: SPRING_EASE }}
                          className={`relative rounded-[26px] p-6 border flex flex-col justify-between space-y-4 ${
                            isCenter
                              ? 'bg-white border-[#D6E6F4] shadow-[0_20px_46px_-16px_rgba(26,46,76,0.18)] md:-translate-y-1.5 z-10'
                              : 'bg-[#F8FBFE] border-[#E7F0F8]'
                          }`}
                        >
                          {/* Subtle twinkling golden sparkle stars around active center card (matching video!) */}
                          {isCenter && (
                            <>
                              <span
                                aria-hidden="true"
                                className="animate-twinkle pointer-events-none absolute -top-3 -right-2 text-[#FBBF24]"
                              >
                                <Star className="w-6 h-6 fill-[#FBBF24]" />
                              </span>
                              <span
                                aria-hidden="true"
                                className="animate-twinkle-delay pointer-events-none absolute -bottom-2.5 -left-2 text-[#F59E0B]"
                              >
                                <Star className="w-5 h-5 fill-[#F59E0B]" />
                              </span>
                            </>
                          )}

                          <div className="space-y-4">
                            <div className="flex items-center gap-3">
                              <ParentAvatar3D variant={item.avatarVariant} />
                              <div className="flex items-center gap-0.5 text-[#F59E0B]" aria-label="5 out of 5 stars">
                                {Array.from({ length: 5 }).map((_, starIdx) => (
                                  <Star key={starIdx} className="w-4 h-4 fill-[#F59E0B]" />
                                ))}
                              </div>
                            </div>

                            <div className="space-y-1">
                              <h3 className="font-display text-base font-extrabold text-[#1A2E4C]">
                                {isHi ? item.parentNameHi : item.parentName}
                              </h3>
                              <p className="text-xs font-medium text-[#526B84]">
                                {isHi ? item.roleHi : item.roleEn}
                              </p>
                            </div>

                            <p className="text-sm text-[#334E68] leading-relaxed">
                              “{isHi ? item.quoteHi : item.quoteEn}”
                            </p>
                          </div>

                          <div className="flex items-center justify-center gap-1.5 pt-2" aria-hidden="true">
                            {testimonials.map((tItem, dotIdx) => (
                              <span
                                key={tItem.id}
                                className={`w-2 h-2 rounded-full transition-colors ${
                                  dotIdx === activeTestimonialIdx ? 'bg-[#3A95B4]' : 'bg-[#D3E3EE]'
                                }`}
                              />
                            ))}
                          </div>
                        </motion.article>
                      );
                    })}
                  </div>

                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.94 }}
                    onClick={() => setActiveTestimonialIdx((i) => wrapCarouselIndex(i, 1, testimonials.length))}
                    aria-label="Next parent testimonial"
                    className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white border border-[#DCE8F2] shadow-sm hover:bg-[#F1F7FC] text-[#1A2E4C] flex items-center justify-center shrink-0 transition-colors"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </motion.button>
                </div>
              </div>

              {/* Grounded About + A New Hope Welfare Foundation Proof Bar */}
              <div className="bg-gradient-to-br from-[#F4F9FD] to-[#EBF4FB] border border-[#DCEBF7] rounded-[28px] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-6 space-y-2.5">
                  <p className="text-xs font-bold text-[#215568]">
                    {isHi ? 'ए न्यू होप वेलफ़ेयर फ़ाउंडेशन द्वारा समर्थित' : `Supported by ${state.config.foundationName}`}
                  </p>
                  <h3 className="font-display text-2xl font-extrabold text-[#1A2E4C]">
                    {isHi
                      ? 'नगरदा में समावेशी शिक्षा, छात्रवृत्ति और शून्य-बहिष्कार अभिभावक जुड़ाव'
                      : 'Community-rooted schooling with transparent scholarships & zero parent exclusion.'}
                  </h3>
                  <p className="text-sm text-[#486581] leading-relaxed">
                    {isHi
                      ? 'पात्र परिवारों को 10%–50% छात्रवृत्ति, कॉपी-किताबें और स्कूल बैग मिलते हैं। बिना स्मार्टफ़ोन वाले परिवारों को भी हिन्दी SMS और मुद्रित सूचना समय पर प्राप्त होती है।'
                      : 'Deserving rural students receive 10%–50% tuition support, notebooks, and bags via an isolated welfare ledger, while non-smartphone homes receive Hindi SMS and printed circulars.'}
                  </p>
                </div>

                <div className="lg:col-span-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-white rounded-2xl border border-[#DFECF6] p-4">
                    <p className="text-[11px] font-semibold text-[#526B84]">{isHi ? 'शिक्षा अनुदान' : 'Welfare Grants'}</p>
                    <p className="font-mono-tabular text-base sm:text-lg font-extrabold text-[#1A2E4C] mt-1">
                      {formatINR(foundationSummary.totalGrants)}
                    </p>
                  </div>
                  <div className="bg-white rounded-2xl border border-[#DFECF6] p-4">
                    <p className="text-[11px] font-semibold text-[#526B84]">{isHi ? 'छात्रवृत्ति सहायता' : 'Aid Disbursed'}</p>
                    <p className="font-mono-tabular text-base sm:text-lg font-extrabold text-[#215568] mt-1">
                      {formatINR(foundationSummary.totalAidDisbursed)}
                    </p>
                  </div>
                  <div className="bg-white rounded-2xl border border-[#DFECF6] p-4">
                    <p className="text-[11px] font-semibold text-[#526B84] flex items-center gap-1">
                      <Bus className="w-3.5 h-3.5 text-[#F59E0B]" />
                      <span>{isHi ? 'बस मार्ग' : 'Bus Routes'}</span>
                    </p>
                    <p className="font-mono-tabular text-base sm:text-lg font-extrabold text-[#1A2E4C] mt-1">
                      {foundationSummary.routeCount} {isHi ? 'सक्रिय' : 'Active'}
                    </p>
                  </div>
                  <div className="bg-white rounded-2xl border border-[#DFECF6] p-4">
                    <p className="text-[11px] font-semibold text-[#526B84] flex items-center gap-1">
                      <BookOpen className="w-3.5 h-3.5 text-[#F25C38]" />
                      <span>{isHi ? 'पुस्तकालय' : 'Library'}</span>
                    </p>
                    <p className="font-mono-tabular text-base sm:text-lg font-extrabold text-[#1A2E4C] mt-1">
                      {foundationSummary.totalBooks}+
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* =================================================================
              SECTION 4: UPCOMING EVENTS & NEWS + CRISP 3D SCHOLAR OWL (#events)
             ================================================================= */}
          <section
            id="events"
            ref={eventsRef}
            className="relative overflow-hidden py-16 lg:py-22 bg-gradient-to-b from-[#F4F9FD] via-[#F0F7FC] to-[#F4F9FD]"
          >
            {/* Left Actively Flying White Paper Plane + Autumn Leaves along wind curves (xl+) */}
            <div className="hidden xl:block pointer-events-none absolute left-2 top-20 z-10" aria-hidden="true">
              <FlyingPaperPlaneTrail variant="swoopRight" />
              <div className="mt-4 ml-6">
                <FloatingAutumnLeaf className="w-11 h-11" tone="amber" />
              </div>
              <div className="mt-10 ml-14">
                <FloatingAutumnLeaf className="w-9 h-9" tone="terracotta" />
              </div>
            </div>

            {/* Right Actively Flying Golden Paper Plane + Autumn Leaf above Owl (xl+) */}
            <div className="hidden xl:block pointer-events-none absolute right-2 top-16 z-10" aria-hidden="true">
              <FlyingPaperPlaneTrail variant="swoopLeft" gold />
              <div className="mt-2 ml-20">
                <FloatingAutumnLeaf className="w-10 h-10" tone="amber" />
              </div>
            </div>

            <div className="relative max-w-[1180px] mx-auto px-4 sm:px-6 lg:px-8">
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.55, ease: SPRING_EASE }}
                className="text-center max-w-2xl mx-auto mb-12 space-y-2"
              >
                <h2 className="font-display text-3xl sm:text-[38px] font-extrabold tracking-tight text-[#1A2E4C]">
                  {isHi ? 'आगामी कार्यक्रम एवं समाचार' : 'Upcoming Events & News'}
                </h2>
                <p className="text-sm sm:text-base text-[#526B84]">
                  {isHi
                    ? 'विद्यालय कैलेंडर के प्रमुख उत्सव एवं प्रधानाचार्य द्वारा जारी नवीनतम परिपत्र'
                    : 'Mark your family calendar for upcoming school showcases and live printable circulars.'}
                </p>
              </motion.div>

              {/* Staggered Timeline + Crisp 4K 3D Scholar Owl Mascot on Stacked Books */}
              <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
                <div className="lg:col-span-9 relative">
                  {/* Vertical Timeline Spine on md+ */}
                  <div
                    className="hidden md:block absolute left-1/2 top-4 bottom-4 w-px bg-[#C9DCEB] -translate-x-1/2"
                    aria-hidden="true"
                  />

                  <div className="space-y-6">
                    {upcomingEvents.map((evt, idx) => {
                      const offsetClass =
                        evt.align === 'left'
                          ? 'md:mr-auto md:w-[70%]'
                          : evt.align === 'center'
                            ? 'md:mx-auto md:w-[78%]'
                            : 'md:ml-auto md:w-[70%]';
                      const initialX = evt.align === 'left' ? -28 : evt.align === 'right' ? 28 : 0;

                      return (
                        <div key={evt.id} className="relative flex items-center">
                          {/* Center timeline node */}
                          <span
                            aria-hidden="true"
                            className={`hidden md:block absolute left-1/2 -translate-x-1/2 w-4 h-4 rounded-full border-4 border-white shadow-sm z-10 ${evt.dotColor}`}
                          />

                          <motion.article
                            initial={{ opacity: 0, x: initialX, y: 14 }}
                            whileInView={{ opacity: 1, x: 0, y: 0 }}
                            viewport={{ once: true, amount: 0.25 }}
                            transition={{ duration: 0.55, delay: idx * 0.1, ease: SPRING_EASE }}
                            whileHover={{ y: -3 }}
                            className={`relative z-20 w-full ${offsetClass} bg-white/98 rounded-[26px] border border-[#E2EEF7] shadow-[0_14px_34px_-14px_rgba(26,46,76,0.14)] p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-5`}
                          >
                            <div className="w-28 h-24 sm:w-32 sm:h-24 shrink-0 flex items-center justify-center">
                              {evt.iconKind === 'atom' && <AnimatedScienceAtom className="w-24 h-24" />}
                              {evt.iconKind === 'music' && <AnimatedPianoViolin className="w-32 h-24" />}
                              {evt.iconKind === 'sports' && <AnimatedSportsSneaker className="w-28 h-24" />}
                            </div>
                            <div className="space-y-1 text-center sm:text-left">
                              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs font-bold text-[#F25C38]">
                                <span>{isHi ? evt.dateHi : evt.dateEn}</span>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#215568]">{isHi ? 'नगरदा परिसर' : 'Nagarda Campus'}</span>
                              </div>
                              <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#1A2E4C]">
                                {isHi ? evt.titleHi : evt.titleEn}
                              </h3>
                              <p className="text-xs sm:text-sm text-[#526B84] leading-relaxed">
                                {isHi ? evt.descHi : evt.descEn}
                              </p>
                            </div>
                          </motion.article>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Perched Razor-Sharp 3D Scholar Owl Mascot on Stacked Books (100% True Alpha Transparent PNG!) */}
                <motion.div
                  style={{ y: owlFloatY }}
                  className="lg:col-span-3 flex justify-center lg:justify-end"
                >
                  <div className="w-48 sm:w-56 lg:w-full max-w-[265px] animate-float-slow">
                    <ResilientImage
                      src={mascotOwlScholarImg}
                      alt="Friendly 3D owl mascot wearing round spectacles and graduation cap perched on stacked hardcover books"
                      fallbackTitle="Aarav School Scholar Owl"
                      className="w-full h-auto select-none"
                    />
                  </div>
                </motion.div>
              </div>

              {/* Live Printable School Notice Board from School OS */}
              {state.notices.length > 0 && (
                <div className="mt-12 pt-10 border-t border-[#DAE9F5] space-y-5">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-[#215568]">
                        {isHi ? 'सक्रिय विद्यालय सूचना पट्ट' : 'Live School Notice Board'}
                      </p>
                      <h3 className="font-display text-xl sm:text-2xl font-extrabold text-[#1A2E4C]">
                        {isHi ? 'नवीनतम परिपत्र (प्रिंट के लिए उपलब्ध)' : 'Latest Official Circulars'}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => onEnterWorkspace('parent_portal')}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#215568] hover:text-[#F25C38]"
                    >
                      <span>{isHi ? 'अभिभावक पोर्टल में सभी सूचनाएँ देखें' : 'All circulars in Parent Portal'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {state.notices.map((notice) => (
                      <article
                        key={notice.id}
                        className="bg-white rounded-2xl border border-[#DFECF6] p-5 flex flex-col justify-between space-y-3"
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#526B84]">
                            <div className="flex items-center gap-2">
                              <span className="font-mono-tabular font-semibold">{notice.publishedAt}</span>
                              <span aria-hidden="true">·</span>
                              <span className="capitalize">{notice.audience}</span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={
                                  notice.priority === 'emergency'
                                    ? 'font-bold text-red-700'
                                    : 'font-semibold text-[#215568]'
                                }
                              >
                                {notice.priority === 'important'
                                  ? isHi
                                    ? 'महत्वपूर्ण सूचना'
                                    : 'Important Notice'
                                  : notice.priority === 'emergency'
                                    ? isHi
                                      ? 'आपातकालीन सूचना'
                                      : 'Emergency Alert'
                                    : isHi
                                      ? 'परिपत्र'
                                      : 'Circular'}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => onPrint({ type: 'notice', notice })}
                              className="inline-flex items-center gap-1 text-xs font-bold text-[#215568] hover:text-[#F25C38] whitespace-nowrap shrink-0"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>{isHi ? 'प्रिंट करें' : 'Print Circular'}</span>
                            </button>
                          </div>

                          <h4 className="font-display text-base font-extrabold text-[#1A2E4C]">
                            {isHi && notice.titleHi ? notice.titleHi : notice.titleEn}
                          </h4>
                          <p className="text-xs sm:text-sm text-[#486581] leading-relaxed">
                            {isHi && notice.bodyHi ? notice.bodyHi : notice.bodyEn}
                          </p>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* =================================================================
              SECTION 5: ADMISSIONS ENQUIRY & DIGITAL SCHOOL WORKSPACES
             ================================================================= */}
          <LandingAdmissionsAndPortals store={store} isHi={isHi} onEnterWorkspace={onEnterWorkspace} />
        </main>

        {/* =================================================================
            DEEP TEAL-SLATE ILLUSTRATED FOOTER (#215568 — Exact Video Match!)
           ================================================================= */}
        <footer id="contact" className="relative overflow-hidden bg-[#215568] text-[#DCEEF5]">
          {/* Decorative Left Floating Torus Rings (xl+) */}
          <div className="hidden xl:block pointer-events-none absolute left-3 top-14 opacity-90" aria-hidden="true">
            <FloatingFooterRings className="w-16 h-24" />
          </div>

          <div className="relative z-10 max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-8">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-10 items-start">
              {/* Col 1: Brand Crest, School Description & Contact */}
              <div className="md:col-span-4 space-y-4">
                <div className="flex items-center gap-3">
                  <AaravSunriseCrest className="w-11 h-10 shrink-0" light />
                  <div className="leading-[1.1]">
                    <p className="font-display text-base font-extrabold tracking-tight text-white">
                      {isHi ? 'आरव नेशनल' : 'AARAV PUBLIC'}
                    </p>
                    <p className="font-display text-base font-extrabold tracking-tight text-white">
                      {isHi ? 'पब्लिक स्कूल' : 'SCHOOL'}
                    </p>
                  </div>
                </div>

                <p className="text-xs sm:text-[13px] text-[#C8E1EB] leading-relaxed max-w-xs">
                  {isHi
                    ? 'नगरदा, छत्तीसगढ़ में ए न्यू होप वेलफ़ेयर फ़ाउंडेशन के सहयोग से नर्सरी से कक्षा 8 तक आधुनिक, सुरक्षित और मूल्य-आधारित शिक्षा।'
                    : 'Nurturing curious, confident learners from Nursery to Class 8 in Nagarda, Chhattisgarh, in partnership with A New Hope Welfare Foundation.'}
                </p>

                <div className="space-y-2 pt-1 text-xs text-[#DCEEF5]">
                  <p className="flex items-start gap-2">
                    <MapPin className="w-3.5 h-3.5 text-[#FBBF24] shrink-0 mt-0.5" />
                    <span>{isHi ? state.config.locationHi : state.config.location}</span>
                  </p>
                  <p className="flex items-center gap-2 font-mono-tabular">
                    <Phone className="w-3.5 h-3.5 text-[#FBBF24] shrink-0" />
                    <span>{state.config.phone.replace(' (Confirm in Settings)', '')}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-[#FBBF24] shrink-0" />
                    <span>{state.config.email}</span>
                  </p>
                </div>
              </div>

              {/* Col 2: Quick Links */}
              <div className="md:col-span-2 space-y-3 text-xs sm:text-[13px]">
                <h3 className="font-display text-sm font-extrabold text-white">
                  {isHi ? 'त्वरित लिंक' : 'Quick Links'}
                </h3>
                <ul className="space-y-2 text-[#C8E1EB]">
                  <li>
                    <a href="#about" className="hover:text-[#FBBF24] transition-colors">
                      {isHi ? 'हमारे बारे में' : 'About Us'}
                    </a>
                  </li>
                  <li>
                    <a href="#academics" className="hover:text-[#FBBF24] transition-colors">
                      {isHi ? 'पाठ्यक्रम' : 'Academics'}
                    </a>
                  </li>
                  <li>
                    <a href="#admissions" className="hover:text-[#FBBF24] transition-colors">
                      {isHi ? 'प्रवेश प्रक्रिया' : 'Admissions'}
                    </a>
                  </li>
                  <li>
                    <a href="#campus-life" className="hover:text-[#FBBF24] transition-colors">
                      {isHi ? 'परिसर जीवन' : 'Campus Life'}
                    </a>
                  </li>
                  <li>
                    <a href="#events" className="hover:text-[#FBBF24] transition-colors">
                      {isHi ? 'कार्यक्रम एवं समाचार' : 'Events & News'}
                    </a>
                  </li>
                </ul>
              </div>

              {/* Col 3: Resources & Portals */}
              <div className="md:col-span-2 space-y-3 text-xs sm:text-[13px]">
                <h3 className="font-display text-sm font-extrabold text-white">
                  {isHi ? 'संसाधन' : 'Resources'}
                </h3>
                <ul className="space-y-2 text-[#C8E1EB]">
                  <li>
                    <button
                      type="button"
                      onClick={() => onEnterWorkspace('parent_portal')}
                      className="hover:text-[#FBBF24] transition-colors text-left"
                    >
                      {isHi ? 'अभिभावक पोर्टल' : 'Parent Portal'}
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onEnterWorkspace('dashboard')}
                      className="hover:text-[#FBBF24] transition-colors text-left"
                    >
                      {isHi ? 'स्कूल ऑपरेटिंग सिस्टम' : 'School Admin OS'}
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        setShowFeeTable(true);
                        document.getElementById('academics')?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="hover:text-[#FBBF24] transition-colors text-left"
                    >
                      {isHi ? 'शुल्क तालिका' : 'Fee Structure'}
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => setTourOpen(true)}
                      className="hover:text-[#FBBF24] transition-colors text-left"
                    >
                      {isHi ? 'वर्चुअल कैंपस टूर' : 'Virtual Campus Tour'}
                    </button>
                  </li>
                </ul>
              </div>

              {/* Col 4: Sign Up Newsletter + Animated Golden Envelope + Waving Robot & Orange Cat */}
              <div className="md:col-span-4 space-y-3">
                <div className="relative space-y-2">
                  <div className="flex items-end justify-between gap-2">
                    <h3 className="font-display text-sm font-extrabold text-white">
                      {isHi ? 'विद्यालय न्यूज़लेटर से जुड़ें' : 'Sign up Newsletter'}
                    </h3>
                    <AnimatedGoldenEnvelope className="w-20 h-16 -mb-3 shrink-0" />
                  </div>

                  <p className="text-xs text-[#C8E1EB]">
                    {isHi
                      ? 'प्रवेश तिथियाँ, कार्यक्रम और विद्यालय समाचार सीधे अपने ईमेल पर प्राप्त करें।'
                      : 'Receive admission dates, seasonal events, and campus news directly in your inbox.'}
                  </p>

                  {newsletterSubscribed ? (
                    <div
                      data-testid="newsletter-confirmation"
                      className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-[#184353] border border-[#347086] text-xs font-semibold text-[#D6F5E3]"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0" />
                      <span>
                        {isHi
                          ? `${newsletterSubscribed} को सफलतापूर्वक जोड़ा गया!`
                          : `Subscribed ${newsletterSubscribed} for Aarav Public School updates!`}
                      </span>
                    </div>
                  ) : (
                    <form onSubmit={handleNewsletterSubmit} noValidate className="space-y-2">
                      <div className="flex items-center bg-white rounded-full p-1 shadow-md">
                        <label htmlFor="newsletter-email" className="sr-only">
                          {isHi ? 'ईमेल पता' : 'Email address'}
                        </label>
                        <input
                          id="newsletter-email"
                          type="email"
                          value={newsletterEmail}
                          onChange={(e) => setNewsletterEmail(e.target.value)}
                          placeholder={isHi ? 'अपना ईमेल पता लिखें...' : 'Enter your email address...'}
                          className="flex-1 min-w-0 px-3.5 py-2 text-xs sm:text-sm text-[#1A2E4C] placeholder:text-[#7E96AC] bg-transparent focus:outline-none"
                          required
                        />
                        <button
                          type="submit"
                          aria-label={isHi ? 'न्यूज़लेटर सदस्यता लें' : 'Subscribe to newsletter'}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold text-white bg-gradient-to-b from-[#F8AA1E] to-[#EC940E] hover:from-[#F9B432] hover:to-[#DF8807] rounded-full transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{isHi ? 'जुड़ें' : 'Join'}</span>
                        </button>
                      </div>
                      {newsletterError && (
                        <p role="alert" className="text-xs font-semibold text-[#FDE68A] pl-2">
                          {newsletterError}
                        </p>
                      )}
                    </form>
                  )}
                </div>

                {/* 100% Alpha-Transparent Animated 3D Waving Robot & Swaying Orange Cat! */}
                <div className="relative flex items-end justify-center sm:justify-end gap-5 pt-2">
                  {/* Subtle shimmering golden star trail between envelope and robot */}
                  <div
                    aria-hidden="true"
                    className="animate-twinkle pointer-events-none absolute -top-2 right-16 flex items-center gap-2 text-[#FDE047]"
                  >
                    <Sparkles className="w-4 h-4" />
                    <Sparkles className="w-3 h-3 mt-3" />
                  </div>
                  <AnimatedFooterRobot className="w-24 sm:w-28 h-28 sm:h-32 shrink-0" />
                  <AnimatedFooterCat className="w-24 sm:w-28 h-20 sm:h-24 shrink-0" />
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Copyright Bar (#173F4E) */}
          <div className="bg-[#173F4E] border-t border-white/10">
            <div className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-3 text-[11px] sm:text-xs text-[#A9CBD8]">
              <span>
                © {new Date().getFullYear()} {state.config.schoolName} · {state.config.location}
              </span>
              <span>{state.config.foundationName}</span>
            </div>
          </div>
        </footer>

        {/* Interactive Virtual Campus Tour Modal (Video + Photo Chapters) */}
        <VirtualTourModal
          open={tourOpen}
          isHi={isHi}
          galleryItems={galleryItems}
          onClose={() => setTourOpen(false)}
          onJumpToAdmissions={() => {
            setTourOpen(false);
            document.getElementById('admissions')?.scrollIntoView({ behavior: 'smooth' });
          }}
        />

        {/* Campus Gallery Lightbox Modal */}
        <GalleryLightboxModal
          items={galleryItems}
          activeIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onNavigate={(nextIdx) => setLightboxIndex(nextIdx)}
        />
      </div>
    </MotionConfig>
  );
}
