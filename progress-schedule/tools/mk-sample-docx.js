// يبني ملف Word فيه جدول كميات (مثال ولاختبار استيراد Word): node tools/mk-sample-docx.js out.docx
const JSZip = require('jszip');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const run = t => `<w:r><w:rPr><w:rtl/><w:sz w:val="20"/></w:rPr><w:t xml:space="preserve">${esc(t)}</w:t></w:r>`;
const cell = (t, o = {}) => `<w:tc><w:tcPr><w:tcW w:w="${o.w || 1200}" w:type="dxa"/>${o.span ? `<w:gridSpan w:val="${o.span}"/>` : ''}${o.vm === 'r' ? '<w:vMerge w:val="restart"/>' : o.vm === 'c' ? '<w:vMerge/>' : ''}${o.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.fill}"/>` : ''}</w:tcPr><w:p><w:pPr><w:bidi/><w:jc w:val="${o.jc || 'center'}"/></w:pPr>${String(t).split('\n').map(run).join('<w:r><w:br/></w:r>')}</w:p></w:tc>`;
const W = [600, 4600, 800, 1100, 1300, 1700];
const head = [['ت', { vm: 'r' }], ['وصف الفقرة', { vm: 'r' }], ['الوحدة', { vm: 'r' }], ['الكمية', { vm: 'r' }], ['سعر الوحدة', { span: 1 }], ['المبلغ (دينار)', { vm: 'r' }]];
const head2 = [['', { vm: 'c' }], ['', { vm: 'c' }], ['', { vm: 'c' }], ['', { vm: 'c' }], ['رقماً', {}], ['', { vm: 'c' }]];
const tr = cells => `<w:tr>${cells.map(([t, o], k) => cell(t, Object.assign({ w: W[k] }, o))).join('')}</w:tr>`;
const row = (a, b, c, d, e, f) => tr([[a, {}], [b, { jc: 'right' }], [c, {}], [d, {}], [e, {}], [f, {}]]);
const hrow = t => `<w:tr>${cell('', { w: W[0] })}${cell(t, { w: W.slice(1).reduce((x, y) => x + y), span: 5, jc: 'right', fill: 'DDE9F6' })}</w:tr>`;
const tbl = rows => `<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="0" w:type="auto"/><w:tblBorders><w:top w:val="single" w:sz="4"/><w:left w:val="single" w:sz="4"/><w:bottom w:val="single" w:sz="4"/><w:right w:val="single" w:sz="4"/><w:insideH w:val="single" w:sz="4"/><w:insideV w:val="single" w:sz="4"/></w:tblBorders></w:tblPr><w:tblGrid>${W.map(w => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${rows.join('')}</w:tbl>`;
const para = t => `<w:p><w:pPr><w:bidi/><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:rtl/><w:b/><w:sz w:val="28"/></w:rPr><w:t>${esc(t)}</w:t></w:r></w:p>`;
const t1 = tbl([tr(head), tr(head2), hrow('الباب الأول — الأعمال الترابية'),
  row(1, 'حفريات بالتربة لمختلف الأعماق مع نقل النواتج الى المقالع المعتمدة', 'م3', '1,500', '4,000', '6,000,000'),
  row(2, 'دفن بالتراب النظيف بطبقات 25 سم مع الرش والحدل', 'م3', '2,000', '3,500', '7,000,000'),
  hrow('الباب الثاني — أعمال الطرق'),
  row(3, 'طبقة السب بيس بسمك 25 سم', 'م2', '5,000', '8,000', '40,000,000')]);
const t2 = tbl([tr(head), tr(head2),
  row(4, 'طبقة الإسفلت الرابطة بسمك 6 سم', 'م2', '5,000', '12,000', '60,000,000'),
  row(5, 'كربستون مسبق الصب', 'م.ط', '1,200', '25,000', '30,000,000'),
  row(6, 'تخطيط الطريق بالصبغ العاكس', 'م.ط', '3,000', '2,000', '6,000,000'),
  tr([['', {}], ['المجموع الكلي', { jc: 'right' }], ['', {}], ['', {}], ['', {}], ['149,000,000', {}]])]);
const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${para('جدول الكميات — مثال لمشروع طريق')}${t1}<w:p><w:r><w:br w:type="page"/></w:r></w:p>${t2}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1000" w:right="900" w:bottom="1000" w:left="900"/><w:bidi/></w:sectPr></w:body></w:document>`;
const zip = new JSZip();
zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
zip.file('word/document.xml', doc);
const make = () => zip.generateAsync({ type: 'nodebuffer' });
module.exports = make;
if (require.main === module) make().then(b => require('fs').writeFileSync(process.argv[2], b));
