'use strict';
/* جلب قوائم منصة وزارة التخطيط (blacklist.mop.gov.iq) كما يتصفحها الموظف:
   تُفتح صفحة القائمة في نافذة مخفية، ويُختار «الكل» من قائمة «إظهار … مُدخل» في الصفحة نفسها،
   ثم تُقرأ صفوف الجدول. إن لم يتوفر «الكل» تُقلَّب الصفحات بزر «التالي». */
/* يُنفَّذ داخل الصفحة (نص مستقل لا يعتمد على شيء من البرنامج) */
const PAGE_SCRIPT = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const nums = () => { const t = (document.querySelector('.dataTables_info') || {}).textContent || ''; return (t.match(/[\\d,٬]+/g) || []).map(x => +x.replace(/[,٬]/g, '')); };
  const rows = () => [...document.querySelectorAll('table.wpDataTable tbody tr')].map(r => [...r.cells].map(c => c.textContent.replace(/\\s+/g, ' ').trim()));
  const head = () => [...document.querySelectorAll('table.wpDataTable thead th')].map(x => x.textContent.replace(/\\s+/g, ' ').trim());
  const busy = () => { const p = document.querySelector('.dataTables_processing'); return p && getComputedStyle(p).display !== 'none'; };
  let t0 = Date.now();
  while (!(document.querySelector('table.wpDataTable tbody tr') && nums().length >= 3) && Date.now() - t0 < 60000) await sleep(300);
  const total = nums()[2] || 0;
  if (!total) return { error: 'لم يظهر جدول القائمة في الصفحة', head: head(), rows: [], total: 0 };
  const sel = document.querySelector('.dataTables_length select');
  if (sel && [...sel.options].some(o => o.value === '-1')) {
    sel.value = '-1'; sel.dispatchEvent(new Event('change', { bubbles: true }));
    t0 = Date.now();
    while (Date.now() - t0 < 120000) { await sleep(500); if (!busy() && rows().length >= total) return { head: head(), rows: rows(), total, how: 'all' }; }
  }
  /* تقليب الصفحات */
  const out = []; const seen = new Set();
  for (let i = 0; i < 400; i++) {
    const r = rows(), k = (r[0] || []).join('|'); if (seen.has(k)) break; seen.add(k); out.push(...r);
    const nx = document.querySelector('.paginate_button.next'); if (!nx || /disabled/.test(nx.className) || out.length >= total) break;
    nx.click(); t0 = Date.now(); while (Date.now() - t0 < 30000) { await sleep(300); const r2 = rows(); if (!busy() && r2.length && r2[0].join('|') !== k) break; }
  }
  return { head: head(), rows: out, total, how: 'pages' };
})()`;

/* Electron: BrowserWindow من main.js؛ urls: { مفتاح: رابط }؛ progress(k, حالة) */
async function fetchLists(BrowserWindow, urls, progress, opts) {
  const o = opts || {}, out = {};
  for (const [k, url] of Object.entries(urls)) {
    progress && progress(k, 'loading');
    const w = new BrowserWindow({ show: false, width: 1300, height: 900, webPreferences: { partition: 'mop', sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: true } });
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    try {
      await Promise.race([w.loadURL(url), new Promise((_, rej) => setTimeout(() => rej(new Error('انتهت مهلة فتح الصفحة')), o.loadTimeout || 90000))]);
      const r = await Promise.race([w.webContents.executeJavaScript(PAGE_SCRIPT, true), new Promise((_, rej) => setTimeout(() => rej(new Error('انتهت مهلة قراءة الجدول')), o.readTimeout || 240000))]);
      out[k] = r && typeof r === 'object' ? { head: (r.head || []).map(String), rows: (r.rows || []).map(x => (x || []).map(String)), total: +r.total || 0, how: r.how || '', error: r.error || '' } : { error: 'لا بيانات' };
    } catch (e) { out[k] = { error: e.message, head: [], rows: [] }; }
    finally { try { w.destroy(); } catch (_) {} }
    progress && progress(k, out[k].error ? 'error' : 'done', out[k]);
  }
  return out;
}
module.exports = { fetchLists, PAGE_SCRIPT };
