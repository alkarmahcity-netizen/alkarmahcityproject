'use strict';
/* يولّد app/letters.html (المخاطبات والمطالعات) من برنامج المخاطبات في النظام الموحد (anbar-unified/unified/app/lt.html)
   بكل تفاصيله، مع ترويسة قسم العقود بدل قسم الشؤون الهندسية.
   الاستعمال: node tools/build-letters.js [مسار lt.html]
   كل استبدال يُتحقق من وجوده، فإن تغيّر المصدر بما يمنع الاستبدال يتوقف البناء ولا يُكتب ملف ناقص. */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const SRC = process.argv[2] || path.join(ROOT, '..', 'anbar-unified', 'unified', 'app', 'lt.html');
const OUT = path.join(ROOT, 'app', 'letters.html');
const HEAD = path.join(ROOT, 'assets', 'letterhead-top.jpg');   // الترويسة: «قسم العقود» بخط ترويسة القسم الأصلية (من كتاب إحالة ممسوح) و Contracts Department

let s = fs.readFileSync(SRC, 'utf8');
const rep = (a, b, n) => {
  const c = s.split(a).length - 1;
  if (n != null ? c !== n : c < 1) throw new Error('الاستبدال «' + a.slice(0, 60) + '» وُجد ' + c + ' مرة (المتوقع ' + (n == null ? '1 أو أكثر' : n) + ')');
  s = s.split(a).join(b);
};

// ترويسة قسم الشؤون الهندسية الأصلية (للحث) تؤخذ من المصدر قبل استبدالها
const ENG_T = (/IMG_LHT='(data:image\/jpeg;base64,[A-Za-z0-9+/=]+)'/.exec(s) || [])[1], ENG_B = (/IMG_LHB='(data:image\/jpeg;base64,[A-Za-z0-9+/=]+)'/.exec(s) || [])[1];
if (!ENG_T || !ENG_B) throw new Error('لم تُعثر على ترويسة القسم الهندسي في المصدر');
const jpg = f => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(ROOT, 'assets', f)).toString('base64');
// صورة الترويسة العليا
const m = /IMG_LHT='data:image\/jpeg;base64,[A-Za-z0-9+/=]+'/.exec(s);
if (!m) throw new Error('لم تُعثر على صورة الترويسة IMG_LHT');
s = s.slice(0, m.index) + "IMG_LHT='data:image/jpeg;base64," + fs.readFileSync(HEAD).toString('base64') + "'" + s.slice(m.index + m[0].length);
// الترويسة السفلى: بريد قسم العقود cont@anbar.iq
const mb = /IMG_LHB='data:image\/jpeg;base64,[A-Za-z0-9+/=]+'/.exec(s);
if (!mb) throw new Error('لم تُعثر على صورة الترويسة السفلى IMG_LHB');
s = s.slice(0, mb.index) + "IMG_LHB='data:image/jpeg;base64," + fs.readFileSync(path.join(ROOT, 'assets', 'letterhead-bottom.jpg')).toString('base64') + "'" + s.slice(mb.index + mb[0].length);

// «صورة عنه الى»: قسم الشؤون الهندسية يبقى جهة يُرسل إليها، ويُحذف القسم نفسه
rep("'قسم العقود الحكومية / للتفضل بالاطلاع.',", '', 1);
const KEEP = '\u0000CC_ENG\u0000';
rep("'قسم الشؤون الهندسية / للتفضل بالاطلاع.'", "'" + KEEP + "'", 1);
// قاعدة التدقيق اللغوي «الشئون ← الشؤون» تبقى بمثالها
const KEEP2 = '\u0000SP_ENG\u0000';
rep('همزة على واو — «قسم الشؤون الهندسية»', KEEP2, 1);

// مدير قسم العقود ومدير شعبة التعاقدات (يُغيَّران من إعدادات المخاطبات)
rep("{name:'قاسم محمد رشيد',title:'مدير قسم الشؤون الهندسية'}", "{name:'مصطفى نازك نواف',title:'مدير قسم العقود'},{name:'وهب محمد كناص',title:'مدير شعبة التعاقدات'}", 1);
rep("name:x?x.name:'قاسم محمد رشيد'", "name:x?x.name:'مصطفى نازك نواف'", 1);
rep("'مدير قسم الشؤون الهندسية','مدير القسم الهندسي',", "'مدير قسم العقود',", 1);
rep('بترويسة القسم الهندسي', 'بترويسة قسم العقود', 1);
rep('/* لجان القسم الهندسي', '/* اللجان', 1);

// كل ما بقي: الترويسة، والعنوان، ورمز QR وشهادة التحقق، ووورد
rep('قسم الشؤون الهندسية', 'قسم العقود');
s = s.split(KEEP).join('قسم الشؤون الهندسية / للتفضل بالاطلاع.').split(KEEP2).join('همزة على واو — «قسم الشؤون الهندسية»');

// كتاب بلا جهة مخاطَبة (إعلان المناقصة): لا يُطبع سطر «الى /» في المعاينة ولا في Word (r.noTo)
rep('`<div class="to">${+PO().toHz', '`<div class="to"${r.noTo?\' style="display:none"\':\'\'}>${+PO().toHz', 1);
rep("else body.push(para(run((+o.toHz?'إلى':'الى')+' / '", "else if(!r.noTo)body.push(para(run((+o.toHz?'إلى':'الى')+' / '", 1);

/* الجهة المصدرة لكل كتاب (r.dept): الإنذار يصدر من قسم الشؤون القانونية والحث من قسم الشؤون الهندسية،
   وبقية الكتب من قسم العقود. الترويسة العليا والسفلى ونص شهادة QR تتبع الجهة في المعاينة والطباعة وWord */
rep('src="${IMG_LHT}" alt="جمهورية العراق - محافظة الأنبار - قسم العقود"><img class="lhb" src="${IMG_LHB}"', 'src="${lhImg(r,0)}" alt="جمهورية العراق - محافظة الأنبار - ${lhName(r)}"><img class="lhb" src="${lhImg(r,1)}"', 1);
rep("['word/media/lht.jpeg',b64(IMG_LHT.split(',')[1])]", "['word/media/lht.jpeg',b64(lhImg(r,0).split(',')[1])]", 1);
rep("b64(IMG_LHB.split(',')[1])", "b64(lhImg(r,1).split(',')[1])", 1);
rep("'قسم العقود<br>شهادة صحيحة'", "lhName(r)+'<br>شهادة صحيحة'", 1);
rep("run('قسم العقود - شهادة صحيحة'", "run(lhName(r)+' - شهادة صحيحة'", 1);
const DEPTS = { legal: { n: 'قسم الشؤون القانونية', t: jpg('letterhead-top-legal.jpg'), b: jpg('letterhead-bottom-legal.jpg') }, eng: { n: 'قسم الشؤون الهندسية', t: ENG_T, b: ENG_B } };
/* نموذج يملؤه الطرف الثاني أو مصرفه (تعهد، عطاء، ضمان، استمارة) أو العقد: الترويسة اختيارية (headOpt)، و«بلا ترويسة» (noHead) يرفع ترويسة القسم
   وأسفلها والعدد والتاريخ ورمز QR مع بقاء مواضعها فارغة (يُطبع على ورق الطرف الثاني). ما يصدر عن جهة التعاقد لا يحمل headOpt: ترويسته إلزامية */
rep("',IMG_LOGO=", "',CT_BLANK=" + JSON.stringify(jpg('letterhead-blank.jpg')) + ",noHd=r=>!!(r&&r.docForm&&r.headOpt&&r.noHead),CT_DEPTS=" + JSON.stringify(DEPTS) + ",lhImg=(r,b)=>{if(noHd(r))return CT_BLANK;const d=r&&CT_DEPTS[r.dept];return d?(b?d.b:d.t):(b?IMG_LHB:IMG_LHT);},lhName=r=>{const d=r&&CT_DEPTS[r.dept];return d?d.n:'قسم العقود';},IMG_LOGO=", 1);

/* سطر الجهة الرافعة تحت الترويسة في المطالعة: لا يُطبع افتراضياً (بلا)، ويُختار عند الحاجة شعبة من شعب القسم أو لجنة أو نص حر */
rep("committee:'',raise:'لجنة'}", "committee:'',raise:'none'}", 1);
rep("raise||'لجنة'", "raise||'none'", 5);
rep("const RAISE=[['لجنة','لجنة'],['شعبة','شعبة'],['مكتب مدير القسم','مكتب مدير القسم'],['custom','نص حر'],['none','بلا (لا يُطبع)']];",
    "const RAISE=[['none','بلا (لا يُطبع)'],['شعبة','شعبة'],['لجنة','لجنة'],['مكتب مدير القسم','مكتب مدير القسم'],['custom','نص حر']];", 1);
rep("const DEF_COMMS=['المتابعة لمشاريع قضاء الكرمة','المتابعة','أوامر الغيار','المدد الإضافية والتوقفات','تدقيق السلف','الاستلام الأولي','الاستلام النهائي','إطلاق التأمينات','الذرعة للأعمال المخفية','الكشف الموقعي'];",
    "const DEF_COMMS=['التعاقدات'];", 1);

/* نموذج وثيقة قياسية (r.docForm): بترويسة القسم نفسها والعدد والتاريخ، ثم عنوان النموذج في وسط السطر ونصه،
   بلا «الى /» ولا «م /» ولا عبارة الختام ولا توقيع مدير القسم (النماذج فيها مواضع تواقيعها) — في المعاينة والطباعة وPDF وWord */
{ const a = "${r.type==='note'?`<div class=\"ordt\">", z = "\n  ${r.greet&&", i = s.indexOf(a), j = s.indexOf(z, i);
  if (i < 0 || j < 0 || s.indexOf(a, i + 1) >= 0) throw new Error('لم يُعثر على مقطع الجهة والموضوع في المعاينة');
  s = s.slice(0, i) + '${r.docForm?`<div class="subj ftitle">${esc(r.subject||\'\')}</div>`:`' + s.slice(i, j) + '`}' + s.slice(j); }
rep("${closingOf(r)?`<div class=\"close\">", "${closingOf(r)&&!r.docForm?`<div class=\"close\">", 1);
rep("${multi?'':`<div class=\"sig\">${sigInner(r.sign)}</div>`}", "${multi||r.docForm?'':`<div class=\"sig\">${sigInner(r.sign)}</div>`}", 1);
rep("if(r.type==='note')body.push(para(run('(مذكرة)'", "if(r.docForm)body.push(para(run(r.subject||'',{sz:o.sjFz+2,b:1,f:SJF}),{jc:'center',before:Math.round(o.toMm*56.7),after:240,line:300}));else if(r.type==='note')body.push(para(run('(مذكرة)'", 1);
rep("else if(!r.noTo)body.push(para(run((+o.toHz?'إلى':'الى')+' / '", "else if(!r.noTo&&!r.docForm)body.push(para(run((+o.toHz?'إلى':'الى')+' / '", 1);
rep("if(r.subject&&(r.type!=='order'||+o.orSj))body.push(", "if(r.subject&&!r.docForm&&(r.type!=='order'||+o.orSj))body.push(", 1);
rep("if(closingOf(r))body.push(", "if(closingOf(r)&&!r.docForm)body.push(", 1);
rep("sigX=multi?para(''):sigOf(r.sign,o.sgFz)", "sigX=multi||r.docForm?para(''):sigOf(r.sign,o.sgFz)", 1);
rep("${v}</option>`).join('')}</select></label>", "${v}</option>`).join('')}</select></label>${r.docForm?`<label class=\"fld\"><span>نموذج وثيقة قياسية</span><span><input type=\"checkbox\" data-b=\"docForm\" checked> بترويسة القسم: العنوان في الوسط، بلا «الى» و«م /» والختام والتوقيع</span></label>`:''}${r.docForm&&r.headOpt?`<label class=\"fld\"><span>ترويسة القسم</span><span><input type=\"checkbox\" data-b=\"noHead\"${r.noHead?' checked':''}> بلا ترويسة القسم ولا العدد والتاريخ (تعهد أو عطاء أو ضمان يملؤه الطرف الثاني أو مصرفه)</span></label>`:''}", 1);
rep('<div class="mrow"><div class="meta">', '<div class="mrow"${noHd(r)?\' style="visibility:hidden"\':\'\'}><div class="meta">', 1);
rep('const showQR=o.qr&&(', 'const showQR=!noHd(r)&&o.qr&&(', 1);
// والعلامة المائية (شعار المحافظة) لا تُطبع على نموذج الطرف الثاني
rep('${o.wm?`<img class="wm"', '${o.wm&&!noHd(r)?`<img class="wm"', 1);
rep('${o.wm?wmAnchor(', '${o.wm&&!noHd(r)?wmAnchor(', 1);
rep("(o.wm?rel('rIdWM'", "(o.wm&&!noHd(r)?rel('rIdWM'", 1);
rep("...(o.wm?[['word/media/wm.png'", "...(o.wm&&!noHd(r)?[['word/media/wm.png'", 1);
rep('const withQR=PO().qr&&(', 'const withQR=!noHd(r)&&PO().qr&&(', 1);
rep('else body.push(metaX);', 'else body.push(noHd(r)?para(\'\',{after:0,line:300})+para(\'\',{after:0,line:300}):metaX);', 1);

// مخزن المتصفح منفصل عن مخاطبات الموحد
rep("'anbar_letters_v1'", "'anbar_ct_letters_v1'", 1);
rep('<title>المخاطبات والمطالعات</title>', '<title>المخاطبات والمطالعات — قسم العقود</title>', 1);

/* ربط الكتاب بالعقد: برنامج العقود ينشئ من ملف العقد كتاباً أو مطالعة باسم المشروع والشركة ورقم العقد (ctId يربطه بالعقد)،
   ويفتح الكتاب المحفوظ من تبويب «المخاطبات» في ملف العقد */
rep('</body>', `<script>
window.__ctNewLetter=function(o){o=o||{};const n=newRecord(o.type||'letter');
  if(n.type==='memo'){n.to='السيد نائب المحافظ للشؤون الفنية المحترم';n.closing='للتفضل بالاطلاع والتوجيه ... مع التقدير';n.sign=Object.assign({date:''},headSign());}
  n.subject=String(o.subject||'');n.body=String(o.body||'');if(o.to)n.to=String(o.to);if(n.type==='order'){n.to='';n.tos=[];}if(o.closing!=null)n.closing=String(o.closing);if(o.sign)n.sign=Object.assign(n.sign,o.sign);if(Array.isArray(o.cc)&&o.cc.length){const on=o.cc.map(String);n.cc=on.map(t=>({t,on:true})).concat(n.cc.filter(x=>!on.includes(x.t)));}if(o.fileNo)n.fileNo=String(o.fileNo);if(Array.isArray(o.tables))n.tables=o.tables.map(t=>Object.assign({id:uid(),cols:[],rows:[],serial:false,shade:'D9D9D9',fit:'full'},t));if(o.attach)n.attach=String(o.attach);if(o.noTo)n.noTo=true;if(Array.isArray(o.signers))n.signers=o.signers.map(x=>Object.assign({hon:'',name:'',title:'',date:''},x||{}));if(o.toHide)n.toHide=true;if(o.docForm){n.docForm=true;n.noTo=true;n.closing='';if(o.headOpt){n.headOpt=true;n.noHead=!!o.noHead;}}if(o.dept)n.dept=String(o.dept);n.ctId=String(o.ctId||'');n.ctRef=String(o.ctRef||'');
  DB.records.push(comStamp(n));persist();openRec(n.id);return n.id;};
window.__ctOpen=function(id){if(DB.records.some(x=>x.id===id)){openRec(id);return true;}return false;};
</script>
</body>`, 1);
const NOTE ='<!-- مولَّد بـ tools/build-letters.js من مخاطبات النظام الموحد (lt.html) بترويسة قسم العقود. لا يُعدَّل يدوياً -->';
rep('<!doctype html>', '<!doctype html>\n' + NOTE, 1);
fs.writeFileSync(OUT, s);
console.log('✓ ' + path.relative(ROOT, OUT) + ' (' + Math.round(s.length / 1024) + ' ك.ب)');
