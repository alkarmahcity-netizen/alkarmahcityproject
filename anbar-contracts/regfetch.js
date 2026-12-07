'use strict';
/* البحث في دائرة تسجيل الشركات (tasjeel.mot.gov.iq/sh2) كما يبحث الموظف: تُفتح صفحة نوع الشركة في نافذة مخفية،
   ويُكتب نص البحث في خانة «اسم الشركة» ويُضغط «بحث»، ثم يُقرأ جدول النتيجة. صفحة واحدة في كل مرة، مع مهلة بين الطلبات. */
const MAX_ROWS = 3000;
const READ = `(() => { const t = document.querySelector('table'); if (!t) return { head: [], rows: [], total: 0 };
  const R = [...t.rows], cell = c => c.innerText.replace(/\\s+/g, ' ').trim();
  return { head: R.length ? [...R[0].cells].map(cell) : [], rows: R.slice(1, ${MAX_ROWS + 1}).map(r => [...r.cells].map(cell)), total: Math.max(0, R.length - 1) }; })()`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
function withTimeout(p, ms, msg) { return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(msg)), ms))]); }

/* jobs: [{ id, term, kinds: [مفتاح] }]؛ urls: { مفتاح: رابط }؛ progress(id, kind, حالة, عدد)؛ shouldStop() */
async function search(BrowserWindow, jobs, urls, progress, opts) {
  const o = opts || {}, out = [];
  const w = new BrowserWindow({ show: false, width: 1300, height: 900, webPreferences: { partition: 'tasjeel', sandbox: true, contextIsolation: true, nodeIntegration: false } });
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  const loaded = () => new Promise(res => { const done = () => { w.webContents.removeListener('did-fail-load', fail); res(true); }; const fail = (_e, code, desc, _u, main) => { if (main) { w.webContents.removeListener('did-finish-load', done); res(new Error(desc || 'تعذّر فتح الصفحة')); } }; w.webContents.once('did-finish-load', done); w.webContents.on('did-fail-load', fail); });
  try {
    for (const job of jobs) {
      if (o.shouldStop && o.shouldStop()) break;
      const res = { id: job.id, term: job.term, results: {} };
      for (const k of job.kinds) {
        if (o.shouldStop && o.shouldStop()) break;
        progress && progress(job.id, k, 'loading', 0);
        try {
          await withTimeout(w.loadURL(urls[k]), o.timeout || 60000, 'انتهت مهلة فتح الصفحة');
          const has = await w.webContents.executeJavaScript('!!(document.querySelector("#txt_search") && document.querySelector("#btn_search"))');
          if (!has) throw new Error('لم تظهر خانة البحث في الصفحة');
          const nav = loaded();
          await w.webContents.executeJavaScript('(() => { const i = document.querySelector("#txt_search"); i.value = ' + JSON.stringify(String(job.term)) + '; document.querySelector("#btn_search").click(); return true; })()');
          const r = await withTimeout(nav, o.timeout || 60000, 'انتهت مهلة البحث'); if (r instanceof Error) throw r;
          const t = await w.webContents.executeJavaScript(READ);
          res.results[k] = { head: t.head.map(String), rows: t.rows.map(x => x.map(String)), total: t.total, cut: t.total > MAX_ROWS };
          progress && progress(job.id, k, 'done', t.total);
        } catch (e) { res.results[k] = { error: e.message, head: [], rows: [] }; progress && progress(job.id, k, 'error', 0, e.message); }
        await sleep(o.gap == null ? 800 : o.gap);
      }
      out.push(res);
    }
  } finally { try { w.destroy(); } catch (_) {} }
  return out;
}
module.exports = { search, READ, MAX_ROWS };
