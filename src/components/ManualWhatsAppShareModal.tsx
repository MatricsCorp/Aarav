import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Info,
  Printer,
  Share2,
  X,
} from 'lucide-react';
import {
  buildWhatsAppShareUrl,
  validateIndianWhatsappPhone,
} from '../core/manualShareEngine';
import type { SchoolStore } from '../state/useSchoolStore';
import type { Language, ManualShareCategory } from '../types/school';

export interface ManualShareDraft {
  category: ManualShareCategory;
  title: string;
  subtitle: string;
  targetClasses: string[];
  targetScope: 'class_group_or_manual' | 'individual_parent';
  recipientSummary: string;
  recipientPhone?: string;
  recipientCountEstimate: number;
  whatsappAvailableCount: number;
  missingOrInvalidCount: number;
  sourceEntityId?: string;
  messageEn: string;
  messageHi: string;
  defaultLanguage?: Language;
  onPrintPdf?: () => void;
  printButtonLabel?: string;
}

interface Props {
  draft: ManualShareDraft | null;
  store: SchoolStore;
  onClose: () => void;
}

async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', 'true');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export function ManualWhatsAppShareModal({ draft, store, onClose }: Props) {
  const [lang, setLang] = useState<Language>(draft?.defaultLanguage ?? store.language);
  const [messageText, setMessageText] = useState('');
  const [copied, setCopied] = useState(false);
  const [markedSharedAt, setMarkedSharedAt] = useState<string | null>(null);

  useEffect(() => {
    if (!draft) return;
    const initialLang = draft.defaultLanguage ?? store.language;
    setLang(initialLang);
    setMessageText(initialLang === 'hi' ? draft.messageHi : draft.messageEn);
    setCopied(false);
    setMarkedSharedAt(null);
  }, [draft, store.language]);

  if (!draft) return null;

  const phoneCheck = draft.recipientPhone ? validateIndianWhatsappPhone(draft.recipientPhone) : null;
  const waUrl = buildWhatsAppShareUrl(
    messageText,
    draft.targetScope === 'individual_parent' ? draft.recipientPhone : undefined
  );

  const handleLanguageChange = (nextLang: Language) => {
    setLang(nextLang);
    setMessageText(nextLang === 'hi' ? draft.messageHi : draft.messageEn);
  };

  const handleCopy = async () => {
    const ok = await copyTextSafely(messageText);
    if (ok) {
      setCopied(true);
      store.notify('info', 'Message copied to clipboard. Paste in WhatsApp if needed.');
      window.setTimeout(() => setCopied(false), 2500);
    } else {
      store.notify('error', 'Could not copy automatically. Please select and copy the message text.');
    }
  };

  const handleMarkShared = () => {
    const entry = store.recordManualShareLog({
      category: draft.category,
      title: draft.title,
      targetClasses: draft.targetClasses,
      targetScope: draft.targetScope,
      recipientSummary: draft.recipientSummary,
      recipientCountEstimate: draft.recipientCountEstimate,
      whatsappAvailableCount: draft.whatsappAvailableCount,
      missingOrInvalidCount: draft.missingOrInvalidCount,
      language: lang,
      messagePreview: messageText.slice(0, 220),
      sourceEntityId: draft.sourceEntityId,
    });
    setMarkedSharedAt(entry.sharedAt);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-wa-share-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Share2 className="w-4 h-4 text-emerald-700" />
              <h3 id="manual-wa-share-title" className="text-base font-bold text-slate-900">
                {draft.title}
              </h3>
              <span className="text-[11px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                {markedSharedAt ? 'Marked Shared' : 'Ready · ₹0 API Fee'}
              </span>
            </div>
            <p className="text-xs text-slate-500">{draft.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close manual WhatsApp share dialog"
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Recipient Context Strip */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <p className="font-semibold text-slate-900">Target: {draft.recipientSummary}</p>
              <p className="text-slate-600 mt-0.5">
                {draft.targetScope === 'individual_parent'
                  ? phoneCheck?.valid
                    ? `Direct WhatsApp chat link ready for +91 ${phoneCheck.localTenDigits}.`
                    : 'Parent WhatsApp number missing or unavailable — WhatsApp will open for manual contact selection, or use Print/SMS.'
                  : `WhatsApp available: ${draft.whatsappAvailableCount} of ${draft.recipientCountEstimate} families${
                      draft.missingOrInvalidCount > 0
                        ? ` · ${draft.missingOrInvalidCount} offline/missing (follow up via diary/print/SMS)`
                        : ''
                    }.`}
              </p>
            </div>
            <div className="inline-flex items-center p-0.5 bg-slate-200/80 rounded-md">
              <button
                type="button"
                onClick={() => handleLanguageChange('en')}
                className={`px-2.5 py-1 text-xs font-medium rounded ${
                  lang === 'en' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange('hi')}
                className={`px-2.5 py-1 text-xs font-medium rounded ${
                  lang === 'hi' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                हिन्दी
              </button>
            </div>
          </div>

          {/* Editable Preview */}
          <div className="space-y-1.5">
            <label htmlFor="manual-wa-preview" className="block text-xs font-semibold text-slate-700">
              Message Preview (editable before opening WhatsApp)
            </label>
            <textarea
              id="manual-wa-preview"
              rows={7}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm text-slate-800 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700 font-sans leading-relaxed"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied Message' : 'Copy Message'}
            </button>

            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
            >
              <ExternalLink className="w-4 h-4" />
              Share via WhatsApp
            </a>

            {draft.onPrintPdf && (
              <button
                type="button"
                onClick={draft.onPrintPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#1557C0] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg"
              >
                <Printer className="w-4 h-4" />
                {draft.printButtonLabel || 'Generate Printable PDF'}
              </button>
            )}

            <button
              type="button"
              onClick={handleMarkShared}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[#1557C0] hover:bg-[#10459E] rounded-lg ml-auto"
            >
              <CheckCircle2 className="w-4 h-4" />
              {markedSharedAt ? 'Logged Again' : 'Mark as Shared'}
            </button>
          </div>

          {markedSharedAt && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5 text-xs text-emerald-900 flex items-center justify-between gap-2">
              <span>
                Recorded by <strong>{store.actorName}</strong> on{' '}
                <span className="font-mono-tabular">
                  {new Date(markedSharedAt).toLocaleString('en-IN', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </span>
                .
              </span>
              <span className="font-semibold">₹0 API Cost</span>
            </div>
          )}

          {/* Honest Operational & Privacy Note */}
          <div className="bg-amber-50/70 border border-amber-200/80 rounded-lg px-3.5 py-2.5 text-[11px] text-amber-950 flex items-start gap-2">
            <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>Manual WhatsApp Workflow:</strong> Clicking <em>Share via WhatsApp</em> opens your school WhatsApp app with this text pre-filled — the school system does <strong>not</strong> auto-send messages. Select your Class Parent Group or contact, press Send in WhatsApp, then return and click <em>Mark as Shared</em>. Delivery/read receipts are not tracked for manual shares.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
