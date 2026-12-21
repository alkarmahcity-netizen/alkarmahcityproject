/* اختبار وارد السلف وأوامر التغيير في Code.gs بمحاكاة خدمات Apps Script: node tests/inbox.js */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), assert = require('assert');
let files = {}, folders = {}, seq = 0, mails = [];
const mkFile = (name, bytes, mime, parent) => { const id = 'f' + (++seq); const f = { id, name, bytes: Buffer.from(bytes), mime, trashed: false, parent,
  getId: () => id, getName: () => f.name, getUrl: () => 'https://drive/' + id, getBlob: () => ({ getBytes: () => [...f.bytes], getDataAsString: () => f.bytes.toString('utf8'), name: f.name }),
  setContent: s => { f.bytes = Buffer.from(s); }, setTrashed: t => { f.trashed = t; }, addViewer: () => {} }; files[id] = f; return f; };
const mkFolder = (name, parent) => { const id = 'd' + (++seq); const d = { id, name, parent,
  getFoldersByName: n => { const L = Object.values(folders).filter(x => x.parent === id && x.name === n); return { hasNext: () => L.length > 0, next: () => L.shift() }; },
  createFolder: n => mkFolder(n, id), getFilesByName: n => { const L = Object.values(files).filter(x => x.parent === id && x.name === n && !x.trashed); return { hasNext: () => L.length > 0, next: () => L.shift() }; },
  createFile: (a, b, c) => typeof a === 'string' ? mkFile(a, b, c, id) : mkFile(a.name, a.bytes, a.mime, id), getUrl: () => 'https://drive/' + id, addViewer: () => {} }; folders[id] = d; return d; };
const root = mkFolder('root', null);
const ctx = {
  DriveApp: { getRootFolder: () => root, getFolderById: id => folders[id], getFileById: id => { if (!files[id]) throw new Error('no file'); return files[id]; } },
  Utilities: { base64Decode: s => [...Buffer.from(s, 'base64')], base64Encode: b => Buffer.from(b).toString('base64'), newBlob: (bytes, mime, name) => ({ bytes, mime, name }),
    computeDigest: (_a, s) => [...crypto.createHash('md5').update(s, 'utf8').digest()], DigestAlgorithm: { MD5: 1 }, Charset: { UTF_8: 1 } },
  MailApp: { sendEmail: o => mails.push(o) }, LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
  ContentService: { createTextOutput: s => ({ s, setMimeType() { return this; } }), MimeType: { JSON: 1 } }, HtmlService: {}
};
const src = fs.readFileSync(path.join(__dirname, '..', 'Code.gs'), 'utf8').replace("'ضع-بريد-القسم-هنا'", "'dept@example.org'").replace("'ضع-رمز-لوحة-القسم-هنا'", "'DASH'").replace("'ضع-رمز-إرسال-المهندسين-هنا'", "'SEND'");
const api = new Function(...Object.keys(ctx), src + ';return {doPost};')(...Object.values(ctx));
const post = o => JSON.parse(api.doPost({ postData: { contents: JSON.stringify(o) } }).s);
const pdf = 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4 test').toString('base64');
const xlsx = Buffer.from('PK fake xlsx').toString('base64');

assert.strictEqual(post({ action: 'ping', sendCode: 'SEND' }).ok, true);
assert.match(post({ action: 'ping', sendCode: 'x' }).error, /رمز الإرسال/);
assert.match(post({ action: 'submit', sendCode: 'DASH', kind: 'ad' }).error, /رمز الإرسال/);   // رمز اللوحة لا يرسل
assert.match(post({ action: 'inbox', code: 'SEND' }).error, /رمز الدخول/);                     // ورمز الإرسال لا يقرأ الوارد
const meta = { project: 'إنشاء مدرسة ١٨ صف', company: 'شركة س', contractNo: '91 لسنة 2026', fileNo: '245', no: '3', date: '2026-12-20', final: false, cumulative: 120000000, prev: 70000000, net: 50000000, amount: 837089500 };
let r = post({ action: 'submit', sendCode: 'SEND', kind: 'ad', meta, sender: 'م. علي', pdf, xlsx, json: '{"a":1}' });
assert.strictEqual(r.ok, true, JSON.stringify(r));
assert.strictEqual(mails.length, 1); assert.match(mails[0].subject, /سلفة رقم 3/); assert.strictEqual(mails[0].attachments.length, 2); assert.match(mails[0].htmlBody, /120,000,000/);
r = post({ action: 'submit', sendCode: 'SEND', kind: 'co', meta: { project: 'طريق', no: '1', del: 100, add: 500, nw: 200, effect: 600 }, sender: 'م. سعد', pdf });
assert.strictEqual(r.ok, true);
let L = post({ action: 'inbox', code: 'DASH', kind: 'ad' });
assert.strictEqual(L.records.length, 1); const a = L.records[0];
assert.strictEqual(a.contractNo, '91 لسنة 2026'); assert.strictEqual(a.cumulative, '120000000'); assert.strictEqual(a.final, false); assert.strictEqual(a.projectKey, 'p:انشاء مدرسه 18 صف|91/2026|شركه س');
assert.strictEqual(post({ action: 'inbox', code: 'DASH' }).records.length, 2);
const f = post({ action: 'ifile', code: 'DASH', id: a.xlsxId }); assert.strictEqual(Buffer.from(f.b64, 'base64').toString(), 'PK fake xlsx');
assert.match(post({ action: 'ifile', code: 'DASH', id: 'f1' }).error || '', /غير مسجّل|غير/);
assert.strictEqual(post({ action: 'take', code: 'DASH', id: a.id, by: 'اللجنة' }).ok, true);
assert.ok(post({ action: 'inbox', code: 'DASH', kind: 'ad' }).records[0].taken);
// إعادة إرسال السلفة نفسها: سجل واحد، الملفات القديمة في سلة المحذوفات، وتعود جديدة
r = post({ action: 'submit', sendCode: 'SEND', kind: 'ad', meta: Object.assign({}, meta, { cumulative: 125000000 }), sender: 'م. علي', pdf, xlsx });
L = post({ action: 'inbox', code: 'DASH', kind: 'ad' }).records;
assert.strictEqual(L.length, 1); assert.strictEqual(L[0].cumulative, '125000000'); assert.ok(!L[0].taken); assert.strictEqual(L[0].resent, 1);
assert.ok(files[a.pdfId].trashed && files[a.xlsxId].trashed);
assert.match(post({ action: 'submit', sendCode: 'SEND', kind: 'ad', meta: { project: 'x' }, pdf }).error, /رقم السلفة فارغ/);
assert.match(post({ action: 'submit', sendCode: 'SEND', kind: 'zz', meta, pdf }).error, /نوع/);
// الحذف: يُزال من السجل وملفاته الى سلة المحذوفات، ويحتاج رمز اللوحة
assert.match(post({ action: 'idel', code: 'SEND', id: L[0].id }).error, /رمز الدخول/);
const del = L[0];
assert.strictEqual(post({ action: 'idel', code: 'DASH', id: del.id }).ok, true);
assert.strictEqual(post({ action: 'inbox', code: 'DASH', kind: 'ad' }).records.length, 0);
assert.ok(files[del.pdfId].trashed && files[del.xlsxId].trashed);
assert.strictEqual(post({ action: 'idel', code: 'DASH', id: del.id }).gone, true);
assert.strictEqual(post({ action: 'inbox', code: 'DASH' }).records.length, 1);   // أمر التغيير باقٍ
// ملف JSON يُحفظ معرّفه ويُحذف مع المعاملة
r = post({ action: 'submit', sendCode: 'SEND', kind: 'ad', meta: Object.assign({}, meta, { no: '4' }), sender: 'م. علي', pdf, json: '{"b":2}' });
const j4 = post({ action: 'inbox', code: 'DASH', kind: 'ad' }).records[0]; assert.ok(files[j4.jsonId]);
post({ action: 'idel', code: 'DASH', id: j4.id }); assert.ok(files[j4.jsonId].trashed && files[j4.pdfId].trashed);
console.log('inbox tests passed');
