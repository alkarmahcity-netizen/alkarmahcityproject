/* فترات التوقف من ورقة «سجل التوقفات» في ملف الموقف (p.stops في سجل المشاريع) — مشتركة بين الموقف والسلف وأوامر التغيير والمدد والتخطيط.
   للقراءة والعرض والتنبيه فقط: لا تكتب في السجل ولا تمس العدادات. */
(function(){
  var DMY=function(s){var m=/^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(s||''));return m?(+m[3])+'/'+(+m[2])+'/'+m[1]:String(s||'');};
  var N=function(v){var x=parseFloat(String(v==null?'':v).replace(/[٠-٩]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'.indexOf(d);}).replace(/[^\d.\-]/g,''));return isFinite(x)?x:0;};
  var E=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
  function days(x,p){var a=Date.parse(x&&x.from);if(isNaN(a))return 0;var s0=Date.parse(p&&p.start);if(!isNaN(s0)&&s0>a)a=s0;   /* كما في معادلة «سجل التوقفات»: لا يُحتسب ما قبل تاريخ المباشرة */if(N(x.days)>0&&x.to)return Math.round(N(x.days));var n=new Date(),b=x.to?Date.parse(x.to):Date.UTC(n.getFullYear(),n.getMonth(),n.getDate());return isNaN(b)?0:Math.max(0,Math.round((b-a)/864e5));}
  function list(p){return p&&Array.isArray(p.stops)?p.stops:[];}
  function open(p){var L=list(p);for(var i=0;i<L.length;i++)if(!L[i].to)return L[i];return null;}
  function total(p){return list(p).reduce(function(t,x){return t+days(x,p);},0);}
  /* مشروع السجل المقابل لمشروع البرنامج: بالاضبارة ثم الاسم ورقم العقد */
  function proj(P){try{if(!P||!window.AnbarReg)return null;var p=P.fileNo?AnbarReg.find(P.fileNo):null;if(!p&&AnbarReg.matchProject)p=AnbarReg.matchProject(P.fileNo||'',P.name||'',P.contractNo||'');return p||null;}catch(_){return null;}}
  function text(p){var L=list(p);if(!L.length)return '';var o=open(p),t=total(p);return o?'متوقف منذ '+DMY(o.from)+' ('+days(o,p)+' يوماً) — المجموع '+t+' يوماً':L.length+' فترة — '+t+' يوماً';}
  /* شريط في الاستمارة: الفترات، وتنبيه أحمر إن لم يصدر الاستئناف */
  function box(P,what){var p=proj(P),L=list(p);if(!L.length)return '';var o=open(p),t=total(p);
    var rows=L.map(function(x,i){return '<tr><td>'+(i+1)+'</td><td>'+E(DMY(x.from))+'</td><td>'+(x.to?E(DMY(x.to)):'<b style="color:#b42318">مستمر</b>')+'</td><td>'+days(x,p)+'</td><td>'+E(x.reason||'—')+'</td><td>'+E(x.stopL||'—')+'</td><td>'+E(x.resL||'—')+'</td></tr>';}).join('');
    var th='style="border:1px solid #e0c9a6;padding:3px 6px;background:#fbf3e6"',tb='border:1px solid #e0c9a6;padding:3px 6px';
    return '<div class="full stopbar" style="border:1.5px solid '+(o?'#b42318':'#b45309')+';background:'+(o?'#fdecea':'#fff8ec')+';color:'+(o?'#8e1b10':'#6b3a00')+';border-radius:8px;padding:8px 12px;margin-bottom:8px;font-size:13.5px">'
      +(o?'⛔ <b>المشروع متوقف</b> منذ '+E(DMY(o.from))+' ('+days(o,p)+' يوماً) <b>ولم يصدر الاستئناف</b>'+(o.reason?' — السبب: '+E(o.reason):'')+(what?' — <b>لا يجوز '+E(what)+' لغاية صدور الاستئناف</b>':'')+'.':'⏸ للمشروع فترات توقف سابقة')
      +' <small>(من «سجل التوقفات» في الموقف العام — '+L.length+' فترة، المجموع '+t+' يوماً)</small>'
      +'<details style="margin-top:4px"><summary style="cursor:pointer">فترات التوقف</summary><table style="border-collapse:collapse;margin-top:4px;font-size:12.5px;width:100%"><thead><tr><th '+th+'>ت</th><th '+th+'>من</th><th '+th+'>لغاية (الاستئناف)</th><th '+th+'>المدة (يوم)</th><th '+th+'>السبب</th><th '+th+'>كتاب التوقف</th><th '+th+'>كتاب الاستئناف</th></tr></thead><tbody>'
      +rows.replace(/<td>/g,'<td style="'+tb+'">')+'</tbody></table></details></div>';}
  /* قبل ترويج سلفة أو أمر تغيير: المشروع المتوقف بلا استئناف يُمنع إلا بالتخطي */
  function allow(P,what){var p=proj(P),o=open(p);if(!o)return true;
    return confirm('⛔ المشروع متوقف منذ '+DMY(o.from)+' ('+days(o,p)+' يوماً) ولم يصدر الاستئناف — حسب «سجل التوقفات» في الموقف العام'+(o.reason?'\nالسبب: '+o.reason:'')+'.\n\nلا يجوز '+what+' لغاية صدور الاستئناف.\n\n«موافق» = التخطي والمتابعة رغم ذلك\n«إلغاء» = عدم الإضافة');}
  window.AnbarStops={days:days,list:list,open:open,total:total,proj:proj,text:text,box:box,allow:allow,dmy:DMY};
})();
