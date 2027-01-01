var PATHS={grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M9 21v-9h6v9"/>',building:'<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 6h1m4 0h1M9 10h1m4 0h1M9 14h1m4 0h1M9 18h6"/>',wallet:'<rect x="2" y="5" width="20" height="16" rx="2"/><path d="M2 9h20m-6 6h3M5 5V3h14"/>',chart:'<path d="M3 3v18h18"/><path d="m7 16 4-5 4 3 5-8"/>',droplet:'<path d="M12 22c4.9 0 8-3.2 8-7.4S14 5 12 2C10 5 4 10.4 4 14.6S7.1 22 12 22z"/>',tool:'<path d="M14.7 6.3a5 5 0 0 0-6.4 6.4L2 18.7 5.3 22l6.3-6.3a5 5 0 0 0 6.4-6.4l-3.7 3.7-3.3-3.3z"/>',bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',users:'<circle cx="9" cy="7" r="4"/><path d="M2 21v-2a7 7 0 0 1 14 0v2M17 3a4 4 0 0 1 0 8M19 13a6 6 0 0 1 3 6v2"/>',file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',chevron:'<path d="m9 18 6-6-6-6"/>',arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',plus:'<path d="M12 5v14M5 12h14"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',filter:'<path d="M4 7h16M7 12h10m-7 5h4"/>',close:'<path d="M5 5l14 14M19 5 5 19"/>',menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',check:'<path d="m4 12 5 5L20 6"/>',alert:'<path d="m10 3-8 15a2 2 0 0 0 2 3h16a2 2 0 0 0 2-3L14 3a2 2 0 0 0-4 0zM12 9v4m0 4h.01"/>',mail:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m3 6 9 7 9-7"/>',credit:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 9h20M6 15h4"/>',activity:'<path d="M2 12h4l3-7 5 14 3-7h5"/>',more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',spark:'<path d="m12 2-2 8-8 2 8 2 2 8 2-8 8-2-8-2z"/>',print:'<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 15h12v7H6z"/>',phone:'<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',message:'<path d="M21 11.5a8 8 0 0 1-8.5 8H3l2-4.5A8 8 0 1 1 21 11.5z"/>',key:'<circle cx="7" cy="15" r="5"/><path d="m11 11 10-9v6h-4v4h-4"/>',leaf:'<path d="M20 4C9 4 4 8 4 16c0 3 2 5 5 5 8 0 12-7 11-17zM4 21c2-6 8-11 13-13"/>',copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M4 12h2m12 0h2M12 4v2m0 12v2m-5.7-13.7 1.5 1.5m8.4 8.4 1.5 1.5m0-11.4-1.5 1.5m-8.4 8.4-1.5 1.5"/>'};
function icon(name,size){return '<svg width="'+(size||17)+'" height="'+(size||17)+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(PATHS[name]||PATHS.grid)+'</svg>';}
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function currency(n){return '₺'+Number(n||0).toLocaleString('tr-TR',{maximumFractionDigits:0});}
const istanbulDate=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'});
function todayISO(){var parts=istanbulDate.formatToParts(new Date());var p=Object.fromEntries(parts.map(function(x){return[x.type,x.value];}));return p.year+'-'+p.month+'-'+p.day;}
function dateTR(s){if(!s)return '—';var d=new Date(s+'T12:00:00');return Number.isNaN(d.valueOf())?s:d.toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric'});}
function button(text,act,style,ic,extra){return '<button type="button" class="btn '+(style||'')+'" data-action="'+act+'" '+(extra||'')+'>'+(ic?icon(ic,14):'')+esc(text)+'</button>';}
function title(over,head,sub,actions){return '<div class="page-title"><div><div class="eyebrow">'+over+'</div><h1>'+head+'</h1><p class="subtitle">'+sub+'</p></div><div class="header-actions">'+(actions||'')+'</div></div>';}
function csvDownload(filename,cols,rows){var csv='\uFEFF'+[cols].concat(rows).map(function(row){return row.map(function(v){return '"'+String(v==null?'':v).replace(/"/g,'""')+'"';}).join(';');}).join('\r\n');var url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));var a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url);},1000);toast('CSV dosyası oluşturuldu.');}
var advisoryController=deferredController(()=>window.YonetirAdvisoryController.create({state:function(){return state;},plan:function(){return premiumController.current();},actor:function(){return accounts[state.role]?.name||'Demo kullanıcı';},helpers:{esc:esc,icon:icon,dateTR:dateTR,title:title,button:button},render:render,go:go,openModal:openModal,toast:toast}));
var governanceDomain = window.YonetirGovernance;
var governanceUI = deferredController(()=>window.YonetirGovernanceUI.create({esc:esc,icon:icon,dateTR:dateTR,title:title,button:button}));
var dailyFinanceUI = window.YonetirDailyFinanceUI.create({esc:esc,icon:icon,dateTR:dateTR,title:title,domain:governanceDomain});
var ownersGuideUI=deferredController(()=>window.YonetirOwnersGuideUI.create({esc:esc,icon:icon,title:title,dateTR:dateTR}));
var annualController = deferredController(()=>window.YonetirAnnualPlanController.create({state:function(){return state;},actor:function(){return accounts[state.role]?.name||'Demo kullanıcı';},helpers:{esc:esc,icon:icon,dateTR:dateTR,title:title},render:render,go:go,openModal:openModal,toast:toast,today:todayISO}));
var GOVERNANCE_STORAGE_KEY = 'yonetir-governance-v1';
var governanceStorageError = '';
var governanceStale = false;
var governanceLoadedRaw = null;
state.governancePeriod = period;
state.governanceTab = 'expenses';
state.governanceFilter = 'all';
var governanceStore = readGovernanceStore();
var documentController=deferredController(()=>window.YonetirDocumentController.create({state:function(){return state;},plan:function(){return premiumController.current();},actor:function(){return accounts[state.role]?.name||'Demo kullanıcı';},helpers:{esc:esc,icon:icon,dateTR:dateTR,title:title},render:render,go:go,toast:toast,meeting:function(id){if(!governanceStore||governanceStorageError||!['admin','auditor'].includes(state.role))return null;return governanceDomain.select(governanceStore,governanceContext()).meetings.find(function(m){return m.id===id;})||null;}}));
var decisionVotingController=deferredController(()=>window.YonetirDecisionVotingController.create({state:function(){return state;},context:decisionVotingContext,helpers:{esc:esc,icon:icon,dateTR:dateTR,title:title},render:render,go:go,toast:toast}));


var arrearsController=deferredController(()=>window.YonetirArrearsUI.create({state:function(){return state;},context:workflowContext,helpers:{esc:esc,icon:icon,dateTR:dateTR,title:title},render:render,go:go,openModal:openModal,toast:toast,today:todayISO,debtSource:arrearsDebtSource,handoff:workflowHandoff}));
var buildingRulesController=deferredController(()=>window.YonetirBuildingRulesUI.create({state:function(){return state;},context:workflowContext,helpers:{esc:esc,icon:icon,dateTR:dateTR,title:title},units:function(){return state.units.map(function(u){return {unit:u.unit,name:u.name};});},render:render,go:go,openModal:openModal,toast:toast,handoff:workflowHandoff}));
function workflowContext(){
  var context=decisionVotingContext();
  context.unit=state.role==='resident'?residentUnitCode():null;
  context.canManageRules=window.YonetirPlans.hasFeature(context.planCode,'advisory.case_management',context.planVersion);
  return context;
}
function arrearsDebtSource(id){
  if(state.role!=='admin')return null;
  var u=state.units.find(function(item){return String(item.id)===String(id);});
  if(!u||/^Ödendi|^İşlendi/.test(u.status)||typeof u.amount!=='number'||!Number.isFinite(u.amount)||u.amount<=0)return null;
  var amount=/^(\d+)(?:\.(\d{1,2}))?$/.exec(String(u.amount));
  if(!amount)return null;
  var principal=BigInt(amount[1])*100n+BigInt((amount[2]||'').padEnd(2,'0'));
  if(principal>BigInt(Number.MAX_SAFE_INTEGER))return null;
  var m=/^(\d{2})\.(\d{2})\.(\d{4})$/.exec(u.date||'');
  return {unit:u.unit,principalCents:Number(principal),dueOn:m?m[3]+'-'+m[2]+'-'+m[1]:''};
}
function workflowHandoff(source){
  if(!['admin','advisor'].includes(state.role))return false;
  go('advisory');
  return advisoryController.startDraft(source);
}

function decisionVotingContext(){
  var plan=premiumController.current();
  return {tenantId:'demo-yonetir',buildingId:'cinar-park',buildingName:'Çınar Park Sitesi',role:state.role,actorName:accounts[state.role]?.name||'Demo kullanıcı',memberId:state.role==='resident'?user.id:null,planCode:plan.planCode,planVersion:plan.planVersion};
}
function decisionVotingAction(name,id){
  if(!['voteFromAnnual','voteFromExpense','voteFromDocument'].includes(name))return decisionVotingController.action(name,id);
  if(!['admin','advisor'].includes(state.role))return;
  var source=null;
  if(name==='voteFromAnnual'&&state.role==='admin')source=annualController.proposalSource(id);
  if(name==='voteFromDocument')source=documentController.proposalSource(id);
  if(name==='voteFromExpense'&&state.role==='admin'&&governanceStore&&!governanceStorageError&&!governanceStale){
    var expense=governanceDomain.select(governanceStore,governanceContext()).expenses.find(function(item){return item.id===id;});
    if(expense)source={title:expense.title,description:'Kurulda görüşülecek masraf: '+expense.title+'\nKayıtlı tutar: '+dailyFinanceUI.money(expense.amountCents)+'\nKayıt tarihi: '+dateTR(expense.date),source:{type:'expense',id:expense.id,title:expense.title,version:expense.version}};
  }
  if(!source){toast('Gündeme alınacak güncel kayıt bulunamadı. Kaynak kaydı yeniden açın.');return;}
  if(decisionVotingController.startDraft(source))go('decisions');
}

const YStudio=window.createYStudio({state,esc,icon,go,render,toast,dailyFinanceUI,governanceContext,governanceDomain,residentUnit,dateTR,decisionVotingController,
  records:()=>({governanceStore,governanceStorageError,governanceStale})});
function governanceContext() {
  return {tenantId:'demo-yonetir',buildingId:'cinar-park',period:state.governancePeriod,role:state.role,actorName:accounts[state.role]?.name || 'Demo kullanıcı'};
}
function readGovernanceStore() {
  try {
    var raw = localStorage.getItem(GOVERNANCE_STORAGE_KEY);
    var stored=JSON.parse(raw);
    if (governanceDomain.validateStore) governanceDomain.validateStore(stored);
    governanceDomain.summary(stored,{tenantId:'demo-yonetir',buildingId:'cinar-park',period:'2026-12',role:'admin',actorName:'Demo kontrol'});
    governanceStorageError = '';
    governanceStale = false;
    governanceLoadedRaw = raw;
    return stored;
  } catch (error) {
    governanceStorageError = 'Yönetim kayıtları açılamadı. Önceki tarayıcı verisi korundu. ' + error.message;
    return null;
  }
}
function governancePage() {
  if (!governanceStore || governanceStorageError) return title('YÖNETİM KAYITLARI','Kayıtlar açılamadı','Mevcut kayıtlar değiştirilmedi.') + '<div class="gov-form-error" role="alert">' + esc(governanceStorageError || 'Kayıt deposu kullanılamıyor.') + '</div>' + button('Yeniden kontrol et','govReload','','activity');
  try { return governanceUI.page(governanceStore,governanceContext(),{mode:state.page,tab:state.governanceTab,filter:state.governanceFilter}); }
  catch (error) {return title('YÖNETİM KAYITLARI','Kayıtlar görüntülenemedi','Kayıtlar korundu; işlem yapılmadı.') + '<div class="gov-form-error" role="alert">' + esc(error.message) + '</div>';}
}
function expensesPage() {
  return dailyFinanceUI.page(governanceStore,governanceContext(),{filter:state.governanceFilter,error:governanceStorageError});
}
function ownersPage(){return ownersGuideUI.page({role:state.role,buildingName:'Arslan Apartmanı',sourcesCheckedOn:window.YonetirOwnersGuideData.checkedOn,rules:window.YonetirOwnersGuideData.rules,setupHtml:''});}
function ownersAction(name){
  if(!['admin','advisor'].includes(state.role))return;
  var templates={ownerMeeting:'meeting_pack',ownerElection:'manager_election',ownerRules:'house_rules'};
  if(!Object.hasOwn(templates,name))return;
  go('paperwork');
  documentController.action('docNew',templates[name]);
}
function advisoryTeaser() {
  return '<section class="gov-teaser"><span class="gov-teaser-icon">'+miniature('advisory')+'</span><div><strong>Yönetim danışmanlığı ve süreç takibi</strong><p>Danışman, yönetici ve avukatla ödeme ve süreç takibi.</p></div><button type="button" class="btn" data-go="advisory">Dosya merkezini aç '+icon('arrow',15)+'</button></section>';
}
function governanceTeaser() {
  if (!governanceStore || governanceStorageError) return '';
  try {return governanceUI.teaser(governanceStore,governanceContext());} catch {return '';}
}
function governanceModal() {
  if (!governanceStore || !['admin','auditor'].includes(state.role)) return '';
  try {return governanceUI.modal(state.modal.type.slice(4),governanceStore,governanceContext(),state.modal.id);}
  catch (error) {toast(error.message);return '';}
}
function governanceSearch(query) {
  if (!governanceStore) return '<div class="empty">Yönetim kayıtları açılamadı.</div>';
  var term = String(query || '').trim().toLocaleLowerCase('tr-TR');
  if (!term) return '<div class="empty">İncelemek istediğiniz gider veya tedarikçiyi yazın.</div>';
  var rows = governanceDomain.select(governanceStore,governanceContext()).expenses.filter(function(e){return (e.title + ' ' + e.supplier).toLocaleLowerCase('tr-TR').includes(term);});
  return rows.length ? '<div class="records-list search-results">' + rows.map(function(e){return '<button type="button" class="record-row result-row" data-action="govDetail" data-id="' + esc(e.id) + '"><span class="record-icon">' + miniature('expenses') + '</span><span class="record-main"><strong>' + esc(e.title) + '</strong><small>' + esc(e.supplier) + ' · ' + governanceUI.money(e.amountCents) + '</small></span>' + icon('arrow',15) + '</button>';}).join('') + '</div>' : '<div class="empty">Seçili dönemde eşleşen gider yok.</div>';
}
function changeGovernancePeriod(value) {
  if (!['admin','auditor'].includes(state.role)) return;
  if (!/^(20\d{2}|2100)-(0[1-9]|1[0-2])$/.test(value)) {toast('Geçerli bir dönem seçin.');render();return;}
  state.governancePeriod = value;
  state.governanceFilter = 'all';
  state.modal = null;
  render();
}
function governanceAction(action,id) {
  if (!['admin','auditor'].includes(state.role)) return;
  if (governanceStale && !state.modal) governanceStore = readGovernanceStore();
  if (action === 'govReload') {governanceStore = readGovernanceStore();render();return;}
  if (!governanceStore || governanceStorageError) {toast('Önce kayıt deposunu kontrol edin.');return;}
  if (action === 'govTab') {
    if (!['expenses','meetings','history'].includes(id)) return;
    state.governanceTab = id;
    go('governance');return;
  }
  if (action === 'govReview' && state.page==='expenses') {
    state.governanceFilter=state.governanceFilter==='review'?'all':'review';
    render();
    document.querySelector('#governance-expense-filter')?.focus();
    return;
  }
  if (action === 'govFilter') {
    if (!['all','missing','mismatch','matched'].includes(id)) return;
    state.governanceFilter = id;state.governanceTab = 'expenses';go(state.page==='expenses'?'expenses':'governance');return;
  }
  if (action === 'govExport') {var report = governanceUI.report(governanceStore,governanceContext());csvDownload(report.filename,report.columns,report.rows);return;}
  if (action === 'govPrint') {window.print();return;}
  if(action==='govScan' && state.role==='admin'){
    governanceAction('govExpense');
    document.querySelector('[data-scan]')?.setAttribute('open','');
    return;
  }
  var kinds = {govMeeting:'meeting',govExpense:'expense',govReference:'reference',govEvidence:'evidence',govFinding:'finding',govRespond:'respond',govResolve:'resolve',govDetail:'detail'};
  var kind = kinds[action];
  if (!kind) return;
  if (['meeting','expense','reference','evidence','respond'].includes(kind) && state.role !== 'admin') return;
  if (['finding','resolve'].includes(kind) && state.role !== 'auditor') return;
  if (kind==='expense' && state.page!=='governance') go('expenses');
  openModal('gov:' + kind,{id:id});
}
async function submitGovernanceForm(formId,values) {
  if (!['admin','auditor'].includes(state.role) || !governanceStore || governanceStorageError) return;
  var commands = {'form-gov-meeting':'meeting.create','form-gov-expense':'expense.create','form-gov-reference':'meeting.reference','form-gov-evidence':'expense.evidence','form-gov-finding':'finding.create','form-gov-respond':'finding.respond','form-gov-resolve':'finding.resolve'};
  var type = commands[formId];
  if (!type) return;
  try {
    var raw = localStorage.getItem(GOVERNANCE_STORAGE_KEY);
    if (governanceStale || raw !== governanceLoadedRaw) {governanceStale = true;throw new Error('Kayıtlar başka bir sekmede değişti. Formu kapatıp yeniden açın.');}
    if (raw !== null) governanceDomain.validateStore(JSON.parse(raw));
    var next = governanceDomain.apply(governanceStore,governanceContext(),Object.assign({},values,{type:type}));
    const form=document.getElementById(formId);
    if(form?.dataset.busy)return;
    const attachment=form?.querySelector('[data-scan]')?.scanFile;
    if(type==='expense.create' && values.scanRef?.trim()){
      next=governanceDomain.apply(next,governanceContext(),{type:'expense.evidence',expenseId:next.expenses.at(-1).id,reference:values.scanRef,title:values.title,amount:values.amount,body:values.note||values.title});
    }
    if(type==='expense.create'){
      const candidate=next.expenses.at(-1);
      const existing=dailyFinanceUI.similar(governanceDomain.select(governanceStore,governanceContext()).expenses,candidate);
      if(existing){
        const signature=JSON.stringify([existing.id,candidate.supplier,candidate.date,candidate.amountCents,values.scanRef]);
        const confirmation=form.querySelector('[data-confirm-expense]');
        if(!confirmation?.checked || confirmation.dataset.confirmExpense!==signature){
          const warning=form.querySelector('[data-gov-error]');
          warning.hidden=false;
          warning.textContent='Aynı gün, aynı tedarikçi ve aynı tutarla bir kayıt var. '+existing.title+' · '+existing.supplier+' · '+dailyFinanceUI.money(existing.amountCents);
          const label=document.createElement('label');
          const check=document.createElement('input');
          check.type='checkbox';
          check.dataset.confirmExpense=signature;
          label.append(check,' Ayrı bir harcama olduğunu kontrol ettim. Yeniden kaydet.');
          warning.append(label);
          check.focus();
          return;
        }
      }
    }
    if(attachment){
      const item=type==='expense.create'?next.expenses.at(-1):next.expenses.find(x=>x.id===values.expenseId);
      const key=crypto.randomUUID();
      const previous=item.scanId;
      form.dataset.busy='1';
      try{
        await YonetirScan.store(key,attachment);
        if(!form.isConnected||state.role!=='admin'||raw!==localStorage.getItem(GOVERNANCE_STORAGE_KEY)||JSON.stringify(values)!==JSON.stringify(Object.fromEntries(new FormData(form)) )||attachment!==form.querySelector('[data-scan]').scanFile){
          throw new Error('Form veya kayıt değişti. Kontrol edip yeniden kaydedin.');
        }
        item.scanId=key;
        localStorage.setItem(GOVERNANCE_STORAGE_KEY,JSON.stringify(next));
        if(previous)YonetirScan.remove(previous).catch(()=>{});
      }catch(err){YonetirScan.remove(key).catch(()=>{});throw err;}
      finally{delete form.dataset.busy;}
    }
    // Commit to durable browser storage before updating the visible model.
    var serialized = JSON.stringify(next);
    if(!attachment)localStorage.setItem(GOVERNANCE_STORAGE_KEY,serialized);
    governanceLoadedRaw = serialized;
    governanceStore = next;
    state.modal = null;
    if (type.startsWith('finding.')) go('audit');
    else {state.governanceTab = type.startsWith('meeting.') ? 'meetings' : 'expenses';state.governanceFilter = 'all';go(state.page==='expenses'&&type.startsWith('expense.')?'expenses':'governance');}
    toast('Kayıt işleniyor.');
  } catch (error) {
    var warning = document.querySelector('[data-gov-error]');
    var message = error.name === 'QuotaExceededError' || error.name === 'SecurityError' ? 'Tarayıcı kaydı saklayamadı. İşlem kaydedilmedi; formdaki bilgiler korunuyor.' : error.message;
    if (warning) {warning.hidden=false;warning.textContent=message;warning.setAttribute('tabindex','-1');warning.focus();}
    else toast(message);
  }
}
function modalHTML(){if(!state.modal)return '';if(state.modal.type.startsWith('arr:'))return arrearsController.modal(state.modal.type.slice(4),state.modal.id);if(state.modal.type.startsWith('br:'))return buildingRulesController.modal(state.modal.type.slice(3),state.modal.id);if(state.modal.type.startsWith('annual:'))return annualController.modal(state.modal.type.slice(7),state.modal.id);if(state.modal.type.startsWith('svc:'))return advisoryController.modal(state.modal.type.slice(4),state.modal.id);if(state.modal.type.startsWith('gov:'))return governanceModal();return '';}
document.addEventListener('input',function(e){var arrForm=e.target.closest('form[id^="form-arr-"]');if(arrForm)arrearsController.capture(arrForm.id,Object.fromEntries(new FormData(arrForm)));var brForm=e.target.closest('form[id^="form-br-"]');if(brForm)buildingRulesController.capture(brForm.id,Object.fromEntries(new FormData(brForm)));var votingForm=e.target.closest('form[id^="form-voting-"]');if(votingForm)decisionVotingController.capture(votingForm);var form=e.target.closest('form[id^="form-premium-"]');if(form)premiumController.capture(form);var docForm=e.target.closest('form[id^="form-doc-"]');if(docForm)documentController.capture(docForm);});
document.addEventListener('change',function(e){var arrForm=e.target.closest('form[id^="form-arr-"]');if(arrForm){arrearsController.capture(arrForm.id,Object.fromEntries(new FormData(arrForm)));return;}var brForm=e.target.closest('form[id^="form-br-"]');if(brForm){buildingRulesController.capture(brForm.id,Object.fromEntries(new FormData(brForm)));return;}var votingForm=e.target.closest('form[id^="form-voting-"]');if(votingForm){decisionVotingController.capture(votingForm);return;}if(e.target.id==='annual-year'){annualController.changeYear(e.target.value);return;}var docForm=e.target.closest('form[id^="form-doc-"]');if(docForm){documentController.capture(docForm);return;}if(e.target.name==='docSection'){documentController.change(e.target.name,e.target.value);return;}var form=e.target.closest('form[id^="form-premium-"]');if(form){premiumController.capture(form);return;}if(e.target.id==='premium-plan'){premiumController.changePlan(e.target.value);return;}if(e.target.id==='advisory-case'){advisoryController.action('svcSelect',e.target.value);return;}if(e.target.id==='governance-period'){changeGovernancePeriod(e.target.value);return;}if(e.target.id==='governance-expense-filter'){state.governanceFilter=e.target.value;render();return;}});
