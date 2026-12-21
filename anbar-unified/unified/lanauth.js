'use strict';
/* 2.27.0: مصادقة وتشفير مزامنة الشبكة الداخلية (الإصدار 2 من بروتوكول حاسبة القسم)
   ─ رمز القسم لا يُرسل على الشبكة أبداً: تُثبت الحاسبة معرفتها به بتوقيع HMAC على (الطريقة، المسار، الوقت، رقم عشوائي).
   ─ محتوى الطلب والرد مشفّر AES-256-GCM بمفتاح مشتق من رمز القسم، ومربوط بالرقم العشوائي للطلب:
     فلا يقرأ من في الشبكة البيانات، ولا تستطيع حاسبة لا تعرف الرمز أن تنتحل حاسبة القسم أو تعيد رداً قديماً.
   ─ الإعادة (إرسال طلب ملتقَط مرة أخرى) لا أثر لها: المحتوى مشفّر، والدمج «الأحدث يغلب» فلا يتغير شيء بتكرار الطلب نفسه.
   ─ لا يُستعمل مع السحابة (https) — هناك يحمي الاتصال المشفّر نفسه. */
const crypto = require('crypto'), http = require('http');

const WINDOW = 30 * 864e5;   // فرق الساعة المقبول بين الحاسبتين (ساعات بعض الحاسبات غير مضبوطة)
let KC = { key: null, k: null };
function keys(key) {
  if (KC.key !== key) { const b = crypto.scryptSync(String(key), 'anbar-lan-v2', 64); KC = { key, k: { mac: b.subarray(0, 32), enc: b.subarray(32) } }; }
  return KC.k;
}
const macOf = (key, method, p, ts, nonce) => crypto.createHmac('sha256', keys(key).mac).update(['req', method, p, ts, nonce].join('\n')).digest('hex');
const eq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

/* رؤوس الطلب الموقّع */
function sign(key, method, p) {
  const ts = String(Date.now()), nonce = crypto.randomBytes(16).toString('hex');
  return { nonce, headers: { 'x-sync-v': '2', 'x-sync-ts': ts, 'x-sync-nonce': nonce, 'x-sync-mac': macOf(key, method, p, ts, nonce) } };
}
/* حاسبة القسم: التحقق من توقيع الطلب ← { nonce } أو { clock: true } (رمز صحيح وساعة غير مضبوطة) أو false */
function verify(key, method, p, h) {
  const ts = String(h['x-sync-ts'] || ''), nonce = String(h['x-sync-nonce'] || ''), mac = String(h['x-sync-mac'] || '');
  if (!key || !/^\d{10,16}$/.test(ts) || !/^[0-9a-f]{32}$/.test(nonce) || !/^[0-9a-f]{64}$/.test(mac)) return false;
  if (!eq(macOf(key, method, p, ts, nonce), mac)) return false;
  if (Math.abs(Date.now() - +ts) > WINDOW) return { clock: true };   // الرمز صحيح لكن فرق الساعتين كبير جداً
  return { nonce };
}
const AADq = (nonce, p) => 'req|' + nonce + '|' + p, AADs = nonce => 'res|' + nonce;
function seal(key, aad, obj) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', keys(key).enc, iv); c.setAAD(Buffer.from(aad));
  const ct = Buffer.concat([c.update(Buffer.from(JSON.stringify(obj === undefined ? null : obj), 'utf8')), c.final()]);
  return Buffer.concat([Buffer.from('AL2'), iv, c.getAuthTag(), ct]);
}
function open(key, aad, buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 31 || buf.subarray(0, 3).toString() !== 'AL2') throw new Error('bad');
  const d = crypto.createDecipheriv('aes-256-gcm', keys(key).enc, buf.subarray(3, 15)); d.setAAD(Buffer.from(aad)); d.setAuthTag(buf.subarray(15, 31));
  return JSON.parse(Buffer.concat([d.update(buf.subarray(31)), d.final()]).toString('utf8'));
}
/* طلب GET موقّع على الشبكة الداخلية بردّ مشفّر يُتحقق منه.
   ← { status, json, v2 } — v2: حاسبة القسم تعرف البروتوكول الجديد (حتى لو رفضت الرمز)؛ json = null إن لم يمكن التحقق من الرد */
function getJSON(key, host, port, p, ms) {
  return new Promise(resolve => {
    const s = sign(key, 'GET', p);
    const rq = http.request({ hostname: host, port, path: p, method: 'GET', headers: s.headers, timeout: ms }, r => {
      const ch = []; let n = 0; r.on('data', c => { n += c.length; if (n > 8 * 1024 * 1024) { rq.destroy(); return; } ch.push(c); });
      r.on('end', () => { const b = Buffer.concat(ch), v2 = !!r.headers['x-sync-v2']; let json = null; if (r.headers['x-sync-v'] === '2') { try { json = open(key, AADs(s.nonce), b); } catch (_) {} } resolve({ status: r.statusCode, json, v2 }); });
    });
    rq.on('timeout', () => { rq.destroy(); resolve({ status: 0, json: null, v2: false }); }); rq.on('error', () => resolve({ status: 0, json: null, v2: false })); rq.end();
  });
}
/* حد محاولات الرمز الخاطئ لكل عنوان: 10 محاولات خاطئة خلال دقيقة واحدة ← إيقاف العنوان 10 دقائق (يُرد 429).
   نافذة الدقيقة مقصودة: حاسبة لجنة برمز قديم (بعد تغيير رمز القسم) تحاول 2–3 مرات في الدقيقة فلا تُوقف —
   وإلا أوقفت معها كل الحاسبات التي تصل من العنوان نفسه (شبكة فرعية خلف موجّه واحد) — أما التخمين السريع فيُوقف */
function limiter(max = 10, blockMs = 10 * 60 * 1000, winMs = 60 * 1000) {
  const M = new Map();
  return {
    blocked(ip) { const e = M.get(ip); return !!(e && e.until > Date.now()); },
    fail(ip) { const now = Date.now(), e = M.get(ip) || { t: [], until: 0 }; e.t = e.t.filter(x => now - x < winMs); e.t.push(now); if (e.t.length >= max) { e.until = now + blockMs; e.t = []; } M.delete(ip); M.set(ip, e); if (M.size > 5000) M.delete(M.keys().next().value); return e.until > now; },
    ok(ip) { const e = M.get(ip); if (e && !(e.until > Date.now())) M.delete(ip); }
  };
}
module.exports = { sign, verify, seal, open, AADq, AADs, getJSON, limiter };
