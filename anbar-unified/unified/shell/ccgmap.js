/* 2.37.0 مركز المتابعة — «🗺 خريطة Google»: خريطة المشاريع نفسها (المحرك والمفتاح والطبقة المختارة في ⚙ خريطة الموقف) فوق لوحة الأقضية،
   مع جولة تنتقل بين المشاريع وبطاقة لكل مشروع: صوره (صور المشروع / تقارير المقيم) ونسبه ومصادر بياناته، و«قبل / بعد» بين أقدم صورة وأحدثها.
   لوحة الأقضية المرسومة تبقى كما هي وتعود بضغطة؛ وبلا إنترنت أو بلا مفتاح تُعرض الخريطة المدمجة كما في خريطة الموقف. */
(function(){
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>{const n=parseFloat(String(v==null?'':v).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[,،\s%]/g,''));return isFinite(n)?n:0;};
const has=v=>v!=null&&String(v).trim()!==''&&isFinite(parseFloat(String(v).replace(/[,،\s%]/g,'')));
const pct=v=>{if(!has(v))return null;let n=num(v);if(n>0&&n<=1.0001&&!/%/.test(String(v)))n*=100;return Math.round(Math.max(0,Math.min(100,n))*10)/10;};
/* نفس تصنيف الحالات وألوانها في الموقف العام */
function stKind(s){s=String(s||'').trim();if(/منجز/.test(s)&&!/غير منجز/.test(s))return 'ok';if(/استئناف|مستأنف|مستانف|استؤنف/.test(s))return 'blue';if(/متوقف|^توقف|سحب العمل|مسحوب/.test(s))return 'bad';if(/متلك/.test(s))return 'warn2';if(/متأخر|متاخر|خارج الخط/.test(s))return 'warn';return s?'blue':'none';}
const KCOL={ok:'#2f8a45',bad:'#c0392b',warn:'#d19a1a',warn2:'#c2570c',blue:'#2563a8',none:'#8a968f'};
const PPH_RX=/^p[0-9a-z]{6,16}\.jpg$/;
const phList=fn=>{try{return String((AnbarReg.getMeta(fn)||{}).photos||'').split(';').filter(x=>PPH_RX.test(x)).slice(0,3);}catch(_){return [];}};
const phDate=n=>{const t=parseInt(n.slice(1,-8),36);return isFinite(t)&&t>1e12?new Date(t):null;};
const dmy=d=>d?d.getFullYear()+'/'+(d.getMonth()+1)+'/'+d.getDate():'';
const tm=iso=>{const t=Date.parse(iso||'');if(!isFinite(t))return '—';const d=new Date(t),now=new Date();return d.toDateString()===now.toDateString()?d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):dmy(d);};
const LS='ccGmap';
let on=(()=>{try{return localStorage.getItem(LS)==='1';}catch(_){return false;}})();
let M=null,items=[],cur='',tourOn=true,idleUntil=0,nextAt=0,built=false,mounting=false,dataT=0;
const DWELL=25000,ZOOM=18;   /* 18 ≈ مقياس 50 م: يُرى موقع المشروع نفسه */
/* حدود محافظة الأنبار وأقضيتها السبعة ونواحيها (من ملف الحدود الإدارية نفسه في لوحة الأقضية) فوق خريطة Google */
function bounds(e){const G=window.ANBAR_GEO;if(!G||!e||!e.raw)return;const m=e.raw,LL=a=>a.map(p=>[p[0],p[1]]);
  const cen=a=>{let x=0,y=0;a.forEach(p=>{x+=p[0];y+=p[1];});return [x/a.length,y/a.length];};
  if(e.lib==='leaflet'&&window.L){const pane=m.createPane('ccgB');pane.style.zIndex=350;pane.style.pointerEvents='none';
    (G.subs||[]).forEach(s=>L.polyline(LL(s.p),{pane:'ccgB',color:'#ffffff',weight:1.2,opacity:.55,dashArray:'5 6',interactive:false}).addTo(m));
    (G.dists||[]).forEach(d=>{L.polyline(LL(d.p),{pane:'ccgB',color:'#000',weight:5,opacity:.35,interactive:false}).addTo(m);L.polyline(LL(d.p),{pane:'ccgB',color:'#ffe08a',weight:2.2,opacity:.95,interactive:false}).addTo(m);
      L.marker(cen(d.p),{pane:'ccgB',interactive:false,icon:L.divIcon({className:'ccgdl',html:'<span>'+d.n+'</span>',iconSize:[0,0]})}).addTo(m);});
    if(G.outline)L.polygon(LL(G.outline),{pane:'ccgB',color:'#38e8ff',weight:3.5,opacity:1,fill:false,interactive:false}).addTo(m);}
  else if(e.lib==='google'&&window.google){const P=a=>a.map(p=>({lat:p[0],lng:p[1]}));
    (G.subs||[]).forEach(s=>new google.maps.Polyline({map:m,path:P(s.p),strokeOpacity:0,clickable:false,icons:[{icon:{path:'M 0,-1 0,1',strokeOpacity:.6,strokeColor:'#fff',scale:2},offset:'0',repeat:'10px'}]}));
    (G.dists||[]).forEach(d=>{new google.maps.Polyline({map:m,path:P(d.p),strokeColor:'#ffe08a',strokeWeight:2.4,strokeOpacity:.95,clickable:false});const c=cen(d.p);
      new google.maps.Marker({map:m,position:{lat:c[0],lng:c[1]},clickable:false,icon:{path:google.maps.SymbolPath.CIRCLE,scale:0},label:{text:d.n,color:'#ffe08a',fontSize:'15px',fontWeight:'700'}});});
    if(G.outline)new google.maps.Polygon({map:m,paths:P(G.outline),strokeColor:'#38e8ff',strokeWeight:3.5,fillOpacity:0,clickable:false});}}
function ui(){if(built)return true;const st=document.querySelector('#pg-cc .ccstage'),auto=$('ccAuto');if(!st||!auto)return false;built=true;
  const b=document.createElement('button');b.className='ccb';b.id='ccGm';b.title='خريطة المشاريع نفسها (Google أو المدمجة حسب ⚙ في خريطة الموقف) مع جولة بين المشاريع وصورها';auto.after(b);
  const o=document.createElement('div');o.id='ccgmO';o.hidden=true;
  o.innerHTML=`<div class="mapel" id="ccGmap"></div><div class="ccgc" id="ccgmC" hidden></div>
   <div class="ccgbar"><button class="ccb" id="ccGt"></button><button class="ccb" id="ccGall" title="عرض حدود المحافظة كاملة وإيقاف الجولة دقيقة">🌐 المحافظة كاملة</button><span id="ccGn"></span></div><div class="ccgnote" id="ccGno" hidden></div>`;
  st.appendChild(o);
  b.onclick=()=>{on=!on;try{localStorage.setItem(LS,on?'1':'0');}catch(_){}apply();};
  $('ccGall').onclick=()=>overview();
  $('ccGt').onclick=()=>{tourOn=!tourOn;idleUntil=0;nextAt=Date.now()+1500;bar();};
  o.addEventListener('pointerdown',e=>{if(!e.target.closest('.ccgbar'))idleUntil=Date.now()+60000;});
  $('ccgmC').addEventListener('click',e=>{const t=e.target.closest('[data-g]');if(!t)return;const k=t.dataset.g;
    if(k==='x'){$('ccgmC').hidden=true;cur='';if(M)M.e.select('');}
    else if(k==='sit'){try{window.desktop.go('sit');setTimeout(()=>{window.SitOpen&&window.SitOpen(cur);},200);}catch(_){}}
    else if(k==='ba'){const c=$('ccgmC');c.classList.toggle('ba');}
    else if(k==='th'){showPh(+t.dataset.i);}});
  $('ccgmC').addEventListener('input',e=>{if(e.target.id==='ccGba'){const h=$('ccgmC').querySelector('.gb .half');if(h)h.style.clipPath=`inset(0 0 0 ${e.target.value}%)`;const k=$('ccgmC').querySelector('.gb .knob');if(k)k.style.left=e.target.value+'%';}});
  return true;}
function overview(){if(!M)return;idleUntil=Date.now()+60000;const G=window.ANBAR_GEO;$('ccgmC').hidden=true;cur='';try{M.e.select('');}catch(_){}
  try{M.e.fit(G&&G.outline?G.outline.map(p=>[p[0],p[1]]):items.map(i=>[i.lat,i.lng]));}catch(_){}}
function bar(){const b=$('ccGm');if(b){b.innerHTML=on?'🗺 خريطة Google: <b>تعمل</b>':'🗺 خريطة Google';b.classList.toggle('on',on);}
  const t=$('ccGt');if(t)t.innerHTML=tourOn?'⏸ جولة المشاريع':'▶ جولة المشاريع';}
function note(t){const n=$('ccGno');if(n){n.hidden=!t;n.textContent=t||'';}}
async function apply(){if(!ui())return;bar();const o=$('ccgmO');if(!on&&M&&M.e.stop)M.e.stop();o.hidden=!on;if(!on){$('ccgmC').hidden=true;return;}
  if(!M&&!mounting){if(!window.AnbarMap||!AnbarMap.mount){note('تعذّر تحميل محرك الخرائط');return;}mounting=true;
    try{M=await AnbarMap.mount($('ccGmap'),{pick:fn=>{idleUntil=Date.now()+60000;card(fn,false);}},{base:'ghyb'});if(M)try{bounds(M.e);}catch(_){}}catch(e){M=null;note(String(e&&e.message||e));}mounting=false;
    if(!M){note('تعذّر تشغيل الخريطة');return;}
    note(M.msg?M.msg+' — عُرضت الخريطة المدمجة':(M.kind==='google'||/Google/.test(M.base)?'':'لصور Google والطرق أدخل مفتاح Google في ⚙ خريطة الموقف — الطبقة الحالية «'+M.base+'»'));
    paint(true);}
  else if(M){setTimeout(()=>{try{M.e.resize();}catch(_){}},120);paint(false);}}
function build(){if(!window.AnbarReg||!window.AnbarMap||!AnbarMap.buildItems)return [];const S=AnbarReg.state();
  const R=S.projects.map(p=>({p,L:S.links[p.fileNo]||{}}));
  try{return AnbarMap.buildItems(R,{stKind,KCOL,num}).list;}catch(_){return [];}}
function paint(fit){if(!M)return;items=build();try{M.e.clear();items.forEach(it=>M.e.add(it));}catch(_){}
  if(fit&&items.length)try{M.e.fit(items.map(i=>[i.lat,i.lng]));}catch(_){}
  if(cur&&items.some(i=>i.fn===cur))try{M.e.select(cur);}catch(_){}
  const n=$('ccGn');if(n)n.textContent=items.length?items.length+' مشروعاً على الخريطة'+(items.filter(i=>i.approx).length?' ('+items.filter(i=>i.approx).length+' بموقع تقريبي)':''):'لا إحداثيات في الموقف';}
/* ترتيب الجولة: المشاريع ذات الصور أولاً، ثم المتوقفة والمتأخرة، ثم البقية */
function order(){const w=it=>(phList(it.fn).length?0:10)+({bad:0,warn:1,warn2:1,blue:2,ok:3,none:4}[it.kind]||4);return items.filter(i=>!i.approx).slice().sort((a,b)=>w(a)-w(b)||a.fn.localeCompare(b.fn,'ar',{numeric:true}));}
function ring(p){const r=34,c=2*Math.PI*r,v=p==null?0:p;return `<svg class="gring" viewBox="0 0 84 84"><circle cx="42" cy="42" r="${r}" class="t"/><circle cx="42" cy="42" r="${r}" class="v" stroke-dasharray="${(c*v/100).toFixed(1)} 999" transform="rotate(-90 42 42)"/><text x="42" y="48">${p==null?'—':Math.round(p)+'%'}</text></svg>`;}
let phCache={};
async function phData(fn,n){const k=fn+'/'+n;if(k in phCache)return phCache[k];let d=null;try{d=window.desktop&&window.desktop.pph?await window.desktop.pph.read(fn,n):null;}catch(_){}
  const ks=Object.keys(phCache);if(ks.length>12)delete phCache[ks[0]];return (phCache[k]=d);}
let phs=[];
function showPh(i){const c=$('ccgmC');const im=c.querySelector('.gp img');if(!im||!phs[i])return;im.src=phs[i].d;im.classList.remove('kb');void im.offsetWidth;im.classList.add('kb');
  const tg=c.querySelector('.gp .tag');if(tg)tg.textContent='📷 '+(dmy(phs[i].t)||'صورة المشروع');c.querySelectorAll('.gth img').forEach((x,k)=>x.classList.toggle('on',k===i));}
async function card(fn,fly){const it=items.find(x=>x.fn===fn);if(!it)return;cur=fn;try{M.e.select(fn);if(fly&&$('ccGmap').offsetWidth>0)(M.e.zoomTo?M.e.zoomTo(it.lat,it.lng,ZOOM):M.e.fly(it.lat,it.lng,ZOOM));}catch(_){}
  const S=AnbarReg.state(),p=S.projects.find(x=>String(x.fileNo)===fn)||{},L=S.links[fn]||{},a=pct(p.actualPct),pl=pct(p.planPct);
  const src=[['الموقف العام',S.updated],['أوامر التغيير',L.co&&L.co.at],['المدد',L.du&&L.du.at],['السلف',L.ad&&L.ad.at],['الاستلام',L.ac&&L.ac.at]].filter(x=>x[1]);
  const c=$('ccgmC');c.classList.remove('ba');c.hidden=false;
  c.innerHTML=`<button class="gx" data-g="x" title="إغلاق">✕</button><h3>${esc(it.name)}</h3><div class="gs">${esc([it.district,'اضبارة '+fn].filter(Boolean).join(' · '))} · <b style="color:${it.color}">${esc(it.kindLabel)}</b></div>
   <div class="gp"><div class="gph">⏳</div></div><div class="gth"></div>
   <div class="grow">${ring(a)}<div class="gst"><b>${a==null?'—':a+'%'} / ${pl==null?'—':pl+'%'}</b><span>الفعلي / المخطط</span></div><div class="gst"><b>${esc(p.status||'—')}</b><span>الحالة في الموقف</span></div><div class="gst"><b>${esc(p.contractor||'—')}</b><span>المقاول</span></div></div>
   <div class="gsrc">المصادر: ${src.map(x=>`<i>●</i> ${esc(x[0])} ${esc(tm(x[1]))}`).join(' · ')||'الموقف العام'}</div>
   <div class="gact"><button class="ccb" data-g="sit">فتح في الموقف العام</button></div>`;
  const L0=phList(fn);phs=[];const gp=c.querySelector('.gp');
  if(!L0.length){gp.innerHTML=`<div class="gph">📐<small>لا صور لهذا المشروع بعد — تُضاف من بطاقة المشروع في الموقف العام أو تُعتمد من تقارير المقيم</small></div>`;return;}
  for(const n of L0){const d=await phData(fn,n);if(cur!==fn)return;if(d)phs.push({n,d,t:phDate(n)});}
  if(!phs.length){gp.innerHTML='<div class="gph">📐<small>تعذّرت قراءة الصور</small></div>';return;}
  phs.sort((x,y)=>(y.t||0)-(x.t||0));
  gp.innerHTML=`<img class="kb" alt=""><span class="tag"></span>`;
  c.querySelector('.gth').innerHTML=phs.map((x,k)=>`<img data-g="th" data-i="${k}" src="${x.d}" alt="">`).join('')+(phs.length>1?`<button class="ccb gbab" data-g="ba">⇆ قبل / بعد</button>`:'');
  if(phs.length>1){const o=phs[phs.length-1],nw=phs[0];gp.insertAdjacentHTML('beforeend',`<div class="gb"><img src="${o.d}" alt=""><div class="half"><img src="${nw.d}" alt=""></div><div class="knob"></div><span class="l1">${esc(dmy(o.t)||'الأقدم')}</span><span class="l2">${esc(dmy(nw.t)||'الأحدث')}</span><input type="range" id="ccGba" min="0" max="100" value="50" aria-label="قبل / بعد"></div>`);}
  showPh(0);}
function tick(){if(!on||!M||!$('pg-cc')||$('pg-cc').hidden||!tourOn)return;const now=Date.now();if(now<idleUntil||now<nextAt)return;
  const O=order();if(!O.length)return;const i=O.findIndex(x=>x.fn===cur);const nx=O[(i+1)%O.length];nextAt=now+DWELL;card(nx.fn,true);}
setInterval(tick,1000);
const prevNav=window.onNav;window.onNav=function(s){try{if(prevNav)prevNav.apply(this,arguments);}finally{if(s&&s.current!=='cc'&&M&&M.e.stop)M.e.stop();if(s&&s.current==='cc'&&ui()){bar();if(on)apply();}}};
const prevData=window.onData;window.onData=function(){try{if(prevData)prevData.apply(this,arguments);}finally{if(on&&M){clearTimeout(dataT);dataT=setTimeout(()=>paint(false),800);}}};
window.CCGmap={on:()=>on,items:()=>items,card:fn=>card(fn,true),overview,state:()=>({on,cur,tourOn,mounted:!!M,kind:M&&M.kind})};
})();
