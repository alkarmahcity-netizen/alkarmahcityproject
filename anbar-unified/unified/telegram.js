/* 2.38.0 إشعارات تليغرام عبر بوت القسم — إرسال فقط من البرنامج إلى المدير ومجموعة القسم واللجان.
   - رمز البوت (Token) يكتبه المدير في البرنامج نفسه بعد كلمة سر المدير، ويُحفظ مشفّراً على هذه الحاسبة فقط (safeStorage)،
     ولا يُكتب في أي ملف نصاً ولا يُزامَن ولا يصل إلى واجهة البرنامج. الحاسبة التي فيها الرمز هي وحدها التي ترسل (لا تكرار).
   - الربط برمز لمرة واحدة: يضغط المدير «ربط» فيظهر رابط البوت ومعه رمز؛ من يفتحه (المدير في محادثة خاصة أو مشرف المجموعة)
     يُضاف إلى المستلمين. لا يقبل البوت أي محادثة أخرى، ولا ينفّذ أوامر.
   - ما يُرسل: الموقف اليومي (مرة في اليوم بعد الساعة المختارة)، وتوقف مشروع لحظة حدوثه، ووصول تقرير مقيم شهري.
     المبالغ للمدير فقط؛ المجموعات واللجان تستلم الأعداد والنسب والأسماء دون مبالغ. */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), https = require('https'), crypto = require('crypto');
module.exports = function (ctx) {
  // ctx: file()، safeStorage، net، reg() → السجل، mr() → سجلات التقارير، match(r,P) → المشروع، log(m)، notify(state)
  const BASE = () => process.env.UNI_TG_API || 'https://api.telegram.org';
  const enc = s => { try { if (ctx.safeStorage && ctx.safeStorage.isEncryptionAvailable()) return 'e:' + ctx.safeStorage.encryptString(String(s)).toString('base64'); } catch (_) {} return 'p:' + Buffer.from(String(s)).toString('base64'); };
  const dec = s => { s = String(s || ''); try { if (s.startsWith('e:')) return ctx.safeStorage.decryptString(Buffer.from(s.slice(2), 'base64')); if (s.startsWith('p:')) return Buffer.from(s.slice(2), 'base64').toString('utf8'); } catch (_) {} return ''; };
  const load = () => { try { return JSON.parse(fs.readFileSync(ctx.file(), 'utf8')) || {}; } catch (_) { return {}; } };
  const save = c => { const f = ctx.file(), t = f + '.tmp'; fs.writeFileSync(t, JSON.stringify(c)); fs.renameSync(t, f); };
  const tok = () => dec(load().tok);
  function req(url, body) {
    return new Promise((res, rej) => {
      const b = Buffer.from(JSON.stringify(body || {})); let done = false; const fin = (f, v) => { if (!done) { done = true; clearTimeout(t); f(v); } };
      const t = setTimeout(() => { try { r && r.abort && r.abort(); } catch (_) {} try { r && r.destroy && r.destroy(); } catch (_) {} fin(rej, new Error('انتهت مهلة الاتصال بتليغرام')); }, 70000);
      let r; const onRes = x => { const ch = []; x.on('data', c => ch.push(c)); x.on('end', () => { let j = null; try { j = JSON.parse(Buffer.concat(ch).toString('utf8')); } catch (_) {} fin(res, { status: x.statusCode, json: j }); }); };
      if (ctx.net && !/^http:/.test(url)) { r = ctx.net.request({ method: 'POST', url, useSessionCookies: false }); r.setHeader('Content-Type', 'application/json'); r.on('response', onRes); }
      else { const u = new URL(url); r = (u.protocol === 'http:' ? http : https).request(u, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': b.length } }, onRes); }
      r.on('error', e => fin(rej, e)); r.write(b); r.end();
    });
  }
  async function api(method, body, k) {
    k = k || tok(); if (!k) throw new Error('لم يُدخل رمز البوت بعد');
    let r; try { r = await req(BASE() + '/bot' + k + '/' + method, body); } catch (e) { throw new Error('تعذّر الاتصال بتليغرام — تحقق من الإنترنت في هذه الحاسبة (' + String(e.message).replace(/bot\d+:[\w-]+/g, 'bot…').slice(0, 80) + ')'); }
    if (!r.json || !r.json.ok) { const d = String(r.json && r.json.description || r.status); throw new Error(r.status === 401 || /Unauthorized/i.test(d) ? 'رمز البوت غير صحيح' : r.status === 403 ? 'البوت محظور أو أُخرج من المحادثة' : r.status === 409 ? 'البوت مستخدم في برنامج أو خدمة أخرى (Webhook أو برنامج آخر يقرأ رسائله) — الإرسال يعمل، لكن الربط يحتاج إيقاف ذلك مؤقتاً' : 'ردّ تليغرام: ' + d.slice(0, 120)); }
    return r.json.result;
  }
  function state() { const c = load(); return { has: !!c.tok, bot: c.bot || '', hour: c.hour == null ? 8 : c.hour, last: c.lastDaily || '', recips: (c.recips || []).map(x => ({ id: String(x.id), title: x.title || '', role: x.role, kind: x.kind || 'tg' })), wa: !!c.wa, waIn: !!c.waIn, lastWa: c.lastWa || '', mgrPhone: c.mgrPh ? dec(c.mgrPh).replace(/^964/, '0') : '', ppl: !!c.ppl, queue: (c.waQ || []).filter(q => !q.sent).map(q => ({ id: q.id, name: q.name, phone: q.phone.replace(/^964/, '0'), kind: q.kind, text: q.text, at: q.at })), linking: !!linking, err: c.err || '' }; }
  async function setToken(t) {
    t = String(t || '').trim(); if (!t) { const c = load(); delete c.tok; delete c.bot; save(c); return { ok: true }; }
    if (!/^\d{5,12}:[A-Za-z0-9_-]{30,60}$/.test(t)) return { error: 'شكل الرمز غير صحيح — انسخه كاملاً من BotFather' };
    let me; try { me = await api('getMe', {}, t); } catch (e) { return { error: e.message }; }
    const c = load(); c.tok = enc(t); c.bot = me.username || ''; delete c.err; save(c); return { ok: true, bot: c.bot };
  }
  /* الربط: رمز عشوائي لمرة واحدة صالح 10 دقائق، والبحث عنه في الرسائل الواردة للبوت */
  let linking = null;
  async function link(role) {
    if (!tok()) return { error: 'أدخل رمز البوت أولاً' }; role = role === 'mgr' ? 'mgr' : 'grp';
    const code = 'A' + crypto.randomBytes(5).toString('hex'), bot = load().bot || 'Engdep_bot', until = Date.now() + 10 * 60e3;
    linking = { code, role, until }; const url = 'https://t.me/' + bot + (role === 'mgr' ? '?start=' : '?startgroup=') + code;
    (async () => { let off = 0; try { const u = await api('getUpdates', { offset: -1, timeout: 0 }); if (u.length) off = u[u.length - 1].update_id + 1; } catch (_) {}
      while (linking && linking.code === code && Date.now() < until) {
        let U = []; try { U = await api('getUpdates', { offset: off, timeout: 20, allowed_updates: ['message', 'my_chat_member'] }); } catch (e) { if (/مستخدم في برنامج/.test(e.message)) { const c = load(); c.err = e.message; save(c); linking = null; ctx.notify && ctx.notify(state()); return; } await new Promise(r => setTimeout(r, 5000)); continue; }
        for (const u of U) { off = u.update_id + 1; const m = u.message; if (!m || !m.chat || !new RegExp('\\b' + code + '\\b').test(String(m.text || ''))) continue;
          if (role === 'mgr' && m.chat.type !== 'private') continue;
          const c = load(); c.recips = (c.recips || []).filter(x => String(x.id) !== String(m.chat.id));
          const title = m.chat.title || [m.chat.first_name, m.chat.last_name].filter(Boolean).join(' ') || (m.chat.username ? '@' + m.chat.username : '') || String(m.chat.id);
          c.recips.push({ id: m.chat.id, title, role, at: Date.now() }); save(c); linking = null;
          try { await api('getUpdates', { offset: off, timeout: 0 }); } catch (_) {}
          try { await send1(m.chat.id, '✅ تم ربط هذه المحادثة ببرنامج الشؤون الهندسية.\n' + (role === 'mgr' ? 'ستصلك الإشعارات كاملة (مدير القسم).' : 'ستصل إلى هنا الإشعارات اليومية بالمواقف والمشاريع المتوقفة والتقارير الشهرية (دون مبالغ).')); } catch (_) {}
          ctx.notify && ctx.notify(state()); return; }
      }
      if (linking && linking.code === code) { linking = null; ctx.notify && ctx.notify(state()); }
    })();
    return { ok: true, url, code, mins: 10 };
  }
  function unlink(id) { const c = load(); c.recips = (c.recips || []).filter(x => String(x.id) !== String(id)); save(c); return state(); }
  /* 2.39.0 واتساب (مجاني، نصف تلقائي): لا يوجد إرسال تلقائي مجاني ورسمي لواتساب، فالبرنامج يجهّز النص وينسخه ويفتح واتساب،
     ويذكّر المدير على هذه الحاسبة في وقت الموقف اليومي وعند توقف مشروع؛ الإرسال بضغطة منه. */
  function waText(mgr, now) { return gcText(daily(now || new Date(), !!mgr)); }
  function setWa(on) { const c = load(); c.wa = !!on; save(c); return state(); }
  function setWaIn(on) { const c = load(); c.waIn = !!on; save(c); return state(); }  /* 2.43.1: واتساب داخل البرنامج (واتساب ويب بربط QR) */
  const waIn = () => !!load().waIn;
  function waSent(now) { const c = load(); c.lastWa = day(now || new Date()); save(c); return state(); }
  /* 2.39.0 إشعار الأشخاص على أرقامهم (واتساب): من قائمة المهندسين وهواتفهم في السجل المشترك.
     - أمر إداري فيه اسم مهندس له هاتف ← إشعار له.  - صدور استلام / أمر تغيير / مدة / إطلاق تأمينات لمشروع ← إشعار مقيمه.
     يُكتشف الحدث من البيانات المحفوظة فقط (لا تعديل على الأنظمة)، ويُجهَّز في قائمة «بانتظار الإرسال» ويُرسل بضغطة. */
  const RN = s => String(s == null ? '' : s).replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[^\u0600-\u06FFa-zA-Z ]/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/^(المهندس(ه)? |المهندسه |م |السيد(ه)? |الفني(ه)? |الدكتور |د )+/, '').trim();
  const intl = p => { const d = String(p || '').replace(/[٠-٩]/g, x => '٠١٢٣٤٥٦٧٨٩'.indexOf(x)).replace(/\D/g, ''); return /^07\d{9}$/.test(d) ? '964' + d.slice(1) : /^7\d{9}$/.test(d) ? '964' + d : /^9647\d{9}$/.test(d) ? d : /^009647\d{9}$/.test(d) ? d.slice(2) : ''; };
  function people(G) { const m = new Map(); ((G && G.engineers) || []).forEach(e => { const k = RN(e && e.name), ph = intl(e && e.phone); if (k && k.split(' ').length >= 2 && k.length >= 7 && ph && !m.has(k)) m.set(k, { name: String(e.name).trim(), phone: ph }); }); return m; }
  const SIGN = '\n\n— قسم الشؤون الهندسية / محافظة الأنبار';
  const hi = n => 'السلام عليكم ' + n + '\n';
  function lkSnap(G) { const o = {}; Object.keys((G && G.links) || {}).forEach(fn => { const L = G.links[fn] || {}, s = {};
    if (L.co) s.co = Array.isArray(L.co.items) && L.co.items.some(x => x && x.decNo) ? L.co.items.filter(x => x && x.decNo).length : (+L.co.orders || (Array.isArray(L.co.items) ? L.co.items.length : 0));   /* أمر التغيير «صادر» حين يُكتب عدد قراره */
    if (L.ad) s.ad = +L.ad.count || 0; if (L.du) s.du = +L.du.ext || 0; if (L.in) s.in = L.in.done ? String(L.in.orderNo || 1) : '';
    if (L.ac && Array.isArray(L.ac.records)) s.ac = L.ac.records.map(r => String(r.serial || '') + ':' + String(r.statusLabel || '')).sort().join('|');
    o[fn] = s; }); return o; }
  function orderHits(P, apps) { /* كل كائن فيه عدد أمر إداري (orderNo) والأسماء المذكورة داخله */
    const out = []; (apps || []).forEach(a => { let d; try { d = JSON.parse(a.text); } catch (_) { return; } let n = 0;
      const walk = (o, dep, pid) => { if (!o || typeof o !== 'object' || dep > 7 || n > 20000) return; n++;
        const ltOrd = a.sys === 'lt' && !Array.isArray(o) && o.type === 'order' && o.id;  /* المخاطبات: كل أمر إداري، صادراً أو مسودة (2.43.1 بطلب المدير: يُشعَر بمجرد وجود الأمر؛ مرة واحدة لكل شخص في كل أمر) */
        /* 2.43.1 لجنة تدقيق السلف: الأمر في order{no,date} والأسماء في committee[] (لا orderNo) — تُقرأ أسماء اللجنة وحدها لا المقيم والمشرف */
        const adOrd = a.sys === 'ad' && !Array.isArray(o) && o.order && typeof o.order === 'object' && !Array.isArray(o.order) && Array.isArray(o.committee) && o.committee.length > 0;
        if (adOrd) { const strs = []; const col = (x, k) => { if (k > 4 || strs.length > 400) return; if (typeof x === 'string') { if (x.length < 120) strs.push(RN(x)); } else if (x && typeof x === 'object') for (const v of Object.values(x)) col(v, k + 1); }; col(o.committee, 0);
          const names = []; P.forEach((v, k) => { if (strs.some(s => s === k || (s.length > k.length && (' ' + s + ' ').includes(' ' + k + ' ')))) names.push(k); }); const no = String(o.order.no == null ? '' : o.order.no).trim(), pj = o.project || {};
          if (names.length) out.push({ sys: a.sys, title: a.title, key: no || 'p:' + (o.id || '?'), alt: o.id ? 'p:' + o.id : '', draft: !no, no, date: String(o.order.date || '').trim(), proj: String(pj.name || '').replace(/\s+/g, ' ').slice(0, 140), ts: +o.updated || 0, names }); }
        else if (!Array.isArray(o) && (ltOrd || Object.prototype.hasOwnProperty.call(o, 'orderNo'))) {  /* 2.43.1: لجنة بأمر إداري حتى إن لم يُكتب عدده بعد */ const strs = []; const col = (x, k) => { if (k > 6 || strs.length > 3000) return; if (typeof x === 'string') { if (x.length < 80) strs.push(RN(x)); else if (x.length < 60000) x.split(/\n|\|/).forEach(t => { if (t.length < 400 && t.trim()) strs.push(RN(t)); }); }  /* 2.43.1: الأسماء المكتوبة داخل متن الأمر (أسطر مرقمة أو صفوف | ) */ else if (x && typeof x === 'object') for (const v of Object.values(x)) col(v, k + 1); }; col(o, 0);
          const names = []; P.forEach((v, k) => { if (strs.some(s => s === k || (s.length > k.length && (' ' + s + ' ').includes(' ' + k + ' ')))) names.push(k); });
          if (names.length) out.push({ sys: a.sys, title: a.title, key: ltOrd ? 'id:' + o.id : String(o.orderNo == null ? '' : o.orderNo).trim() || 'p:' + (o.id || pid || '?'), alt: ltOrd || !pid ? '' : 'p:' + pid, draft: ltOrd ? !String(o.no || '').trim() && o.status !== 'sent' : !String(o.orderNo == null ? '' : o.orderNo).trim(), no: String((ltOrd ? o.no : o.orderNo) == null ? '' : (ltOrd ? o.no : o.orderNo)).trim(), date: String((ltOrd ? o.date : o.orderDate) || '').trim(), proj: String(o.subject || o.projectName || o.project || o.name || '').replace(/\s+/g, ' ').slice(0, 140), ts: +o.updated || 0, names }); }
        const id2 = !Array.isArray(o) && o.id != null && typeof o.id !== 'object' ? String(o.id) : pid; for (const v of Array.isArray(o) ? o : Object.values(o)) if (v && typeof v === 'object') walk(v, dep + 1, id2); };
      walk(d, 0, ''); }); return out; }
  function scanPeople(now, recentDays) {
    const c = load(); if (!c.ppl && !recentDays) return 0; const G = ctx.reg(); if (!G) return 0; const P = people(G), Pj = {}; (G.projects || []).forEach(p => { if (p && p.fileNo != null) Pj[String(p.fileNo)] = p; });
    const snap = lkSnap(G), apps = ctx.apps ? ctx.apps() : [], hits = orderHits(P, apps), first = !c.pplInit, Q = c.waQ || [], seen = new Set(c.ordSeen || []), add = [];
    const since = recentDays ? Date.now() - recentDays * 864e5 : 0;
    const push = (k, who, kind, text, force) => { if ((first && !force) || !who) return; add.push({ id: crypto.randomBytes(5).toString('hex'), key: k, name: who.name, phone: who.phone, kind, text: hi(who.name) + text + SIGN, at: Date.now() }); };
    hits.forEach(h => h.names.forEach(k => { const key = h.sys + '|' + h.key + '|' + k, ak = h.alt ? h.sys + '|' + h.alt + '|' + k : '', force = !!(since && h.ts >= since); const was = seen.has(key) || (ak && seen.has(ak)); seen.add(key); if (ak) seen.add(ak); if (was && !force) return;  /* أمر مسودة أُشعر به ثم كُتب عدده: لا يتكرر */
      push(key, P.get(k), 'order', `📌 ورد اسمكم في ${h.no ? 'الأمر الإداري ذي العدد ' + h.no : h.draft ? 'أمر إداري قيد الإصدار' : 'الأمر الإداري'}${h.date ? ' في ' + h.date : ''}${h.proj ? '\nالموضوع: ' + h.proj : ''}`, force); }));
    const old = recentDays ? (c.lkSnap || snap) : (c.lkSnap || {});
    Object.keys(snap).forEach(fn => { const a = snap[fn], b = old[fn] || {}, p = Pj[fn]; if (!p) return; const known = Object.prototype.hasOwnProperty.call(old, fn), who = P.get(RN(p.resident)), pn = `${fn} · ${p.name || ''}`.trim();
      if (a.co > (b.co || 0) && known) push('co|' + fn + '|' + a.co, who, 'co', `📄 صدر أمر تغيير جديد للمشروع ${pn}\n(عدد أوامر التغيير الآن ${a.co})`);
      if (a.ad > (b.ad || 0) && known) push('ad|' + fn + '|' + a.ad, who, 'ad', `💰 صدرت سلفة جديدة للمشروع ${pn}\n(السلفة رقم ${a.ad}` + ((G.links[fn].ad || {}).last ? ` في ${G.links[fn].ad.last}` : '') + ')');
      if (a.du > (b.du || 0) && known) push('du|' + fn + '|' + a.du, who, 'du', `⏱ صدرت مدة إضافية للمشروع ${pn}\nمجموع المدد الممنوحة ${a.du} يوم` + ((G.links[fn].du || {}).curEnd ? `، وتاريخ انتهاء العقد ${G.links[fn].du.curEnd}` : ''));
      if (a.in && a.in !== (b.in || '') && known) push('in|' + fn, who, 'in', `🛡 صدر أمر إطلاق التأمينات للمشروع ${pn}` + ((G.links[fn].in || {}).orderNo ? ` — العدد ${G.links[fn].in.orderNo}` : ''));
      if (a.ac && a.ac !== (b.ac || '') && known) { const ob = new Set(String(b.ac || '').split('|')); ((G.links[fn].ac || {}).records || []).forEach(r => { const s = String(r.serial || '') + ':' + String(r.statusLabel || ''); if (!ob.has(s)) push('ac|' + fn + '|' + s, who, 'ac', `✅ ${r.typeLabel || 'الاستلام'} ${r.serial || ''} للمشروع ${pn}\nالحالة: ${r.statusLabel || ''}` + (r.mEnd ? `\nالصيانة حتى ${r.mEnd}` : '')); }); } });
    const c2 = load(); c2.pplInit = 1; c2.lkSnap = snap; c2.ordSeen = [...seen].slice(-5000); const keys = new Set((c2.waQ || []).filter(q => !q.sent).map(q => q.key)); const nw = add.filter(q => !keys.has(q.key));
    c2.waQ = (c2.waQ || []).concat(nw).filter(q => !q.sent || Date.now() - q.at < 30 * 864e5).slice(-300); save(c2);
    if (nw.length && ctx.remind) ctx.remind('people', nw.length); return nw.length; }
  function setMgrPhone(p) { const c = load(); p = String(p || '').trim(); if (!p) { delete c.mgrPh; save(c); return { ok: true, state: state() }; }
    const ph = intl(p); if (!ph) return { error: 'رقم غير صحيح — اكتبه بصيغة 07XXXXXXXXX (11 رقماً)' }; c.mgrPh = enc(ph); save(c); return { ok: true, state: state() }; }
  function mgrPhone() { const c = load(); return c.mgrPh ? dec(c.mgrPh) : ''; }
  function setPpl(on) { const c = load(); c.ppl = !!on; if (!on) { delete c.pplInit; delete c.lkSnap; delete c.ordSeen; } save(c); if (on) scanPeople(); return state(); }
  function qGet(id) { const q = (load().waQ || []).find(x => x.id === id && !x.sent); return q ? { phone: q.phone, text: q.text } : null; }
  function qDone(id, drop) { const c = load(); const q = (c.waQ || []).find(x => x.id === id); if (q) { if (drop) c.waQ = c.waQ.filter(x => x !== q); else { q.sent = 1; q.at = Date.now(); } save(c); } return state(); }
  function setHour(h) { h = Math.max(0, Math.min(23, parseInt(h, 10) || 0)); const c = load(); c.hour = h; save(c); return state(); }
  /* ---------- الرسائل ---------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]));
  const num = v => { const n = parseFloat(String(v == null ? '' : v).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[,،\s%]/g, '')); return isFinite(n) ? n : null; };
  const pct = v => { let n = num(v); if (n == null) return null; if (n > 0 && n <= 1.0001 && !/%/.test(String(v))) n *= 100; return Math.max(0, Math.min(100, n)); };
  const kind = s => { s = String(s || '').trim(); if (/منجز/.test(s) && !/غير منجز/.test(s)) return 'done'; if (/متوقف|^توقف|سحب العمل|مسحوب/.test(s)) return 'stop'; if (/متلك/.test(s)) return 'lag'; if (/متأخر|متاخر|خارج الخط/.test(s)) return 'late'; return 'run'; };
  const day = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ymd = d => d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate();
  const prevMonth = d => { const x = new Date(d.getFullYear(), d.getMonth() - 1, 1); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0'); };
  const mLabel = m => { const p = String(m || '').split('-'); return p.length === 2 ? (+p[1]) + '/' + p[0] : String(m || ''); };
  const pl = p => `${esc(p.fileNo)} · ${esc(p.name || '')}${p.district ? ' — ' + esc(p.district) : ''}`;
  function model(now) {
    const reg = ctx.reg() || {}, P = (reg.projects || []).filter(p => p && p.fileNo != null), R = (ctx.mr() || []).filter(r => r && !r.deleted);
    const K = { run: [], done: [], stop: [], lag: [], late: [] }; P.forEach(p => K[kind(p.status)].push(p));
    const act = P.filter(p => kind(p.status) !== 'done').map(p => [pct(p.actualPct), pct(p.planPct)]).filter(x => x[0] != null);
    const avg = i => act.length ? act.reduce((s, x) => s + (x[i] || 0), 0) / act.length : null;
    const cost = P.reduce((s, p) => s + (num(p.total) || num(p.orig) || 0), 0);
    const pm = prevMonth(now), got = new Set(); let recM = [];
    R.forEach(r => { if (String(r.month) !== pm) return; const p = ctx.match(r, P); if (p) { got.add(String(p.fileNo)); recM.push(r); } });
    const want = P.filter(p => ['run', 'lag', 'late'].includes(kind(p.status))), miss = want.filter(p => !got.has(String(p.fileNo)));
    return { P, K, avgA: avg(0), avgP: avg(1), cost, pm, got: want.filter(p => got.has(String(p.fileNo))).length, want: want.length, miss, R };
  }
  function daily(now, mgr) {
    const M = model(now), L = [];
    L.push(`📋 <b>الموقف اليومي للمشاريع</b> — ${ymd(now)}`, 'قسم الشؤون الهندسية / محافظة الأنبار', '');
    L.push(`إجمالي المشاريع: <b>${M.P.length}</b>`, `🟢 مستمر: ${M.K.run.length}   ✅ منجز: ${M.K.done.length}`, `⛔ متوقف: <b>${M.K.stop.length}</b>   🟠 متلكئ: ${M.K.lag.length}   🟡 متأخر: ${M.K.late.length}`);
    /* 2.43.2: لا «متوسط إنجاز» عام (مضلل) — عدد المشاريع التي فعليّها أقل من مخططها */
    { const lg = M.P.filter(p => { const a = pct(p.actualPct), q = pct(p.planPct); return a != null && q != null && q - a >= 0.5; }).length; if (lg) L.push(`📉 الفعلي أقل من المخطط: ${lg} مشروعاً`); }
    if (mgr && M.cost) L.push(`الكلفة الكلية: ${(M.cost / 1e9).toFixed(1)} مليار د.ع`);
    if (M.K.stop.length) { L.push('', `⛔ <b>المشاريع المتوقفة (${M.K.stop.length})</b>`); M.K.stop.slice(0, 30).forEach(p => L.push('• ' + pl(p))); if (M.K.stop.length > 30) L.push(`… و${M.K.stop.length - 30} غيرها`); }
    L.push('', `📄 <b>تقارير المقيمين لشهر ${mLabel(M.pm)}</b>: وصل ${M.got} من ${M.want}`);
    if (M.miss.length) { L.push('لم يصل تقرير:'); M.miss.slice(0, 25).forEach(p => L.push('• ' + pl(p))); if (M.miss.length > 25) L.push(`… و${M.miss.length - 25} غيرها`); }
    return L.join('\n');
  }
  async function send1(id, text) { for (let i = 0; i < text.length; i += 3900) { let part = text.slice(i, i + 3900); if (i + 3900 < text.length) { const k = part.lastIndexOf('\n'); if (k > 2000) { part = part.slice(0, k); i -= 3900 - k; } } await api('sendMessage', { chat_id: id, text: part, parse_mode: 'HTML', disable_web_page_preview: true }); } }
  /* 2.39.0 Google Chat (مساحات حساب القسم في Google Workspace): رابط Webhook لكل مساحة، يُحفظ مشفّراً كرمز البوت ولا يعود إلى الواجهة.
     التليغرام محجوب في العراق؛ Google Chat يصل لأن البرنامج يصل إلى Google أصلاً. */
  const GCRX = /^https:\/\/chat\.googleapis\.com\/v1\/spaces\/[A-Za-z0-9_-]+\/messages\?[^\s]*key=[^\s&]+[^\s]*token=[^\s&]+/;
  const gcText = h => String(h).replace(/<b>([\s\S]*?)<\/b>/g, '*$1*').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  async function gcPost(url, text) {
    let r; try { r = await req(url, { text }); } catch (e) { throw new Error('تعذّر الاتصال بـ Google Chat — تحقق من الإنترنت في هذه الحاسبة (' + String(e.message).slice(0, 60) + ')'); }
    if (r.status >= 200 && r.status < 300) return true;
    const m = String(r.json && r.json.error && r.json.error.message || r.status);
    throw new Error(r.status === 403 || r.status === 401 ? 'رفض Google الرابط — قد يكون مسؤول Workspace أوقف Webhooks أو حُذف الرابط من المساحة' : r.status === 404 ? 'رابط المساحة غير موجود (حُذف أو نُسخ ناقصاً)' : r.status === 429 ? 'رسائل كثيرة — يعاد الإرسال لاحقاً' : 'ردّ Google Chat: ' + m.slice(0, 120));
  }
  async function sendTo(r, html) { if ((r.kind || 'tg') === 'gchat') { const u = dec(r.url), tx = gcText(html); for (let i = 0; i < tx.length; i += 3900) await gcPost(u, tx.slice(i, i + 3900)); return; } await send1(r.id, html); }
  async function addGchat(title, url, role) {
    url = String(url || '').trim(); title = String(title || '').trim().slice(0, 60) || 'مساحة Google Chat'; role = role === 'mgr' ? 'mgr' : 'grp';
    if (!(GCRX.test(url) || (process.env.UNI_GC_TEST && /^http:\/\/127\.0\.0\.1:\d+\/v1\/spaces\//.test(url)))) return { error: 'الرابط ليس رابط Webhook لـ Google Chat — يبدأ بـ https://chat.googleapis.com/v1/spaces/ وفيه key و token' };
    try { await gcPost(url, '✅ *تم ربط هذه المساحة ببرنامج الشؤون الهندسية*\n' + (role === 'mgr' ? 'ستصل إلى هنا الإشعارات كاملة (مدير القسم).' : 'ستصل إلى هنا الإشعارات اليومية بالمواقف والمشاريع المتوقفة والتقارير الشهرية (دون مبالغ).')); } catch (e) { return { error: e.message }; }
    const c = load(), u2 = dec; c.recips = (c.recips || []).filter(x => !(x.kind === 'gchat' && u2(x.url) === url));
    c.recips.push({ id: 'g' + crypto.randomBytes(4).toString('hex'), kind: 'gchat', url: enc(url), title, role, at: Date.now() }); delete c.err; save(c); return { ok: true, state: state() };
  }
  async function broadcast(fn) { const c = load(), out = { sent: 0, failed: [] }; for (const r of c.recips || []) { if ((r.kind || 'tg') === 'tg' && !c.tok) continue; try { await sendTo(r, fn(r.role === 'mgr')); out.sent++; } catch (e) { out.failed.push((r.title || r.id) + ': ' + e.message); } } return out; }
  async function sendDaily(now) { now = now || new Date(); const r = await broadcast(m => daily(now, m)); const c = load(); if (r.sent) c.lastDaily = day(now); c.err = r.failed.join(' | '); save(c); ctx.notify && ctx.notify(state()); return r; }
  /* فحص دوري خفيف (كل 10 دقائق): الموقف اليومي مرة في اليوم بعد الساعة المختارة، وتوقف مشروع، ووصول تقرير شهري جديد.
     أول فحص يحفظ الحالة فقط فلا تُرسل رسائل قديمة دفعة واحدة. */
  let busy = false;
  async function tick(now) {
    now = now || new Date(); const c = load(); if (busy || !(c.wa || c.ppl || (c.recips || []).some(r => (r.kind || 'tg') === 'gchat' || c.tok))) return { skip: true }; busy = true;
    try {
      let ppl = 0; try { ppl = scanPeople(now); } catch (e) { ctx.log && ctx.log('people: ' + e.message); }
      const M = model(now), stopNow = M.K.stop.map(p => String(p.fileNo)), recIds = M.R.map(r => String(r.id || '')).filter(Boolean), out = { people: ppl };
      if (Array.isArray(c.stopSeen)) { const prev = new Set(c.stopSeen), nw = M.K.stop.filter(p => !prev.has(String(p.fileNo)));
        if (nw.length && c.wa && ctx.remind) ctx.remind('stop', gcText(`⛔ <b>توقف ${nw.length > 1 ? nw.length + ' مشاريع' : 'مشروع'}</b>\n` + nw.slice(0, 20).map(p => '• ' + pl(p)).join('\n')));
        if (nw.length) out.stop = await broadcast(() => `⛔ <b>توقف ${nw.length > 1 ? nw.length + ' مشاريع' : 'مشروع'}</b>\n` + nw.slice(0, 20).map(p => '• ' + pl(p) + (p.contractor ? '\nالمقاول: ' + esc(p.contractor) : '')).join('\n')); }
      if (Array.isArray(c.mrSeen)) { const prev = new Set(c.mrSeen), nw = M.R.filter(r => r.id && !prev.has(String(r.id))).slice(0, 15);
        if (nw.length) out.mr = await broadcast(() => `📄 <b>وصل ${nw.length > 1 ? nw.length + ' تقارير شهرية' : 'تقرير شهري'} من المقيمين</b>\n` + nw.map(r => { const p = ctx.match(r, M.P), a = pct(r.actualPct), q = pct(r.plannedPct);
          return '• ' + (p ? pl(p) : esc(r.project || '')) + ` — شهر ${esc(mLabel(r.month))}` + (r.resident ? ` — المقيم: ${esc(r.resident)}` : '') + (a != null ? `\n  الفعلي ${a.toFixed(0)}%` + (q != null ? ` / المخطط ${q.toFixed(0)}%` : '') : ''); }).join('\n')); }
      const c2 = load(); c2.stopSeen = stopNow; c2.mrSeen = recIds.slice(-3000); save(c2);
      const today = day(now), h = c2.hour == null ? 8 : c2.hour;
      if (c2.lastDaily !== today && now.getHours() >= h && (c2.recips || []).length) out.daily = await sendDaily(now);
      if (c2.wa && c2.lastWa !== today && c2.waAsked !== today && now.getHours() >= h && ctx.remind) { const c3 = load(); c3.waAsked = today; save(c3); ctx.remind('daily', waText(false, now)); out.wa = true; }
      return out;
    } catch (e) { ctx.log && ctx.log(String(e.message || e).replace(/bot\d+:[\w-]+/g, 'bot…')); return { error: e.message }; } finally { busy = false; }
  }
  async function test() { return sendDaily(new Date()); }
  return { state, setToken, link, unlink, setHour, tick, test, daily, model, setWaIn, waIn, addGchat, recent: d => { const n = scanPeople(new Date(), d || 7); return { ok: true, n, state: state() }; }, waText, setWa, waSent, setMgrPhone, mgrPhone, setPpl, scanPeople, qGet, qDone };
};
