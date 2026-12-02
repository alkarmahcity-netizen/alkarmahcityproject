'use strict';
/* محركات الترجمة عبر الإنترنت:
   - claude : الأدق. يترجم الأجندة كلها دفعة واحدة مع فهم السياق، ويلتزم بمصطلحات ذاكرة الترجمة وأسلوب المؤتمرات الرسمي
   - deepl  : مترجم آلي احترافي
   - google : مجاني دون مفتاح (الاحتياطي حين يتعذر غيره)
   المفاتيح تُحفظ مشفّرة على هذه الحاسبة (safeStorage) ولا تُرسل إلى الواجهة. */
const https = require('https');

/* ---------- تهيئة fetch للـ SDK داخل Electron 22 (Node 16) ---------- */
let undici = null;
function ensureFetch(proxy) {
  if (!undici) {
    undici = require('undici');
    for (const k of ['fetch', 'Headers', 'Request', 'Response', 'FormData', 'File']) if (!globalThis[k] && undici[k]) globalThis[k] = undici[k];
    if (!globalThis.ReadableStream) Object.assign(globalThis, require('stream/web'));
  }
  // وكيل الشبكة (proxy) إن كانت الحاسبة تعمل خلف وكيل
  undici.setGlobalDispatcher(proxy ? new undici.ProxyAgent(proxy) : new undici.Agent());
}

/* ---------- Claude ---------- */
const CLAUDE_MODEL = 'claude-opus-5-5';
const SYSTEM = `You are a senior conference translator for IBS, an Iraqi business-summit organiser. You translate agenda and programme text between Arabic and English for printed, official documents read by ministers, ambassadors and company executives.

Rules:
- Translate faithfully and completely; never summarise, explain or add anything.
- English: formal British conference English (Programme, Centre, Organisation). Title Case for session titles and headings, sentence case for descriptions.
- Arabic: formal Modern Standard Arabic as used in Iraqi official programmes. Use Iraqi month names (كانون الثاني، شباط، آذار، نيسان، أيار، حزيران، تموز، آب، أيلول، تشرين الأول، تشرين الثاني، كانون الأول).
- Honorifics: معالي / سعادة → H.E.; السيد → Mr.; السيدة → Ms.; الدكتور / د. → Dr.; الأستاذ الدكتور / أ.د. → Prof.; المهندس / م. → Eng.; and the reverse when translating into Arabic.
- Personal names: transliterate using the spelling common in Iraq (محمد → Mohammed, عبد الله → Abdullah, الحسيني → Al-Hussaini). When translating names into Arabic, write them as Iraqis write them.
- Job titles and bodies: use the official English names of Iraqi ministries and institutions (e.g. Ministry of Planning, Central Bank of Iraq, National Investment Commission, Prime Minister's Office).
- Keep brand names, company names, acronyms (IBS, CBI, NIC…), e-mail addresses, URLs, numbers and times exactly as written. Text that is already in the target language stays unchanged.
- Follow the glossary exactly: it holds the organiser's approved translations.
- Each item has an id and a kind (for example name, role, session title, description); use the kind and the other items as context. Return one translation for every id.`;

const SCHEMA = {
  type: 'object',
  properties: { translations: { type: 'array', items: { type: 'object', properties: { id: { type: 'integer' }, text: { type: 'string' } }, required: ['id', 'text'], additionalProperties: false } } },
  required: ['translations'], additionalProperties: false
};

function glossaryFor(items, pairs, from) {
  // أقرب المصطلحات المعتمدة إلى النصوص المطلوبة (كلمات مشتركة) + القصيرة الثابتة
  const words = new Set(items.flatMap(i => String(i.text).split(/[\s،,.:;()\-–—]+/).filter(w => w.length > 2)));
  const scored = pairs.map(p => {
    const src = from === 'ar' ? p[0] : p[1];
    const hit = src.split(/[\s،,.:;()\-–—]+/).filter(w => words.has(w)).length;
    return { p, s: hit * 10 - src.length / 40 };
  }).filter(x => x.s > 0 || (from === 'ar' ? x.p[0] : x.p[1]).length < 30);
  scored.sort((a, b) => b.s - a.s);
  return scored.slice(0, 120).map(x => from === 'ar' ? `${x.p[0]} => ${x.p[1]}` : `${x.p[1]} => ${x.p[0]}`);
}

async function claude(items, from, to, opt) {
  ensureFetch(opt.proxy);
  const Anthropic = require('@anthropic-ai/sdk');
  const A = Anthropic.default || Anthropic;
  const client = new A({ apiKey: opt.key, timeout: 180000, maxRetries: 2 });
  const out = new Map();
  for (let i = 0; i < items.length; i += 50) {
    const chunk = items.slice(i, i + 50);
    const gl = glossaryFor(chunk, opt.pairs || [], from);
    const user = [
      `Translate from ${from === 'ar' ? 'Arabic' : 'English'} into ${to === 'ar' ? 'Arabic' : 'English'}.`,
      opt.context ? `Document: ${opt.context}` : '',
      gl.length ? `Glossary (approved translations):\n${gl.join('\n')}` : '',
      `Items (JSON):\n${JSON.stringify(chunk.map(x => ({ id: x.id, kind: x.kind || 'text', text: x.text })))}`
    ].filter(Boolean).join('\n\n');
    const res = await client.beta.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
      system: SYSTEM,
      messages: [{ role: 'user', content: user }]
    });
    if (res.stop_reason === 'refusal') throw new Error('رفض النموذج ترجمة هذا النص');
    if (res.stop_reason === 'max_tokens') throw new Error('النص أطول من الحد المسموح');
    const txt = res.content.filter(b => b.type === 'text').map(b => b.text).join('');
    const j = JSON.parse(txt);
    for (const t of j.translations || []) out.set(t.id, String(t.text || '').trim());
  }
  return items.map(x => out.get(x.id) || '');
}
function claudeError(e) {
  let A; try { A = require('@anthropic-ai/sdk'); A = A.default || A; } catch (_) { return e.message; }
  if (e instanceof A.AuthenticationError) return 'مفتاح Claude غير صحيح';
  if (e instanceof A.PermissionDeniedError) return 'المفتاح لا يملك صلاحية استعمال النموذج';
  if (e instanceof A.RateLimitError) return 'تجاوزت حد الطلبات أو الرصيد في حساب Claude — حاول بعد قليل';
  if (e instanceof A.BadRequestError) return 'طلب غير مقبول: ' + e.message;
  if (e instanceof A.APIConnectionError) return 'تعذّر الاتصال بخدمة Claude — تحقق من الإنترنت';
  if (e instanceof A.APIError) return `خطأ من خدمة Claude (${e.status})`;
  return e.message;
}

/* ---------- DeepL ---------- */
function httpReq(url, { method = 'GET', headers = {}, body } = {}) {
  return new Promise((res, rej) => {
    const rq = https.request(url, { method, headers: Object.assign({ 'User-Agent': 'IBS-ProjectsBoard' }, headers), timeout: 30000 }, r => {
      let s = ''; r.setEncoding('utf8'); r.on('data', c => s += c);
      r.on('end', () => r.statusCode >= 200 && r.statusCode < 300 ? res(s) : rej(Object.assign(new Error('HTTP ' + r.statusCode), { status: r.statusCode, body: s })));
    });
    rq.on('timeout', () => rq.destroy(new Error('timeout'))); rq.on('error', rej);
    if (body) rq.write(body); rq.end();
  });
}
async function deepl(items, from, to, opt) {
  const host = /:fx$/.test(opt.key) ? 'api-free.deepl.com' : 'api.deepl.com';
  const out = [];
  for (let i = 0; i < items.length; i += 50) {
    const chunk = items.slice(i, i + 50);
    const body = JSON.stringify({ text: chunk.map(x => x.text), source_lang: from.toUpperCase(), target_lang: to === 'en' ? 'EN-GB' : 'AR', context: opt.context || undefined, formality: 'prefer_more' });
    const s = await httpReq(`https://${host}/v2/translate`, { method: 'POST', headers: { 'Authorization': 'DeepL-Auth-Key ' + opt.key, 'Content-Type': 'application/json' }, body });
    out.push(...JSON.parse(s).translations.map(t => t.text.trim()));
  }
  return out;
}
function deeplError(e) {
  if (e.status === 403) return 'مفتاح DeepL غير صحيح';
  if (e.status === 456) return 'انتهى رصيد الأحرف في حساب DeepL';
  if (e.status === 429) return 'طلبات كثيرة إلى DeepL — حاول بعد قليل';
  if (e.status) return `خطأ من DeepL (${e.status})`;
  return 'تعذّر الاتصال بـ DeepL — تحقق من الإنترنت';
}

/* ---------- Google (مجاني) ---------- */
async function google(items, from, to) {
  const out = [];
  for (const x of items) {
    const s = await httpReq(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=${from}&tl=${to}&dt=t&q=${encodeURIComponent(x.text)}`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    out.push((JSON.parse(s)[0] || []).map(y => y[0]).join('').trim());
  }
  return out;
}

const ENGINES = {
  claude: { label: 'Claude (Anthropic)', run: claude, err: claudeError },
  deepl: { label: 'DeepL', run: deepl, err: deeplError },
  google: { label: 'Google', run: google, err: () => 'تعذّر الاتصال بخدمة Google — تحقق من الإنترنت' }
};
module.exports = { ENGINES, CLAUDE_MODEL };
