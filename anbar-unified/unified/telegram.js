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
  function state() { const c = load(); return { has: !!c.tok, bot: c.bot || '', hour: c.hour == null ? 8 : c.hour, last: c.lastDaily || '', recips: (c.recips || []).map(x => ({ id: String(x.id), title: x.title || '', role: x.role })), linking: !!linking, err: c.err || '' }; }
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
    if (M.avgA != null) L.push(`متوسط الإنجاز (غير المنجزة): الفعلي ${M.avgA.toFixed(1)}% / المخطط ${M.avgP.toFixed(1)}%`);
    if (mgr && M.cost) L.push(`الكلفة الكلية: ${(M.cost / 1e9).toFixed(1)} مليار د.ع`);
    if (M.K.stop.length) { L.push('', `⛔ <b>المشاريع المتوقفة (${M.K.stop.length})</b>`); M.K.stop.slice(0, 30).forEach(p => L.push('• ' + pl(p))); if (M.K.stop.length > 30) L.push(`… و${M.K.stop.length - 30} غيرها`); }
    L.push('', `📄 <b>تقارير المقيمين لشهر ${mLabel(M.pm)}</b>: وصل ${M.got} من ${M.want}`);
    if (M.miss.length) { L.push('لم يصل تقرير:'); M.miss.slice(0, 25).forEach(p => L.push('• ' + pl(p))); if (M.miss.length > 25) L.push(`… و${M.miss.length - 25} غيرها`); }
    return L.join('\n');
  }
  async function send1(id, text) { for (let i = 0; i < text.length; i += 3900) { let part = text.slice(i, i + 3900); if (i + 3900 < text.length) { const k = part.lastIndexOf('\n'); if (k > 2000) { part = part.slice(0, k); i -= 3900 - k; } } await api('sendMessage', { chat_id: id, text: part, parse_mode: 'HTML', disable_web_page_preview: true }); } }
  async function broadcast(fn) { const c = load(), out = { sent: 0, failed: [] }; for (const r of c.recips || []) { try { await send1(r.id, fn(r.role === 'mgr')); out.sent++; } catch (e) { out.failed.push((r.title || r.id) + ': ' + e.message); } } return out; }
  async function sendDaily(now) { now = now || new Date(); const r = await broadcast(m => daily(now, m)); const c = load(); if (r.sent) c.lastDaily = day(now); c.err = r.failed.join(' | '); save(c); ctx.notify && ctx.notify(state()); return r; }
  /* فحص دوري خفيف (كل 10 دقائق): الموقف اليومي مرة في اليوم بعد الساعة المختارة، وتوقف مشروع، ووصول تقرير شهري جديد.
     أول فحص يحفظ الحالة فقط فلا تُرسل رسائل قديمة دفعة واحدة. */
  let busy = false;
  async function tick(now) {
    now = now || new Date(); const c = load(); if (busy || !c.tok || !(c.recips || []).length) return { skip: true }; busy = true;
    try {
      const M = model(now), stopNow = M.K.stop.map(p => String(p.fileNo)), recIds = M.R.map(r => String(r.id || '')).filter(Boolean), out = {};
      if (Array.isArray(c.stopSeen)) { const prev = new Set(c.stopSeen), nw = M.K.stop.filter(p => !prev.has(String(p.fileNo)));
        if (nw.length) out.stop = await broadcast(() => `⛔ <b>توقف ${nw.length > 1 ? nw.length + ' مشاريع' : 'مشروع'}</b>\n` + nw.slice(0, 20).map(p => '• ' + pl(p) + (p.contractor ? '\nالمقاول: ' + esc(p.contractor) : '')).join('\n')); }
      if (Array.isArray(c.mrSeen)) { const prev = new Set(c.mrSeen), nw = M.R.filter(r => r.id && !prev.has(String(r.id))).slice(0, 15);
        if (nw.length) out.mr = await broadcast(() => `📄 <b>وصل ${nw.length > 1 ? nw.length + ' تقارير شهرية' : 'تقرير شهري'} من المقيمين</b>\n` + nw.map(r => { const p = ctx.match(r, M.P), a = pct(r.actualPct), q = pct(r.plannedPct);
          return '• ' + (p ? pl(p) : esc(r.project || '')) + ` — شهر ${esc(mLabel(r.month))}` + (r.resident ? ` — المقيم: ${esc(r.resident)}` : '') + (a != null ? `\n  الفعلي ${a.toFixed(0)}%` + (q != null ? ` / المخطط ${q.toFixed(0)}%` : '') : ''); }).join('\n')); }
      const c2 = load(); c2.stopSeen = stopNow; c2.mrSeen = recIds.slice(-3000); save(c2);
      const today = day(now), h = c2.hour == null ? 8 : c2.hour;
      if (c2.lastDaily !== today && now.getHours() >= h) out.daily = await sendDaily(now);
      return out;
    } catch (e) { ctx.log && ctx.log(String(e.message || e).replace(/bot\d+:[\w-]+/g, 'bot…')); return { error: e.message }; } finally { busy = false; }
  }
  async function test() { return sendDaily(new Date()); }
  return { state, setToken, link, unlink, setHour, tick, test, daily, model };
};
