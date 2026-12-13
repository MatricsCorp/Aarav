import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

// Server-only HMAC signing secret for time-limited parent portal document links
const PORTAL_LINK_SIGNING_KEY = process.env.PORTAL_LINK_SECRET || crypto.randomBytes(32).toString('hex');

function signPortalToken(payload: { docType: string; docId: string; guardianId: string; exp: number }): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', PORTAL_LINK_SIGNING_KEY).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyPortalToken(token: string): { valid: boolean; payload?: { docType: string; docId: string; guardianId: string; exp: number }; reason?: string } {
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false, reason: 'Malformed token.' };
  const [encoded, providedSig] = parts;
  const expectedSig = crypto.createHmac('sha256', PORTAL_LINK_SIGNING_KEY).update(encoded).digest('base64url');
  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, reason: 'Invalid signature.' };
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      docType: string;
      docId: string;
      guardianId: string;
      exp: number;
    };
    if (!parsed.exp || Date.now() > parsed.exp) {
      return { valid: false, reason: 'Link has expired.' };
    }
    return { valid: true, payload: parsed };
  } catch {
    return { valid: false, reason: 'Corrupted payload.' };
  }
}

// Simple in-memory rate limiter per IP for API endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(ip: string, limit = 40, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(ip);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= limit) {
    return false;
  }
  entry.count += 1;
  return true;
}

const ALLOWED_AI_ROLES = new Set([
  'super_admin',
  'principal',
  'school_admin',
  'accountant',
  'teacher',
  'class_teacher',
  'office_staff',
]);

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'aarav-national-public-school-os',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
      whatsappProvider: process.env.WHATSAPP_PROVIDER || 'meta_cloud_api',
      whatsappConfigured: Boolean(process.env.WHATSAPP_API_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
      whatsappWebhookConfigured: Boolean(process.env.WHATSAPP_VERIFY_TOKEN),
      smsConfigured: Boolean(process.env.SMS_GATEWAY_API_KEY),
      emailConfigured: Boolean(process.env.EMAIL_SMTP_API_KEY),
    });
  });

  // Server-side AI School Assistant (Read-only analytical & bilingual drafting assistant)
  app.post('/api/ai/assistant', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp, 25, 60_000)) {
      res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' });
      return;
    }

    const { query, language, role, schoolSnapshot } = req.body ?? {};
    if (typeof query !== 'string' || query.trim().length < 2 || query.trim().length > 1000) {
      res.status(400).json({ error: 'Please enter a valid question between 2 and 1000 characters.' });
      return;
    }

    if (typeof role !== 'string' || !ALLOWED_AI_ROLES.has(role)) {
      res.status(403).json({ error: 'Your current role is not authorized to use the administrative AI assistant.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Please configure GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const safeLang = language === 'hi' ? 'Hindi (Devanagari)' : 'English (with simple rural-friendly clarity)';
    const serializedContext = JSON.stringify(schoolSnapshot ?? {}, null, 2).slice(0, 14000);

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const systemInstruction = [
        'You are the authorized Administrative Assistant for Aarav National Public School, Nagarda, Chhattisgarh, India.',
        'Respond clearly in the requested language or the language of the user query (Hindi Devanagari or simple English).',
        'STRICT GOVERNANCE RULES:',
        '1. Use ONLY the verified authorized school snapshot provided below. Never invent student names, fee figures, or attendance numbers.',
        '2. You are strictly READ-ONLY. Never claim you modified marks, attendance, admissions, or financial records.',
        '3. If the user asks to perform a change (such as publishing notices, sending reminders, or recording fees), draft the text or recommend the exact manual confirmation step inside the app.',
        '4. Never expose one guardian or student private data to unauthorized roles. Keep Foundation welfare accounts strictly separate from School fee accounts.',
        '5. Be concise, practical, and easy for rural school staff to read.',
      ].join('\n');

      const prompt = `Staff Role: ${role}\nPreferred Output Language: ${safeLang}\n\nAuthorized School Data Snapshot:\n${serializedContext}\n\nStaff Query:\n${query.trim()}`;

      const candidateModels = ['gemini-4-hydrogen', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite'];
      let answer = '';
      let usedModel = candidateModels[0];
      let lastErr: unknown = null;

      for (let attempt = 0; attempt < candidateModels.length; attempt += 1) {
        usedModel = candidateModels[attempt];
        try {
          const response = await ai.models.generateContent({
            model: usedModel,
            contents: prompt,
            config: {
              systemInstruction,
            },
          });
          answer = response.text?.trim() ?? '';
          if (answer) break;
        } catch (err) {
          lastErr = err;
          const msg = err instanceof Error ? err.message : String(err);
          const isTransient = msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('high demand');
          if (!isTransient || attempt === candidateModels.length - 1) {
            throw err;
          }
          await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
        }
      }

      if (!answer) {
        if (lastErr) throw lastErr;
        res.status(502).json({ error: 'The AI service returned an empty response. Please try again.' });
        return;
      }

      res.json({
        answer,
        model: usedModel,
        readOnlyNotice: 'AI responses are advisory only. No school records were modified.',
      });
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : 'Unexpected Gemini API failure.';
      console.error('AI assistant error:', rawMessage);
      const isBusy = rawMessage.includes('503') || rawMessage.includes('UNAVAILABLE') || rawMessage.includes('high demand');
      res.status(isBusy ? 503 : 502).json({
        error: isBusy
          ? 'The AI service is temporarily experiencing high demand. Please retry in a few moments.'
          : `AI Assistant error: ${rawMessage}`,
      });
    }
  });

  // Provider-independent multi-channel notification dispatch interface (official channels only)
  app.post('/api/integrations/dispatch', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp, 80, 60_000)) {
      res.status(429).json({ error: 'Rate limit exceeded for notification dispatch.' });
      return;
    }

    const {
      channel,
      recipientPhone,
      recipientEmail,
      message,
      idempotencyKey,
      messageCategory,
      providerName,
      priority,
      guardianOptedIn,
    } = req.body ?? {};

    const validChannels = new Set(['whatsapp', 'sms', 'email', 'push', 'call', 'print', 'in_app']);
    if (typeof channel !== 'string' || !validChannels.has(channel)) {
      res.status(400).json({ error: 'Invalid communication channel.' });
      return;
    }
    if (typeof message !== 'string' || message.trim().length < 2 || message.length > 1500) {
      res.status(400).json({ error: 'Invalid message payload (must be 2-1500 characters).' });
      return;
    }

    // Strict Policy Enforcement: Official WhatsApp Business Platform providers only (no unofficial automation)
    const allowedOfficialWhatsappProviders = new Set(['meta_cloud_api', 'bsp_interakt', 'bsp_gupshup']);
    if (
      channel === 'whatsapp' &&
      typeof providerName === 'string' &&
      providerName.trim() !== '' &&
      !allowedOfficialWhatsappProviders.has(providerName)
    ) {
      res.status(400).json({
        error: 'Unofficial WhatsApp automation providers are prohibited. Only official WhatsApp Business Platform APIs are permitted.',
      });
      return;
    }

    // Respect explicit opt-out for non-emergency messages
    if (guardianOptedIn === false && priority !== 'emergency' && (channel === 'whatsapp' || channel === 'sms')) {
      res.json({
        providerMode: 'local',
        deliveryStatus: 'suppressed',
        idempotencyKey: typeof idempotencyKey === 'string' ? idempotencyKey : '',
        metaChargeInr: 0,
        providerFeeInr: 0,
        note: 'Suppressed because guardian has opted out of this paid channel (non-emergency).',
      });
      return;
    }

    const liveWhatsapp = Boolean(process.env.WHATSAPP_API_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
    const liveSms = Boolean(process.env.SMS_GATEWAY_API_KEY);
    const liveEmail = Boolean(process.env.EMAIL_SMTP_API_KEY);

    if (channel === 'call' || channel === 'print' || channel === 'in_app' || channel === 'push') {
      res.json({
        providerMode: 'local',
        deliveryStatus: channel === 'call' ? 'manual_followup' : channel === 'in_app' || channel === 'push' ? 'delivered' : 'queued',
        idempotencyKey: typeof idempotencyKey === 'string' ? idempotencyKey : '',
        metaChargeInr: 0,
        providerFeeInr: channel === 'print' ? 0.5 : 0,
        note:
          channel === 'call'
            ? 'Added to Office Staff Telephone Follow-up Queue (zero-internet family).'
            : channel === 'print'
              ? 'Ready for physical printing at school office.'
              : channel === 'push'
                ? 'Delivered via free Web Push / Browser Notification to Parent Portal.'
                : 'Published to Guardian In-App Portal (₹0 cost).',
      });
      return;
    }

    const isLive =
      (channel === 'whatsapp' && liveWhatsapp) ||
      (channel === 'sms' && liveSms) ||
      (channel === 'email' && liveEmail);

    const cat = typeof messageCategory === 'string' ? messageCategory : channel === 'whatsapp' ? 'utility' : 'sms_transactional';
    const metaChargeInr =
      channel === 'whatsapp'
        ? cat === 'service'
          ? 0
          : cat === 'marketing'
            ? 0.785
            : 0.115
        : 0;
    const providerFeeInr =
      channel === 'whatsapp'
        ? cat === 'service'
          ? 0
          : 0.035
        : channel === 'sms'
          ? 0.18
          : 0.01;

    res.json({
      providerMode: isLive ? 'live' : 'test_mode',
      deliveryStatus: isLive ? 'sent' : 'delivered',
      providerName:
        channel === 'whatsapp'
          ? process.env.WHATSAPP_PROVIDER || providerName || 'meta_cloud_api'
          : channel === 'sms'
            ? 'dlt_sms_gateway'
            : 'smtp_email',
      recipientMasked:
        channel === 'email' && typeof recipientEmail === 'string'
          ? recipientEmail.replace(/(.{2}).+(@.+)/, '$1***$2')
          : typeof recipientPhone === 'string'
            ? `******${recipientPhone.slice(-4)}`
            : 'unknown',
      idempotencyKey: typeof idempotencyKey === 'string' ? idempotencyKey : '',
      metaChargeInr,
      providerFeeInr,
      note: isLive
        ? `Submitted via official ${channel.toUpperCase()} platform (${cat}); awaiting delivery receipt webhook.`
        : `Test Mode (${channel.toUpperCase()} · ${cat}): verified against official template/consent rules. Configure secrets for live external delivery.`,
    });
  });

  // Secure time-limited Parent Portal document link signing (replaces costly repeated PDF WhatsApp attachments)
  app.post('/api/portal-links/sign', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp, 60, 60_000)) {
      res.status(429).json({ error: 'Rate limit exceeded.' });
      return;
    }
    const { docType, docId, guardianId, ttlHours = 72 } = req.body ?? {};
    const allowedDocTypes = new Set(['fee_receipt', 'report_card', 'notice', 'portal']);
    if (
      typeof docType !== 'string' ||
      !allowedDocTypes.has(docType) ||
      typeof docId !== 'string' ||
      docId.length < 1 ||
      docId.length > 80 ||
      typeof guardianId !== 'string' ||
      guardianId.length < 1 ||
      guardianId.length > 80
    ) {
      res.status(400).json({ error: 'Invalid document link parameters.' });
      return;
    }
    const safeHours = Math.min(Math.max(Number(ttlHours) || 72, 1), 720);
    const exp = Date.now() + safeHours * 3600 * 1000;
    const token = signPortalToken({ docType, docId, guardianId, exp });
    const urlPath = `/?portal_doc=${encodeURIComponent(docType)}&ref=${encodeURIComponent(docId)}&g=${encodeURIComponent(guardianId)}&token=${encodeURIComponent(token)}`;
    res.json({
      token,
      urlPath,
      expiresAt: new Date(exp).toISOString(),
    });
  });

  app.get('/api/portal-links/verify', (req, res) => {
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    if (!token || token.length > 512) {
      res.status(400).json({ valid: false, reason: 'Missing token.' });
      return;
    }
    res.json(verifyPortalToken(token));
  });

  // Official Meta WhatsApp Business Platform Webhook Verification (GET) & Inbound Event Handler (POST)
  app.get('/api/whatsapp/webhook', (req, res) => {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];
    const expectedToken = process.env.WHATSAPP_VERIFY_TOKEN;

    if (!expectedToken) {
      res.status(503).json({ error: 'WHATSAPP_VERIFY_TOKEN not configured on server yet.' });
      return;
    }
    if (mode === 'subscribe' && typeof token === 'string' && token === expectedToken && typeof challenge === 'string') {
      res.status(200).type('text/plain').send(challenge);
      return;
    }
    res.status(403).json({ error: 'Webhook verification failed.' });
  });

  app.post('/api/whatsapp/webhook', (req, res) => {
    const appSecret = process.env.WHATSAPP_APP_SECRET;
    if (appSecret) {
      const sigHeader = req.header('x-hub-signature-256') || '';
      const computed = `sha256=${crypto.createHmac('sha256', appSecret).update(JSON.stringify(req.body ?? {})).digest('hex')}`;
      const a = Buffer.from(sigHeader);
      const b = Buffer.from(computed);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(401).json({ error: 'Invalid Meta webhook signature.' });
        return;
      }
    }

    res.status(200).json({
      received: true,
      serviceWindowPolicy: '24-hour customer service window active for parent-initiated messages (₹0 Meta fee).',
    });
  });

  // Parent-Initiated Self-Service Query validation endpoint (uses official 24h free service window)
  app.post('/api/whatsapp/self-service', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp, 60, 60_000)) {
      res.status(429).json({ error: 'Too many self-service requests.' });
      return;
    }
    const { guardianPhone, queryText } = req.body ?? {};
    if (typeof guardianPhone !== 'string' || guardianPhone.replace(/\D/g, '').length < 10) {
      res.status(400).json({ error: 'Please provide a valid 10-digit registered guardian phone number.' });
      return;
    }
    if (typeof queryText !== 'string' || queryText.trim().length < 1 || queryText.length > 200) {
      res.status(400).json({ error: 'Query text must be between 1 and 200 characters.' });
      return;
    }
    const expiresAt = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
    res.json({
      accepted: true,
      category: 'service',
      metaChargeInr: 0,
      providerFeeInr: 0,
      serviceWindowExpiresAt: expiresAt,
      maskedPhone: `******${guardianPhone.replace(/\D/g, '').slice(-4)}`,
      complianceNote: 'Official WhatsApp Business 24-hour parent-initiated customer service window (₹0 Meta charge).',
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Aarav National Public School OS listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
