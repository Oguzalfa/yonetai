/* Annual plan presentation/controller for the existing demo shell. */
(function(root){
  'use strict';
  var domain=root.YonetirAnnualPlan;
  var MONTHS=['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
  function createUI(helpers){
    var h=helpers.esc,icon=helpers.icon,date=helpers.dateTR;
    function money(value){return value===null?'Bütçe bekleniyor':(value/100).toLocaleString('tr-TR',{maximumFractionDigits:2})+' TL';}
    function decimal(value){return value===null?'':(value/100).toFixed(2).replace('.',',');}
    function btn(label,action,id,primary){return '<button type="button" class="btn'+(primary?' primary':'')+'" data-action="'+action+'"'+(id?' data-id="'+h(id)+'"':'')+'>'+h(label)+'</button>';}
    function metric(label,value,note,kind){return '<div class="annual-stat"><span>'+icon(kind,18)+h(label)+'</span><strong>'+h(value)+'</strong><small>'+h(note)+'</small></div>';}
    function workCard(work,ctx,today){
      var overdue=domain.isOverdue(work,today);
      return '<article class="annual-work" data-annual-work="'+h(work.id)+'"><div class="annual-date"><strong>'+Number(work.date.slice(8))+'</strong><span>'+MONTHS[Number(work.date.slice(5,7))-1].slice(0,3)+'</span></div><div class="annual-work-body"><div class="annual-work-top"><span class="annual-category">'+h(domain.CATEGORIES[work.category])+'</span><span class="annual-status '+work.status+'">'+h(domain.STATUSES[work.status])+'</span>'+(overdue?'<span class="annual-overdue">Tarihi geçti</span>':'')+'</div><h3>'+h(work.title)+'</h3><div class="annual-work-meta"><span>'+icon('profile',14)+h(ctx.role==='admin'?(work.owner||'Sorumlu bekleniyor'):'Yönetim')+'</span>'+(ctx.role==='admin'?'<span>'+icon('uiBudget',14)+h(money(work.budgetCents))+'</span>':'')+'</div>'+(ctx.role==='admin'&&work.note?'<p class="annual-note">'+h(work.note)+'</p>':'')+'<div class="annual-work-foot"><span>'+date(work.date)+(ctx.role==='admin'?' · '+(work.published?'Sakinlere açık':'Yönetim taslağı'):'')+'</span>'+(ctx.role==='admin'?'<div class="annual-work-actions"><button class="annual-edit" type="button" data-action="voteFromAnnual" data-id="'+h(work.id)+'">Kurul gündemine al '+icon('uiMeeting',14)+'</button><button class="annual-edit" type="button" data-action="annualEdit" data-id="'+h(work.id)+'" aria-label="'+h('Düzenle: '+work.title)+'">Düzenle '+icon('arrow',14)+'</button></div>':'')+'</div></div></article>';
    }
    function page(store,ctx,options){
      options=options||{};var today=options.today,month=options.month||'all';
      var works=domain.select(store,ctx),summary=domain.summary(store,ctx,today),editable=ctx.role==='admin';
      var shown=works.filter(function(work){return month==='all'||work.date.slice(5,7)===month;});
      var actions='<div class="annual-header-actions"><label class="annual-year-label">Plan yılı<input id="annual-year" type="number" min="2000" max="2100" step="1" inputmode="numeric" value="'+ctx.year+'"></label>'+(editable?'<button type="button" class="btn primary" data-action="annualNew">'+icon('plus',16)+' İş planla</button>':'')+'</div>';
      var header=helpers.title('YILLIK PLAN','Yıllık iş planı',editable?'Bakım, temizlik ve ortak alan işlerini yıl boyunca takip edin.':'Binanızda planlanan ve yönetim tarafından paylaşılan işler.',actions);
      var metrics='<div class="annual-metrics">'+metric('Plandaki iş',String(summary.total),summary.active+' açık iş','calendar')+(editable?metric('Tahmini bütçe',money(summary.budgetCents),summary.unbudgeted?summary.unbudgeted+' işin bütçesi bekleniyor':'İptal edilen işler hariç','uiBudget'):metric('Açık iş',String(summary.active),'Planlanan ve devam eden','tool'))+metric('Tamamlanan',String(summary.completed),'Seçili yılın işleri','check')+metric('Tarihi geçen',String(summary.overdue),'Açık işler üzerinden','clock')+'</div>';
      var months='<section class="annual-month-panel" aria-label="Plan ayı"><div class="annual-month-head"><div><h2>'+ctx.year+' takvimi</h2><p>'+ (editable?'Yılın tamamını veya bir ayın işlerini görün.':'Yalnız sakinlere açık işler gösterilir.')+'</p></div><button type="button" class="annual-all '+(month==='all'?'active':'')+'" data-action="annualMonth" data-id="all" aria-pressed="'+(month==='all')+'">Tüm yıl</button></div><div class="annual-month-grid">'+MONTHS.map(function(label,i){var key=String(i+1).padStart(2,'0'),count=works.filter(function(work){return work.date.slice(5,7)===key;}).length;return '<button type="button" data-action="annualMonth" data-id="'+key+'" aria-pressed="'+(month===key)+'" class="annual-month '+(month===key?'active':'')+'"><span>'+label+'</span><b>'+count+'</b></button>';}).join('')+'</div></section>';
      var list='<section class="annual-list"><div class="annual-list-head"><h2>'+(month==='all'?'Planlanan işler':MONTHS[Number(month)-1]+' işleri')+'</h2><span>'+shown.length+' kayıt</span></div>';
      if(!shown.length)list+='<div class="annual-empty">'+icon('calendar',28)+'<h3>Bu dönem için iş yok</h3><p>'+(editable?'İlk işi ekleyerek sorumlu, tarih ve bütçeyi birlikte planlayın.':'Yönetim yeni bir iş paylaştığında burada görebilirsiniz.')+'</p>'+(editable?btn('İş planla','annualNew',null,true):'')+'</div>';
      else {var current='';shown.forEach(function(work){var m=work.date.slice(5,7);if(month==='all'&&current!==m){current=m;list+='<h3 class="annual-group-title">'+MONTHS[Number(m)-1]+'</h3>';}list+=workCard(work,ctx,today);});}
      list+='</section>';
      return '<div class="annual-workspace">'+header+metrics+months+list+'<div class="annual-bottom"><p>'+ (editable?'Tahmini plan bütçesi masraf kaydı oluşturmaz. ':'')+'Örnek tarihler yönetimin planlama tercihidir.</p><button class="btn" type="button" data-go="tickets">'+(ctx.role==='resident'?'Taleplerim':'Talepler ve işler')+' '+icon('arrow',15)+'</button></div></div>';
    }
    function field(label,name,value,attrs){return '<label class="field">'+h(label)+'<input name="'+name+'" value="'+h(value||'')+'" '+(attrs||'')+'></label>';}
    function select(label,name,value,options){return '<label class="field">'+h(label)+'<select name="'+name+'">'+Object.entries(options).map(function(pair){return '<option value="'+pair[0]+'"'+(pair[0]===value?' selected':'')+'>'+h(pair[1])+'</option>';}).join('')+'</select></label>';}
    function modal(kind,store,ctx,id,options){
      if(ctx.role!=='admin'||kind!=='work')return '';
      var work=id?domain.select(store,ctx).find(function(item){return item.id===id;}):null;
      if(id&&!work)throw new Error('Plan işi bu bina ve yılda bulunamadı.');
      var values=work||{title:'',category:'maintenance',date:ctx.year+'-'+(options&&options.month!=='all'?options.month:'01')+'-01',owner:'',budgetCents:null,note:'',status:'planned',published:false};
      var heading=work?'Planlanan işi düzenle':'Yıllık plana iş ekle';
      var body='<form id="form-annual-work" class="annual-form" novalidate><input type="hidden" name="id" value="'+h(work?work.id:'')+'"><input type="hidden" name="version" value="'+(work?work.version:'')+'">'+field('İş başlığı','title',values.title,'required maxlength="160" placeholder="Örn. Ortak alan bakımı"')+'<div class="annual-form-grid">'+select('İş türü','category',values.category,domain.CATEGORIES)+field('Planlanan tarih','date',values.date,'type="date" required min="'+ctx.year+'-01-01" max="'+ctx.year+'-12-31"')+field('Sorumlu kişi / ekip','owner',values.owner,'maxlength="120" placeholder="Sonradan belirlenebilir"')+field('Tahmini bütçe (TL)','budget',decimal(values.budgetCents),'inputmode="decimal" maxlength="24" placeholder="Bilinmiyorsa boş bırakın"')+select('İşin durumu','status',values.status,domain.STATUSES)+'</div><label class="field">Yönetim iç notu<textarea name="note" rows="3" maxlength="2000" placeholder="Hazırlık, kapsam veya uygulama notu">'+h(values.note)+'</textarea></label><label class="annual-publish"><input type="checkbox" name="published" value="true"'+(values.published?' checked':'')+'><span><strong>Sakinlerle paylaş</strong><small>Yalnız iş başlığı, türü, tarihi ve durumu paylaşılır. Bütçe, sorumlu ve iç not yönetimde kalır.</small></span></label><div class="annual-form-error" data-annual-error role="alert" tabindex="-1" hidden></div></form>';
      return '<div class="modal-scrim" data-action="modalBackdrop"><section class="modal annual-modal" role="dialog" aria-modal="true" aria-labelledby="annual-modal-title"><div class="modal-head"><h3 id="annual-modal-title">'+heading+'</h3><button type="button" class="close-icon" data-action="closeModal" aria-label="Kapat">'+icon('close',18)+'</button></div><div class="modal-body">'+body+'</div><div class="modal-actions"><button type="button" class="btn" data-action="closeModal">Vazgeç</button><button type="submit" class="btn primary" form="form-annual-work">'+(work?'Değişiklikleri kaydet':'Plana ekle')+'</button></div></section></div>';
    }
    return {page:page,modal:modal,money:money};
  }
  function createController(host){
    var ui=createUI(host.helpers),selectedYear=2027,selectedMonth='all',snapshot=null,error='',stale=false;
    var storage=host.storage||{getItem:function(key){return root.localStorage.getItem(key);},setItem:function(key,value){root.localStorage.setItem(key,value);}};
    function today(){if(host.today)return host.today();var parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()),values={};parts.forEach(function(p){values[p.type]=p.value;});return values.year+'-'+values.month+'-'+values.day;}
    function allowed(){return ['admin','resident','field'].includes(host.state().role);}
    function ctx(){return {tenantId:'demo-yonetir',buildingId:'cinar-park',role:host.state().role,actorName:host.actor(),year:selectedYear};}
    function read(){try{snapshot=domain.read(storage);error='';stale=false;}catch(problem){snapshot=null;error='Yıllık plan açılamadı. Önceki kayıtlar korundu. '+problem.message;}}
    read();
    function page(){
      if(!allowed())return '';
      if(!snapshot||error)return host.helpers.title('YILLIK PLAN','Plan kayıtları açılamadı','Mevcut kayıtlar değiştirilmedi.')+'<div class="annual-form-error" role="alert">'+host.helpers.esc(error)+'</div><button class="btn" type="button" data-action="annualReload">Yeniden kontrol et</button>';
      return ui.page(snapshot.store,ctx(),{month:selectedMonth,today:today()});
    }
    function modal(kind,id){if(!snapshot||error||host.state().role!=='admin')return '';return ui.modal(kind,snapshot.store,ctx(),id,{month:selectedMonth});}
    function action(name,id){
      if(!allowed())return;
      if(name==='annualReload'){read();host.render();return;}
      if(stale&&!host.state().modal)read();
      if(!snapshot||error){host.toast('Önce plan kayıt deposunu kontrol edin.');return;}
      if(name==='annualMonth'){if(id!=='all'&&!/^(0[1-9]|1[0-2])$/.test(id))return;selectedMonth=id;host.go('annual');return;}
      if(!['annualNew','annualEdit'].includes(name)||host.state().role!=='admin')return;
      if(name==='annualEdit'&&!domain.select(snapshot.store,ctx()).some(function(work){return work.id===id;}))return;
      host.openModal('annual:work',{id:name==='annualEdit'?id:null});
    }
    function submit(formId,values){
      if(formId!=='form-annual-work'||host.state().role!=='admin'||!snapshot||error)return;
      try{
        if(stale)throw new Error('Yıllık plan başka bir sekmede değişti. Formu kapatıp yeniden açın.');
        var command=Object.assign({},values,{type:values.id?'work.update':'work.create',version:values.version?Number(values.version):undefined,published:values.published==='true'});
        var next=domain.save(storage,snapshot,ctx(),command);
        if(selectedMonth!=='all')selectedMonth=command.date.slice(5,7);
        snapshot=next;host.state().modal=null;host.go('annual');host.toast('Yıllık plan kaydedildi.');
      }catch(problem){
        var node=document.querySelector('[data-annual-error]'),message=['QuotaExceededError','SecurityError'].includes(problem.name)?'Tarayıcı kaydı saklayamadı. İşlem kaydedilmedi; formdaki bilgiler korunuyor.':problem.message;
        if(node){node.hidden=false;node.textContent=message;node.focus();}else host.toast(message);
      }
    }
    function changeYear(value){if(!allowed())return;try{selectedYear=domain.validateYear(value);selectedMonth='all';host.render();}catch(problem){host.toast(problem.message);host.render();}}
    function summary(){if(!snapshot||error||!allowed())return null;try{return domain.summary(snapshot.store,ctx(),today());}catch(_){return null;}}
    function upcoming(limit){if(!snapshot||error||!allowed())return [];try{return domain.upcoming(snapshot.store,ctx(),today(),limit);}catch(_){return [];}}
    function proposalSource(id){if(host.state().role!=='admin')return null;if(stale)read();if(!snapshot||error)return null;var work=domain.select(snapshot.store,ctx()).find(function(item){return item.id===id;});if(!work)return null;return {title:work.title,description:'Planlanan iş: '+work.title+'\nPlanlanan tarih: '+host.helpers.dateTR(work.date)+'\nTahmini bütçe: '+ui.money(work.budgetCents),source:{type:'annual',id:work.id,title:work.title,version:work.version}};}
    function refreshIfStale(){if(stale)read();}
    root.addEventListener('storage',function(event){if(event.key!==domain.STORAGE_KEY&&event.key!==null)return;if(host.state().modal&&host.state().modal.type.startsWith('annual:')){stale=true;return;}read();if(['annual','overview','resident','field'].includes(host.state().page))host.render();});
    return {page:page,modal:modal,action:action,submit:submit,changeYear:changeYear,summary:summary,upcoming:upcoming,proposalSource:proposalSource,refreshIfStale:refreshIfStale};
  }
  root.YonetirAnnualPlanUI={create:createUI};
  root.YonetirAnnualPlanController={create:createController};
})(window);
