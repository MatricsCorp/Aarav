import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { Language } from '../types/school';

interface Props {
  language: Language;
  compact?: boolean;
}

export function PWAInstallButton({ language, compact = false }: Props) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 ${
          compact ? 'px-2.5 py-1.5 text-xs font-medium min-h-[36px]' : 'px-3 py-2 text-xs font-semibold min-h-[40px]'
        }`}
      >
        <Download className="w-3.5 h-3.5 text-[#1557C0]" />
        <span>{language === 'hi' ? 'होम स्क्रीन पर जोड़ें' : 'Add to Home Screen'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <Smartphone className="w-3.5 h-3.5 text-[#1557C0]" />
          <span>{language === 'hi' ? 'iPhone पर जोड़ें' : 'Add on iOS'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-900">
                  {language === 'hi' ? 'होम स्क्रीन शॉर्टकट (वैकल्पिक)' : 'Optional Home Screen Shortcut'}
                </h3>
                <button
                  type="button"
                  aria-label="Close iOS install instructions"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {language === 'hi'
                  ? 'अभिभावक पोर्टल बिना ऐप इंस्टॉल किए सीधे ब्राउज़र में चलता है। आसान पहुँच के लिए Safari में Share दबाएँ और "Add to Home Screen" चुनें।'
                  : 'The Parent Portal works directly in your browser without installing any app. For faster access, tap Share in Safari and select "Add to Home Screen".'}
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2 text-xs font-semibold text-white bg-[#1557C0] rounded-lg hover:bg-[#10459E]"
              >
                {language === 'hi' ? 'बंद करें' : 'Close'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
