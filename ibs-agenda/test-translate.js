// اختبار المترجم: خادم وهمي بشكل Claude Messages API، ثم ترجمة أجندة كاملة من الواجهة
const { _electron } = require('playwright');
const http = require('http'), path = require('path'), fs = require('fs');
const OUT = process.argv[2]; const DATA = path.join(OUT, 'data-tr'); fs.mkdirSync(OUT, { recursive: true });
const seen = [];
const srv = http.createServer((rq, rs) => {
  let b = ''; rq.on('data', c => b += c); rq.on('end', () => {
    const body = JSON.parse(b || '{}'); seen.push({ path: rq.url, headers: rq.headers, body });
    if (rq.headers['authorization'] !== 'Bearer sk-ant-test-123') { rs.writeHead(401, { 'content-type': 'application/json' }); return rs.end(JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } })); }
    const u = body.messages[0].content; const items = JSON.parse(u.slice(u.indexOf('Items (JSON):') + 13));
    const translations = items.map(x => ({ id: x.id, text: '[' + x.kind + '] ' + x.text.length + ' chars' }));
    rs.writeHead(200, { 'content-type': 'application/json' });
    rs.end(JSON.stringify({ id: 'msg_test', type: 'message', role: 'assistant', model: body.model, stop_reason: 'end_turn', stop_sequence: null,
      content: [{ type: 'text', text: JSON.stringify({ translations }) }], usage: { input_tokens: 10, output_tokens: 10 } }));
  });
});
srv.listen(0, async () => {
  const env = { ...process.env, IBS_DATA_DIR: DATA, ANTHROPIC_BASE_URL: 'http://127.0.0.1:' + srv.address().port };
  delete env.HTTPS_PROXY; delete env.https_proxy;
  const app = await _electron.launch({ executablePath: require('electron'), args: [__dirname, '--no-sandbox'], env });
  const errs = [];
  const w = await app.firstWindow(); w.on('pageerror', e => errs.push(e.message)); w.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await w.setViewportSize({ width: 1400, height: 860 });
  await w.waitForSelector('.pcard');
  await w.click('.pcard:has-text("اليوم الأول")'); await w.waitForSelector('#tab-content .box'); await w.waitForTimeout(800);
  // نافذة الإعدادات: مفتاح خاطئ ثم صحيح
  await w.click('#btnTr'); await w.click('#trMenu button[data-tr=cfg]'); await w.waitForSelector('.eng');
  await w.click('.eng input[value=claude]');
  await w.fill('.key-in', 'sk-ant-wrong'); await w.click('.row-btns button.primary'); await w.waitForTimeout(300);
  await w.click('.row-btns >> text=اختبار'); await w.waitForFunction(() => /✓|✕/.test(document.querySelector('.test-res').textContent));
  console.log('test wrong key:', await w.textContent('.test-res'));
  await w.fill('.key-in', 'sk-ant-test-123'); await w.click('.row-btns button.primary'); await w.waitForTimeout(300);
  await w.click('.row-btns >> text=اختبار'); await w.waitForFunction(() => /✓|✕/.test(document.querySelector('.test-res').textContent));
  console.log('test good key:', await w.textContent('.test-res'));
  await w.screenshot({ path: path.join(OUT, 'tr-settings.png') });
  await w.click('text=اعتماد المحرك المختار'); await w.waitForTimeout(300);
  const st = JSON.parse(fs.readFileSync(path.join(DATA, 'settings.json'), 'utf8'));
  console.log('stored engine', st.tr.engine, 'key stored in clear?', JSON.stringify(st).includes('sk-ant-test-123'));
  console.log('settings:get leaks tr?', 'tr' in await w.evaluate(() => window.ibs.settings()));
  // إعادة ترجمة كل النصوص إلى الإنكليزية
  const n0 = seen.length;
  await w.click('#btnTr'); await w.click('#trMenu button[data-tr="ar-en!"]'); await w.click('.mfoot button.primary');
  await w.waitForFunction(() => /تمت ترجمة/.test(document.querySelector('#toast').textContent), null, { timeout: 60000 });
  console.log('toast:', await w.textContent('#toast'));
  const reqs = seen.slice(n0);
  console.log('requests', reqs.length, 'model', reqs[0].body.model, 'beta', reqs[0].headers['anthropic-beta'], 'fallbacks', reqs[0].body.fallbacks, 'format', reqs[0].body.output_config.format.type, 'effort', reqs[0].body.output_config.effort);
  const u = reqs[0].body.messages[0].content;
  console.log('glossary lines', (u.split('Glossary')[1] || '').split('\n').length, '| context:', u.split('\n').find(l => l.startsWith('Document:')));
  const kinds = {}; for (const r of reqs) { const c = r.body.messages[0].content; for (const x of JSON.parse(c.slice(c.indexOf('Items (JSON):') + 13))) kinds[x.kind] = (kinds[x.kind] || 0) + 1; }
  console.log('kinds', JSON.stringify(kinds));
  await w.waitForTimeout(800);
  const d = await w.evaluate(async () => { const l = await window.ibs.list(); const p = l.find(x => /الأول/.test(x.name)); return window.ibs.get(p.id); });
  const s1 = d.sections[1].blocks.find(b => b.groups);
  console.log('sample en:', s1.title.en, '|', s1.groups[0].entries[0].name.en);
  console.log('errors', errs.length ? errs : 'none');
  await app.close(); srv.close();
});
