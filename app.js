/* PIST Yönetir V16 ürün ön izlemesi. */
(function(){
'use strict';
// First release focuses on dues, recorded expenses, planned work and requests.
// Meter data and adapters are retained for a later release.
var FIRST_RELEASE_METERS = false;
var MEDIA={courtyard:'https://d8j0ntlcm91z4.cloudfront.net/user_3MBeVCrxJid1Oq3GDytAeSIHxrZ/hf_20261125_144749_d7cd65ed-5993-4d5c-bd4c-46251b9405d9.png',lobby:'https://d8j0ntlcm91z4.cloudfront.net/user_3MBeVCrxJid1Oq3GDytAeSIHxrZ/hf_20261125_144746_9049c210-905b-4632-a95c-30cf564ef066.png'};
var PATHS={grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M9 21v-9h6v9"/>',building:'<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 6h1m4 0h1M9 10h1m4 0h1M9 14h1m4 0h1M9 18h6"/>',wallet:'<rect x="2" y="5" width="20" height="16" rx="2"/><path d="M2 9h20m-6 6h3M5 5V3h14"/>',chart:'<path d="M3 3v18h18"/><path d="m7 16 4-5 4 3 5-8"/>',droplet:'<path d="M12 22c4.9 0 8-3.2 8-7.4S14 5 12 2C10 5 4 10.4 4 14.6S7.1 22 12 22z"/>',tool:'<path d="M14.7 6.3a5 5 0 0 0-6.4 6.4L2 18.7 5.3 22l6.3-6.3a5 5 0 0 0 6.4-6.4l-3.7 3.7-3.3-3.3z"/>',bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',users:'<circle cx="9" cy="7" r="4"/><path d="M2 21v-2a7 7 0 0 1 14 0v2M17 3a4 4 0 0 1 0 8M19 13a6 6 0 0 1 3 6v2"/>',file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',chevron:'<path d="m9 18 6-6-6-6"/>',arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',plus:'<path d="M12 5v14M5 12h14"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',filter:'<path d="M4 7h16M7 12h10m-7 5h4"/>',close:'<path d="M5 5l14 14M19 5 5 19"/>',menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',check:'<path d="m4 12 5 5L20 6"/>',alert:'<path d="m10 3-8 15a2 2 0 0 0 2 3h16a2 2 0 0 0 2-3L14 3a2 2 0 0 0-4 0zM12 9v4m0 4h.01"/>',mail:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m3 6 9 7 9-7"/>',credit:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 9h20M6 15h4"/>',activity:'<path d="M2 12h4l3-7 5 14 3-7h5"/>',more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',spark:'<path d="m12 2-2 8-8 2 8 2 2 8 2-8 8-2-8-2z"/>',print:'<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 15h12v7H6z"/>',phone:'<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',message:'<path d="M21 11.5a8 8 0 0 1-8.5 8H3l2-4.5A8 8 0 1 1 21 11.5z"/>',key:'<circle cx="7" cy="15" r="5"/><path d="m11 11 10-9v6h-4v4h-4"/>',leaf:'<path d="M20 4C9 4 4 8 4 16c0 3 2 5 5 5 8 0 12-7 11-17zM4 21c2-6 8-11 13-13"/>',copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M4 12h2m12 0h2M12 4v2m0 12v2m-5.7-13.7 1.5 1.5m8.4 8.4 1.5 1.5m0-11.4-1.5 1.5m-8.4 8.4-1.5 1.5"/>'};
function icon(name,size){return '<svg width="'+(size||17)+'" height="'+(size||17)+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(PATHS[name]||PATHS.grid)+'</svg>';}
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function currency(n){return '₺'+Number(n||0).toLocaleString('tr-TR',{maximumFractionDigits:0});}
function storage(key,fallback){try{var raw=localStorage.getItem('ya-v14-'+key);return raw?JSON.parse(raw):fallback;}catch(e){return fallback;}}
function save(key,val){try{localStorage.setItem('ya-v14-'+key,JSON.stringify(val));}catch(e){}}
var seedUnits=[['A-03','Merve Akın','A Blok',4500,'Ödendi'],['A-11','Serkan Yılmaz','A Blok',4500,'Ödendi'],['A-18','Burak Koç','A Blok',4500,'Bekliyor'],['B-08','Elif Kaya','B Blok',4500,'Bekliyor'],['B-21','Deniz Demir','B Blok',4750,'Gecikti'],['B-24','Can Eren','B Blok',4500,'Ödendi'],['C-04','Selin Şahin','C Blok',4500,'Ödendi'],['C-18','Bora Öztürk','C Blok',4250,'Ödendi'],['C-21','Nehir Aydın','C Blok',4500,'Gecikti'],['D-06','Burcu Aslan','D Blok',4500,'Ödendi'],['D-12','Berk Yıldız','D Blok',4500,'Ödendi'],['D-22','Murat Aydın','D Blok',4500,'Bekliyor']].map(function(r,i){return{id:i+1,unit:r[0],name:r[1],block:r[2],amount:r[3],status:r[4],date:'30.11.2026'}});
var seedTickets=[{id:2041,title:'B Blok asansör kapısı',category:'Teknik',unit:'B-08',status:'İşlemde',priority:'Acil',owner:'Teknik Ekip',desc:'Kapı kapanırken ses geliyor ve uyarı veriyor.'},{id:2042,title:'Bahçe aydınlatması',category:'Elektrik',unit:'A-03',status:'Yeni',priority:'Normal',owner:'Atanmadı',desc:'Yürüyüş yolundaki iki armatür çalışmıyor.'},{id:2043,title:'Otopark bariyer sensörü',category:'Otopark',unit:'D-12',status:'Atandı',priority:'Normal',owner:'Mehmet / Teknik',desc:'Giriş bariyeri zaman zaman geç açılıyor.'},{id:2044,title:'Ortak alan su basıncı',category:'Su',unit:'C-21',status:'Yeni',priority:'Acil',owner:'Atanmadı',desc:'C Blok üst katlarda basınç düşük.'},{id:2045,title:'Daire içi tesisat kontrolü',category:'Teknik',unit:'C-04',status:'Tamamlandı',priority:'Normal',owner:'Teknik Ekip',desc:'Kontrol tamamlandı.'}];
var seedMeters=[{unit:'A-03',id:'SU-1003',water:18.3,electric:164,gas:42,battery:92,status:'Okundu',date:'25 Kas, 14:12'}, {unit:'A-11',id:'SU-1011',water:15.8,electric:158,gas:37,battery:86,status:'Okundu',date:'25 Kas, 14:10'}, {unit:'B-08',id:'SU-2008',water:21.2,electric:197,gas:49,battery:78,status:'Okundu',date:'25 Kas, 13:58'}, {unit:'B-21',id:'SU-2021',water:48.6,electric:212,gas:61,battery:53,status:'Anomali',date:'24 Kas, 18:02'}, {unit:'C-04',id:'SU-3004',water:17.9,electric:149,gas:32,battery:85,status:'Okundu',date:'25 Kas, 14:07'}, {unit:'C-21',id:'SU-3021',water:0,electric:0,gas:0,battery:14,status:'Bağlantı yok',date:'22 Kas, 09:15'}, {unit:'D-06',id:'SU-4006',water:16.6,electric:166,gas:39,battery:91,status:'Okundu',date:'25 Kas, 14:11'}, {unit:'D-22',id:'SU-4022',water:19.1,electric:179,gas:44,battery:75,status:'Okundu',date:'25 Kas, 14:04'}];
var seedNews=[{id:1,title:'Planlı su kesintisi hakkında',body:'27 Kasım Cuma 11:00–13:00 arasında depo bakım çalışması yapılacaktır.',date:'25 Kas 2026',kind:'Bilgilendirme'},{id:2,title:'Kasım ayı genel kurul toplantısı',body:'Genel kurul toplantısı 30 Kasım saat 19:00’da sosyal tesis salonunda gerçekleştirilecektir.',date:'23 Kas 2026',kind:'Toplantı'},{id:3,title:'Bahçe bakım programı',body:'Peyzaj bakım ekipleri cuma günü 09:00–14:00 saatleri arasında sahada olacaktır.',date:'20 Kas 2026',kind:'Bakım'}];
var seedBookings=[{id:901,resource:'Sosyal Tesis Salonu',date:'2026-11-28',time:'18:00',unit:'B-08',note:'Aile buluşması',status:'Onay bekliyor'},{id:902,resource:'Toplantı Odası',date:'2026-11-27',time:'15:00',unit:'A-03',note:'',status:'Onaylandı'}];
var seedDocs=[{id:301,title:'Kasım 2026 yönetim kurulu özeti',category:'Karar özeti',date:'2026-11-21',body:'Ortak alan aydınlatma bakımının yenilenmesi ve asansör servis planının güncellenmesi kararlaştırılmıştır.'},{id:302,title:'2026 işletme projesi — bilgilendirme',category:'İşletme projesi',date:'2026-01-15',body:'Bu ekran temsili özet göstermektedir. İmzalı veya hukuken geçerli belge bulunmamaktadır.'},{id:303,title:'Yangın güvenliği hatırlatması',category:'Bilgilendirme',date:'2026-11-20',body:'Acil kaçış koridorları boş tutulmalıdır. Saha kontrolü için yönetime başvurunuz.'}];
var seedBank=[{id:401,date:'2026-11-24',note:'A18 Aidat Kasım',amount:4500,unit:'A-18',status:'Eşleştirilmedi'},{id:402,date:'2026-11-25',note:'B08 Kasım aidat',amount:4500,unit:'B-08',status:'Eşleştirilmedi'},{id:403,date:'2026-11-25',note:'Ortak alan malzeme iadesi',amount:620,unit:'',status:'İncelenecek'}];
var seedMoves=[{id:501,unit:'A-11',kind:'Taşınma',date:'2026-11-29',time:'10:00',note:'Yük asansörü kullanımı',status:'Onay bekliyor'}];
var seedPolls=[{id:601,title:'Ortak alan toplantısı için saat tercihi',description:'Toplantının uygun saatini belirlemek için görüşünüzü paylaşın.',options:['Hafta içi 19:00','Cumartesi 14:00','Pazar 12:00'],votes:{},closed:false,date:'2026-12-01'}];
function todayISO(){var parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());var p=Object.fromEntries(parts.map(function(x){return[x.type,x.value];}));return p.year+'-'+p.month+'-'+p.day;}
function dateTR(s){if(!s)return '—';var d=new Date(s+'T12:00:00');return Number.isNaN(d.valueOf())?s:d.toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric'});}
const DEMO_SESSION_KEY = 'ya-v16-demo-session';
const DEMO_ACCOUNTS = {
  admin: { name: 'Murat Kaya', initials: 'MK', label: 'Yönetici', work: 'Aidat, daireler ve site operasyonu' },
  resident: { name: 'Elif Kaya', initials: 'EK', label: 'Sakin', unit: 'B-08', work: 'B-08 · Aidat, talepler ve iş planı' },
  advisor: { name: 'Deniz Acar', initials: 'DA', label: 'Yönetim Danışmanı', work: 'Premium · danışmanlık ve ödeme takibi' },
  lawyer: { name: 'Av. Ece Demir', initials: 'ED', label: 'Avukat', work: 'Premium · hukuki süreç kayıtları' },
  auditor: { name: 'Selin Arslan', initials: 'SA', label: 'Denetçi', work: 'Dönem, belge ve bulgu incelemesi' },
  field: { name: 'Teknik Ekip', initials: 'TE', label: 'Saha Ekibi', work: 'Atanan talepler ve planlanan işler' },
};

function readDemoSession() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(DEMO_SESSION_KEY));
    return saved && Object.hasOwn(DEMO_ACCOUNTS, saved.role) ? saved : null;
  } catch {
    return null;
  }
}

const restoredSession = readDemoSession();
let entryRole = restoredSession?.role === 'resident' ? 'resident' : 'management';
var state={bookings:storage('bookings',seedBookings),documents:storage('documents',seedDocs),bank:storage('bank',seedBank),moves:storage('moves',seedMoves),polls:storage('polls',seedPolls),role:restoredSession?.role ?? null,page:restoredSession?.page ?? null,units:storage('units',seedUnits),tickets:storage('tickets',seedTickets),news:storage('news',seedNews),meters:storage('meters',seedMeters),visitors:storage('visitors',[{name:'Ahmet Arslan',unit:'B-08',date:'25 Kas',status:'Onaylı',code:'582941'},{name:'Zeynep Demir',unit:'A-03',date:'26 Kas',status:'Beklemede',code:'—'}]),modal:null,nav:false,tab:'all',meterKind:'water',range:'6',query:'',feedback:''};
var NAV={admin:[['overview','Genel Bakış','grid'],['units','Bağımsız Bölümler','building'],['dues','Aidat & Tahsilat','wallet'],['finance','Finans & Raporlar','chart'],['governance','Kararlar & Defter','file'],['audit','Denetim & Bulgular','shield'],['advisory','Yönetim Danışmanlığı','users'],['meters','Akıllı Sayaç','droplet'],['tickets','Arıza & İş Emirleri','tool'],['news','Duyurular','bell'],['visitors','Ziyaretçiler','users'],['bookings','Ortak Alan Rezervasyonu','calendar'],['moves','Taşınma ve İzinler','key'],['documents','Belgeler ve Kararlar','file'],['bank','Banka Hareketleri','credit'],['polls','Anket ve Oylamalar','message'],['services','Hizmet Pazarı','spark'],['settings','Yardım ve Ayarlar','settings']],resident:[['resident','Ana Sayfa','home'],['dues','Aidat & Ödemeler','wallet'],['tickets','Taleplerim','tool'],['meters','Sayaçlarım','droplet'],['news','Duyurular','bell'],['visitors','Ziyaretçi Daveti','users'],['bookings','Rezervasyonlarım','calendar'],['moves','Taşınma Bildirimi','key'],['documents','Belgeler','file'],['polls','Anketler','message'],['services','Hizmetler','spark'],['settings','Yardım','settings']],field:[['field','Saha Özetim','grid'],['tickets','Görevlerim','tool'],['meters','Sayaç Kontrolleri','droplet'],['moves','Taşınma Takvimi','key'],['news','Duyurular','bell'],['settings','Yardım','settings']]};
NAV.auditor=[['audit','Denetim Merkezi','shield'],['governance','Kararlar & Giderler','file'],['settings','Yardım ve Ayarlar','settings']];
NAV.advisor=[['advisory','Yönetim Danışmanlığı','users'],['settings','Yardım ve Ayarlar','settings']];
NAV.lawyer=[['advisory','Hukuki Süreç Takibi','file'],['settings','Yardım ve Ayarlar','settings']];
NAV.admin.push(['studio','Yönetim Merkezi','activity']);
NAV.resident.push(['studio','Aidatım Nereye Gidiyor?','chart']);
NAV.admin.splice(7,0,['premium','Paket ve Kontroller','shield']);
['advisor','lawyer','auditor'].forEach(function(role){NAV[role].splice(1,0,['premium','Paket ve Kontroller','shield']);});
['admin','advisor','lawyer','auditor'].forEach(function(role){NAV[role].splice(1,0,['paperwork','Evrak ve Defter Asistanı','file']);});
['admin','advisor','lawyer','auditor'].forEach(function(role){NAV[role].forEach(function(item){if(item[0]==='paperwork')item[1]='Evrak Asistanı';if(role==='admin'&&item[0]==='documents')item[1]='Belge Arşivi';if(role==='admin'&&item[0]==='advisory')item[1]='Danışmanlık';});});
NAV.admin.splice(1,0,['expenses','Masraf Takibi','file'],['annual','Yıllık İş Planı','calendar']);
NAV.resident.splice(3,0,['annual','Binamızın İş Planı','calendar']);
NAV.field.splice(2,0,['annual','Planlanan İşler','calendar']);
NAV.auditor.splice(1,0,['expenses','Masraf Kayıtları','file']);
NAV.admin.forEach(function(item){if(item[0]==='tickets')item[1]='Talepler ve İşler';if(item[0]==='dues')item[1]='Aidat Takibi';});
['admin','resident','field','advisor','lawyer','auditor'].forEach(function(role){NAV[role].push(['owners','Kat Malikleri ve Kurallar','building']);});
['admin','resident','advisor','lawyer','auditor'].forEach(function(role){NAV[role].push(['decisions','Oylama ve Tutanak','users']);});
['admin','resident','field','advisor','lawyer','auditor'].forEach(function(role){NAV[role].push(['rules','Apartman Kuralları','shield']);});
['admin','advisor','lawyer','auditor'].forEach(function(role){NAV[role].push(['arrears','Aidat ve Gecikme','clock']);});
var premiumController=window.YonetirPremium.create({state:function(){return state;},helpers:{esc:esc,icon:icon,dateTR:dateTR,title:title},render:render,toast:toast});
var advisoryController=window.YonetirAdvisoryController.create({state:function(){return state;},plan:function(){return premiumController.current();},actor:function(){return DEMO_ACCOUNTS[state.role]?.name||'Demo kullanıcı';},helpers:{esc:esc,icon:icon,dateTR:dateTR,title:title,button:button},render:render,go:go,openModal:openModal,toast:toast});
var governanceDomain = window.YonetirGovernance;
var governanceUI = window.YonetirGovernanceUI.create({esc:esc,icon:icon,dateTR:dateTR,title:title,button:button});
var dailyFinanceUI = window.YonetirDailyFinanceUI.create({esc:esc,icon:icon,dateTR:dateTR,title:title,domain:governanceDomain});
var ownersGuideUI=window.YonetirOwnersGuideUI.create({esc:esc,icon:icon,title:title,dateTR:dateTR});
var buildingSetupController=window.YonetirBuildingSetup.create({state:function(){return state;},helpers:{esc:esc,icon:icon},render:render,openModal:openModal,toast:toast});
var annualController = window.YonetirAnnualPlanController.create({state:function(){return state;},actor:function(){return DEMO_ACCOUNTS[state.role]?.name||'Demo kullanıcı';},helpers:{esc:esc,icon:icon,dateTR:dateTR,title:title},render:render,go:go,openModal:openModal,toast:toast,today:todayISO});
var GOVERNANCE_STORAGE_KEY = 'yonetir-governance-v1';
var governanceStorageError = '';
var governanceStale = false;
var governanceLoadedRaw = null;
state.governancePeriod = '2026-12';
state.governanceTab = 'expenses';
state.governanceFilter = 'all';
var governanceStore = readGovernanceStore();
var documentController=window.YonetirDocumentController.create({state:function(){return state;},plan:function(){return premiumController.current();},actor:function(){return DEMO_ACCOUNTS[state.role]?.name||'Demo kullanıcı';},helpers:{esc:esc,icon:icon,dateTR:dateTR,title:title},render:render,go:go,toast:toast,meeting:function(id){if(!governanceStore||governanceStorageError||!['admin','auditor'].includes(state.role))return null;return governanceDomain.select(governanceStore,governanceContext()).meetings.find(function(m){return m.id===id;})||null;}});
var decisionVotingController=window.YonetirDecisionVotingController.create({state:function(){return state;},context:decisionVotingContext,helpers:{esc:esc,icon:icon,dateTR:dateTR,title:title},render:render,go:go,toast:toast});


var arrearsController=window.YonetirArrearsUI.create({state:function(){return state;},context:workflowContext,helpers:{esc:esc,icon:icon,dateTR:dateTR,title:title},render:render,go:go,openModal:openModal,toast:toast,today:todayISO,debtSource:arrearsDebtSource,handoff:workflowHandoff});
var buildingRulesController=window.YonetirBuildingRulesUI.create({state:function(){return state;},context:workflowContext,helpers:{esc:esc,icon:icon,dateTR:dateTR,title:title},units:function(){return state.units.map(function(u){return {unit:u.unit,name:u.name};});},render:render,go:go,openModal:openModal,toast:toast,handoff:workflowHandoff});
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
  return {tenantId:'demo-yonetir',buildingId:'cinar-park',buildingName:'Çınar Park Sitesi',role:state.role,actorName:DEMO_ACCOUNTS[state.role]?.name||'Demo kullanıcı',memberId:state.role==='resident'?'demo-resident-elif-kaya':null,planCode:plan.planCode,planVersion:plan.planVersion};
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
  return {tenantId:'demo-yonetir',buildingId:'cinar-park',period:state.governancePeriod,role:state.role,actorName:DEMO_ACCOUNTS[state.role]?.name || 'Demo kullanıcı'};
}
function readGovernanceStore() {
  try {
    var raw = localStorage.getItem(GOVERNANCE_STORAGE_KEY);
    var stored = raw === null ? governanceDomain.createSeed() : JSON.parse(raw);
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
function ownersPage(){return ownersGuideUI.page({role:state.role,buildingName:'Çınar Park Sitesi · Örnek çalışma alanı',sourcesCheckedOn:window.YonetirOwnersGuideData.checkedOn,rules:window.YonetirOwnersGuideData.rules,setupHtml:buildingSetupController.card()});}
function ownersAction(name){
  if(!['admin','advisor'].includes(state.role))return;
  var templates={ownerMeeting:'meeting_pack',ownerElection:'manager_election',ownerRules:'house_rules'};
  if(!Object.hasOwn(templates,name))return;
  go('paperwork');
  documentController.action('docNew',templates[name]);
}
function advisoryTeaser() {
  return '<section class="gov-teaser"><span class="gov-teaser-icon">'+icon('users',22)+'</span><div><strong>Yönetim danışmanlığı ve süreç takibi</strong><p>Danışman, yönetici ve avukatla ödeme ve süreç takibi.</p></div><button type="button" class="btn" data-go="advisory">Dosya merkezini aç '+icon('arrow',15)+'</button></section>';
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
  return rows.length ? '<div class="records-list search-results">' + rows.map(function(e){return '<button type="button" class="record-row result-row" data-action="govDetail" data-id="' + esc(e.id) + '"><span class="record-icon">' + icon('file',18) + '</span><span class="record-main"><strong>' + esc(e.title) + '</strong><small>' + esc(e.supplier) + ' · ' + governanceUI.money(e.amountCents) + '</small></span>' + icon('arrow',15) + '</button>';}).join('') + '</div>' : '<div class="empty">Seçili dönemde eşleşen gider yok.</div>';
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
    toast('Örnek kayıt kaydedildi.');
  } catch (error) {
    var warning = document.querySelector('[data-gov-error]');
    var message = error.name === 'QuotaExceededError' || error.name === 'SecurityError' ? 'Tarayıcı kaydı saklayamadı. İşlem kaydedilmedi; formdaki bilgiler korunuyor.' : error.message;
    if (warning) {warning.hidden=false;warning.textContent=message;warning.setAttribute('tabindex','-1');warning.focus();}
    else toast(message);
  }
}
window.addEventListener('storage',function(event){
  if (event.key !== GOVERNANCE_STORAGE_KEY && event.key !== null) return;
  if (state.modal && state.modal.type.startsWith('gov:')) {governanceStale=true;return;}
  governanceStore = readGovernanceStore();
  if (state.role && ['governance','audit','overview','expenses','finance'].includes(state.page)) render();
});
function roleName(){return DEMO_ACCOUNTS[state.role].label;}
function navSet(){return (NAV[state.role] || []).filter(function(item){return FIRST_RELEASE_METERS||item[0]!=='meters';});}
function navName(){var n=navSet().find(function(x){return x[0]===state.page;});return n?n[1]:'Genel Bakış';}

function persistDemoSession() {
  try {
    if (state.role) sessionStorage.setItem(DEMO_SESSION_KEY, JSON.stringify({ role: state.role, page: state.page }));
    else sessionStorage.removeItem(DEMO_SESSION_KEY);
  } catch { /* The open preview continues if tab storage is unavailable. */ }
}

function resetView() {
  state.nav = false;
  state.modal = null;
  state.query = '';
  state.tab = 'all';
}

function focusMain() {
  document.getElementById('main-content')?.focus();
}

function startDemoSession(role) {
  if (!Object.hasOwn(DEMO_ACCOUNTS, role)) return;
  state.role = role;
  state.page = navSet()[0][0];
  resetView();
  persistDemoSession();
  render();
  window.scrollTo(0, 0);
  focusMain();
}

function endDemoSession() {
  YStudio.reset();
  documentController.resetSession();
  decisionVotingController.resetSession();
  arrearsController.resetSession();
  buildingRulesController.resetSession();
  entryRole = state.role === 'resident' ? 'resident' : 'management';
  state.role = null;
  state.page = null;
  resetView();
  persistDemoSession();
  const status = document.getElementById('toast');
  status.className = 'toast-msg';
  status.textContent = '';
  render();
  window.scrollTo(0, 0);
  focusMain();
}

function go(id) {
  if (!navSet().some((item) => item[0] === id)) return;
  state.page = id;
  resetView();
  persistDemoSession();
  render();
  window.scrollTo(0, 0);
  focusMain();
}

function demoEntry() {
  const isResident = entryRole === 'resident';
  const choices = isResident ? ['resident'] : ['admin', 'advisor', 'lawyer', 'auditor', 'field'];
  const groups = [
    { id: 'management', label: 'Yönetim', icon: 'building' },
    { id: 'resident', label: 'Sakin', icon: 'home' },
  ];
  return `<main id="main-content" class="demo-entry" tabindex="-1">
    <aside class="demo-entry-cover" aria-label="Örnek site">
      <div class="entry-story"><span class="entry-story-kicker">DAHA DÜZENLİ BİR YAŞAM</span><h2>Binanızın işleri.<br>Tek bir merkez.</h2><p>Aidatları ve masrafları takip edin. Yılın işlerini planlayın, sakinlerin taleplerini birlikte çözün.</p><div class="entry-story-tags"><span>${icon('wallet',16)} Aidat</span><span>${icon('file',16)} Masraf</span><span>${icon('calendar',16)} İş planı</span></div></div>
      <span class="entry-location">${icon('building', 19)} Çınar Park Sitesi <small>Örnek yaşam alanı</small></span>
    </aside>
    <section class="demo-entry-content" aria-labelledby="demo-entry-heading">
      <div class="demo-entry-card">
        <img class="demo-entry-logo" src="/logo-lockup.svg" alt="PIST Yönetir Site Yönetim Platformu" width="225" height="48">
        <div class="demo-entry-tabs" role="group" aria-label="Giriş türü">
          ${groups.map((group) => `<button type="button" data-entry-role="${group.id}" aria-pressed="${group.id === entryRole}">${icon(group.icon, 18)} ${group.label}</button>`).join('')}
        </div>
        <h1 id="demo-entry-heading">${isResident ? 'Sakin girişi' : 'Yönetim girişi'}</h1>
        <p>${isResident ? 'Dairenizin aidatını, taleplerinizi ve binanızın iş planını takip edin.' : 'Aidatlar, masraflar, yıllık işler ve talepler için çalışma alanınızı açın.'}</p>
        <div class="demo-entry-accounts" aria-label="Demo hesaplar">
          ${choices.map((role) => {
            const account = DEMO_ACCOUNTS[role];
            return `<button type="button" data-demo-role="${role}">
              <span class="demo-entry-avatar" aria-hidden="true">${account.initials}</span>
              <span><strong>${account.name}</strong><small>${account.label} · ${account.work}</small></span>
              ${icon('chevron', 17)}
            </button>`;
          }).join('')}
        </div>
        <p class="demo-entry-note">${icon('shield', 17)} Örnek kayıtlar bu tarayıcıda tutulur.</p>
      </div>
    </section>
  </main>`;
}

function demoAccountMenu() {
  const account = DEMO_ACCOUNTS[state.role];
  return `<details class="account-menu">
    <summary aria-label="Demo hesap menüsü">
      <span class="avatar" aria-hidden="true">${account.initials}</span>
      <span class="account-menu-label"><b>${account.name}</b><small>${roleName()}</small></span>
      ${icon('chevron', 14)}
    </summary>
    <div class="account-menu-actions">
      <button type="button" data-action="changeSession">${icon('users', 16)} Hesap değiştir</button>
      <button type="button" data-action="logout">${icon('key', 16)} Çıkış yap</button>
    </div>
  </details>`;
}
function toast(msg){var n=document.getElementById('toast');n.className='toast-msg show';n.textContent=msg;clearTimeout(toast.timer);toast.timer=setTimeout(function(){n.className='toast-msg';},3400);}
function badge(txt){var cls=/Ödendi|Okundu|İçe aktarıldı|Tamamlandı|Onaylı|İşlendi/.test(txt)?'ok':/Gecikti|Anomali|Acil|Bağlantı yok/.test(txt)?'danger':/Bekle|Yeni|Atandı/.test(txt)?'warn':'info';return '<span class="pill '+cls+'">'+esc(txt)+'</span>';}
function button(text,act,style,ic,extra){return '<button type="button" class="btn '+(style||'')+'" data-action="'+act+'" '+(extra||'')+'>'+(ic?icon(ic,14):'')+esc(text)+'</button>';}
function navLink(item){return '<button type="button" class="nav-link '+(state.page===item[0]?'active':'')+'" '+(state.page===item[0]?'aria-current="page"':'')+' data-go="'+item[0]+'">'+icon(item[2],16)+'<span>'+item[1]+'</span>'+(item[0]==='tickets'&&state.role==='admin'?'<span class="nav-count">'+state.tickets.filter(function(t){return t.status!=='Tamamlandı';}).length+'</span>':'')+'</button>';}
function navSections(){
  if(state.role==='advisor'||state.role==='lawyer')return [['ÇALIŞMA ALANI',['advisory','arrears','rules','owners','decisions','paperwork']],['HİZMET VE DESTEK',['premium','settings']]];
  if(state.role==='auditor')return [['DENETİM',['audit','expenses','arrears','rules','owners','decisions','governance','paperwork']],['HİZMET VE DESTEK',['premium','settings']]];
  if(state.role==='admin')return [['GÜNLÜK YÖNETİM',['overview','dues','expenses','annual','tickets','studio','owners','decisions']],['BİNAMIZ',['rules','news','units','documents']],['YÖNETİR PRO',['arrears','advisory','paperwork','governance','audit','premium'],true],['DİĞER MODÜLLER',['bank','finance','meters','visitors','moves','bookings','polls','services'],true],['DESTEK',['settings']]];
  if(state.role==='resident')return [['EVİM',['resident','dues','tickets','annual','studio','rules','owners','decisions','news','documents']],['DİĞER İŞLEMLER',['meters','visitors','bookings','moves','polls','services'],true],['DESTEK',['settings']]];
  return [['GÜNLÜK İŞLER',['field','tickets','annual','rules','owners','news']],['DİĞER İŞLEMLER',['meters','moves'],true],['DESTEK',['settings']]];
}
function renderNavSection(group,nav){
  var items=group[1].map(function(id){return nav.find(function(item){return item[0]===id;});}).filter(Boolean);
  if(!items.length)return '';
  var links=items.map(navLink).join('');
  if(!group[2])return '<div class="nav-group">'+group[0]+'</div>'+links;
  var active=items.some(function(item){return item[0]===state.page;});
  return '<details class="nav-secondary"'+(active?' open':'')+'><summary>'+group[0]+icon('chevron',13)+'</summary><div>'+links+'</div></details>';
}
function shell(content){var nav=navSet();var menu='<div class="brand"><img class="brand-lockup" src="/logo-lockup.svg" alt="PIST Yönetir" width="2038" height="316"></div><div class="property"><span class="property-icon">'+icon('building',19)+'</span><div><strong>Çınar Park Sitesi</strong><span>Maltepe · İstanbul</span></div></div>'+navSections().map(function(group){return renderNavSection(group,nav);}).join('')+'<div class="sidebar-footer"><div class="sidebar-foot-card"><b>'+icon('shield',13)+' &nbsp; Veri kaynağı</b><p>Bu sürüm örnek kayıtlarla çalışan etkileşimli bir ürün ön izlemesidir. Gerçek entegrasyonları göstermez.</p><button class="btn small" style="margin-top:11px" data-go="settings">Sürüm bilgisi '+icon('arrow',12)+'</button></div><div class="sidebar-meta">PIST YÖNETİR / ÜRÜN ÖN İZLEME</div></div>';
var mo='<div class="overlay-nav '+(state.nav?'open':'')+'" data-action="navClose"></div>';
var top=`<header class="topbar">
  <div class="top-left">
    <button type="button" class="top-button mobile-only" data-action="navToggle" aria-label="Menüyü aç">${icon('menu', 19)}</button>
    <button type="button" class="top-button mobile-only mobile-search-btn" data-action="search" aria-label="Uygulamada ara">${icon('search', 19)}</button>
    <span class="mobile-brand"><img src="/logo-lockup.svg" alt="PIST Yönetir" width="2038" height="316"></span>
    <div class="breadcrumb">Çınar Park <span class="sep">/</span> <b>${esc(navName())}</b></div>
  </div>
  <div class="top-right">
    <div class="search">${icon('search', 15)}<input id="global-search" aria-label="Uygulamada ara"
      placeholder="${state.role === 'admin' ? 'Daire, sakin veya işlem ara…' : state.role === 'auditor' ? 'Gider veya tedarikçi ara…' : ['advisor','lawyer'].includes(state.role) ? 'Dosya veya bölüm ara…' : 'Talep veya duyuru ara…'}" autocomplete="off"><kbd>⌘ K</kbd></div>
    <span class="demo-tag">ÖRNEK VERİ</span>
    <button type="button" class="top-button" data-action="notifications" aria-label="Bildirimleri aç">${icon('bell', 17)}<i class="dot"></i></button>
    ${demoAccountMenu()}
  </div>
</header>`;
var mobileRoutes={admin:['overview','dues','expenses','tickets'],advisor:['advisory','paperwork','premium'],lawyer:['advisory','paperwork','premium'],auditor:['audit','expenses','governance'],resident:['resident','dues','annual','tickets'],field:['field','tickets','annual','news']};
var mobileLabels={overview:'Özet',resident:'Evim',field:'Özet',dues:state.role==='resident'?'Ödeme':'Aidat',paperwork:'Evrak',expenses:'Masraf',annual:'İş planı',tickets:state.role==='resident'?'Talepler':'İşler',advisory:'Dosyalar',premium:'Paket',audit:'Denetim',governance:'Kayıtlar',meters:'Sayaç',moves:'Taşınma',news:'Duyuru'};
var mobileItems=(mobileRoutes[state.role]||[]).map(function(id){return nav.find(function(item){return item[0]===id;});}).filter(Boolean);
var b='<nav class="mobile-nav" aria-label="Mobil gezinme">'+mobileItems.map(function(x){return '<button type="button" class="'+(state.page===x[0]?'active':'')+'"'+(state.page===x[0]?' aria-current="page"':'')+' data-go="'+x[0]+'">'+icon(x[2],20)+'<span>'+esc(mobileLabels[x[0]]||x[1])+'</span></button>';}).join('')+'<button type="button" data-action="navToggle">'+icon('menu',20)+'<span>Diğer</span></button></nav>';
return '<div class="app app-role-'+esc(state.role)+'">'+mo+'<aside class="sidebar '+(state.nav?'open':'')+'">'+menu+'</aside><div class="main-wrap">'+top+'<main class="page page-'+esc(state.page)+'" id="main-content" tabindex="-1">'+content+'<div class="footer-note">PIST Yönetir · Ürün ön izlemesi. Örnek kayıtlar bu tarayıcıda saklanır.</div></main></div>'+b+'</div>'+modalHTML();}
function title(over,head,sub,actions){return '<div class="page-title"><div><div class="eyebrow">'+over+'</div><h1>'+head+'</h1><p class="subtitle">'+sub+'</p></div><div class="header-actions">'+(actions||'')+'</div></div>';}
function metric(lbl,num,note,ic,trend){return '<div class="card metric"><div class="metric-top">'+esc(lbl)+'<div class="metric-icon">'+icon(ic||'chart',15)+'</div></div><div class="metric-val">'+num+'</div><div class="metric-bottom">'+(trend?'<span class="trend '+(trend.indexOf('-')===0?'bad':'')+'">'+esc(trend)+'</span>':'')+esc(note)+'</div></div>';}
function chartSVG(series){var paid=series||[56,68,61,79,83,92],expense=[43,48,51,58,53,65],months=paid.length===12?['Ara','Oca','Şub','Mar','Nis','May','Haz','Tem','Ağu','Eyl','Eki','Kas']:['Haz','Tem','Ağu','Eyl','Eki','Kas'];var count=paid.length,step=600/(count-1);var p=paid.map(function(n,i){return [28+i*step,184-(n*1.65)];});var e=expense.map(function(n,i){return [28+i*step,184-(n*1.65)];});function path(points){return points.map(function(v,i){return (i?'L':'M')+v[0]+','+v[1];}).join(' ');}var area=path(p)+' L'+p[p.length-1][0]+',184 L28,184 Z';var grid=[25,65,105,145,184].map(function(y){return '<line class="chart-gridline" x1="28" y1="'+y+'" x2="628" y2="'+y+'"/>';}).join('');var labels=months.map(function(m,i){return '<text class="chart-label" x="'+(28+i*step)+'" y="206" text-anchor="middle">'+m+'</text>';}).join('');var dots=p.map(function(v){return '<circle cx="'+v[0]+'" cy="'+v[1]+'" r="3.8" fill="white" stroke="#12306B" stroke-width="2.4"/>';}).join('');return '<div class="chart-wrap"><svg viewBox="0 0 650 222" role="img" aria-label="Temsilî aidat tahsilat ve gider grafiği"><defs><linearGradient id="garea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#12306B" stop-opacity=".27"/><stop offset="1" stop-color="#12306B" stop-opacity="0"/></linearGradient></defs>'+grid+'<path d="'+area+'" fill="url(#garea)"/><path d="'+path(e)+'" fill="none" stroke="#9AA7BC" stroke-width="2.4" stroke-dasharray="4 6"/><path d="'+path(p)+'" fill="none" stroke="#12306B" stroke-width="3.7" stroke-linecap="round" stroke-linejoin="round"/>'+dots+labels+'</svg></div><div class="legend"><span><b></b> Tahsilat</span><span class="l2"><b></b> Giderler</span><span style="margin-left:auto;color:#a0aebc">Örnek veriler</span></div>';}
function quick(label,desc,ic,action){return '<button type="button" class="quick-item" data-action="'+action+'"><span class="quick-icon">'+icon(ic,16)+'</span><span class="quick-title"><strong>'+label+'</strong><small>'+desc+'</small></span>'+icon('chevron',14)+'</button>';}
function dashboard(){
  var settled=state.units.filter(function(unit){return /^Ödendi|^İşlendi/.test(unit.status);});
  var outstanding=state.units.filter(function(unit){return !/^Ödendi|^İşlendi/.test(unit.status);});
  var overdue=outstanding.filter(function(unit){return unit.status==='Gecikti';});
  var sum=function(rows){return rows.reduce(function(total,unit){return total+unit.amount;},0);};
  var charged=sum(state.units),collected=sum(settled),openBalance=sum(outstanding),lateBalance=sum(overdue);
  var collectionRate=charged?Math.round(collected/charged*100):0;
  var openTickets=state.tickets.filter(function(ticket){return ticket.status!=='Tamamlandı';});
  var urgent=openTickets.filter(function(ticket){return ticket.priority==='Acil';});
  var unmatched=state.bank.filter(function(item){return item.status!=='Eşleştirildi';});
  var audit=null;try{if(governanceStore&&!governanceStorageError)audit=governanceDomain.summary(governanceStore,governanceContext());}catch(_){}
  function stat(label,value,note,action,target,tone){
    var glyph=label==='Tahsil edilen'?'wallet':label==='Geciken bakiye'?'clock':label==='Kayıtlı masraf'?'file':'tool';
    return '<button type="button" class="work-stat '+(tone||'')+'" data-action="'+action+'"'+(target?' data-id="'+esc(target)+'"':'')+'><span class="work-stat-label"><span class="work-stat-symbol">'+icon(glyph,18)+'</span>'+esc(label)+icon('arrow',14)+'</span><strong'+(String(value).length>8?' class="work-stat-long"':'')+'>'+esc(value)+'</strong><span class="work-stat-note">'+esc(note)+'</span></button>';
  }
  function priority(label,description,count,action,target,tone){
    return '<button type="button" class="work-priority" data-action="'+action+'"'+(target?' data-id="'+esc(target)+'"':'')+'><span class="work-priority-dot '+(tone||'')+'"></span><span><strong>'+esc(label)+'</strong><small>'+esc(description)+'</small></span><b>'+esc(count)+'</b>'+icon('chevron',14)+'</button>';
  }
  var header=title('ÇINAR PARK SİTESİ','Yönetim merkezi','Apartmanınızın mali durumu ve gündemi.',button('Yeni işlem','newOperation','primary','plus'));
  var scope='<div class="work-context"><div><span class="work-period">'+icon('calendar',15)+' Kasım 2026 <small>Aidat dönemi</small></span><span class="work-property-context">'+icon('building',15)+' 4 blok · 128 daire</span></div><span class="work-demo"><i></i> '+state.units.length+' örnek daire kaydı</span></div>';
  var paidPart=charged?collected/charged*100:0,latePart=charged?lateBalance/charged*100:0,pendingPart=charged?Math.max(0,100-paidPart-latePart):0;
  var hero='<button type="button" class="work-stat work-stat-lead" data-action="dashboardDues" data-id="all"><span class="work-stat-label"><span class="work-stat-symbol">'+icon('wallet',20)+'</span>Tahsil edilen<span class="work-hero-period">Kasım 2026</span></span><strong>'+esc(currency(collected))+'</strong><span class="work-hero-total">'+esc(currency(charged))+' toplam tahakkuk üzerinden</span><span class="work-hero-progress"><span class="work-rate-row"><span>Tahsilat oranı</span><span class="work-percentage">%'+collectionRate+'</span></span><span class="work-collection-bar" role="img" aria-label="Ödenen yüzde '+Math.round(paidPart)+', bekleyen yüzde '+Math.round(pendingPart)+', geciken yüzde '+Math.round(latePart)+'"><i style="width:'+paidPart+'%"></i><i class="pending" style="width:'+pendingPart+'%"></i><i class="overdue" style="width:'+latePart+'%"></i></span></span><span class="work-hero-foot"><span>'+settled.length+' ödenmiş kayıt</span><span>Kayıtları incele '+icon('arrow',16)+'</span></span></button>';
  var metrics='<div class="work-metrics work-bento">'+hero+stat('Geciken bakiye',currency(lateBalance),overdue.length+' kayıt takip bekliyor','dashboardDues','Gecikti',lateBalance?'attention':'')+stat('Kayıtlı masraf',audit?compactExpenseMoney(audit.totalExpenseCents):'—',expensePeriodLabel()+' · '+(audit?audit.expenseCount+' gider':'kayıt açılamadı'),'expenses',null)+stat('Açık iş emri',String(openTickets.length),urgent.length+' acil kayıt','tickets',null)+'</div>';
  var ordered=outstanding.slice().sort(function(a,b){return (a.status==='Gecikti'?0:1)-(b.status==='Gecikti'?0:1);});
  var financial='<section class="work-panel work-collection"><div class="work-panel-head"><div><h2>Açık aidat kayıtları</h2><p>'+outstanding.length+' açık kayıt · '+currency(openBalance)+' toplam bakiye</p></div><button type="button" class="work-text-action" data-action="dashboardDues" data-id="all">Tüm kayıtlar '+icon('arrow',14)+'</button></div><div class="work-table-wrap" tabindex="0" role="region" aria-label="Açık aidat kayıtları"><table class="work-table"><caption class="sr-only">Kasım 2026 örnek açık aidat kayıtları</caption><thead><tr><th scope="col">Daire / sakin</th><th scope="col">Durum</th><th scope="col" class="amount">Tutar</th><th scope="col"><span class="sr-only">Kayıt işlemi</span></th></tr></thead><tbody>'+ordered.slice(0,6).map(function(unit){return '<tr><td><span class="work-person-cell"><span class="work-unit-mark" aria-hidden="true">'+esc(String(unit.unit).split('-')[0])+'</span><span><span class="work-unit">'+esc(unit.unit)+'</span><span class="work-person">'+esc(unit.name)+'</span></span></span></td><td>'+badge(unit.status)+'</td><td class="amount">'+currency(unit.amount)+'</td><td><button class="work-row-action" type="button" data-action="duesRow" data-id="'+unit.id+'" aria-label="'+esc(unit.unit)+' kaydını incele">'+icon('chevron',17)+'</button></td></tr>';}).join('')+'</tbody></table>'+(ordered.length?'':'<div class="work-empty">Açık aidat kaydı bulunmuyor.</div>')+'</div><div class="work-panel-foot"><button class="work-text-action" type="button" data-action="duesCSV">'+icon('download',14)+' Listeyi indir</button><button class="work-text-action" type="button" data-action="reminder">Hatırlatma taslağı '+icon('arrow',14)+'</button></div></section>';
  var attention='<section class="work-panel work-attention"><div class="work-panel-head"><div><span class="work-panel-kicker">ÖNCELİKLER</span><h2>İşlem bekleyenler</h2></div><span class="work-count">'+(overdue.length+urgent.length+unmatched.length)+'</span></div><div class="work-priorities">'+priority('Geciken aidatlar','Kasım 2026 · ödeme takibi',overdue.length,'dashboardDues','Gecikti','danger')+priority('Acil iş emirleri','Sorumlu ve ilerleme durumu',urgent.length,'tickets',null,'warning')+priority('Banka eşleştirmeleri','Örnek hareketleri inceleyin',unmatched.length,'bank')+'</div></section>';
  var pro=annualPlanPreview('admin');
  var work='<section class="work-panel work-open-orders"><div class="work-panel-head"><div><h2>Açık işler</h2><p>'+openTickets.length+' iş · '+urgent.length+' acil kayıt</p></div><button type="button" class="work-text-action" data-go="tickets">Tüm işler '+icon('arrow',14)+'</button></div><div class="work-orders">'+(openTickets.length?openTickets.slice().sort(function(a,b){return (a.priority==='Acil'?0:1)-(b.priority==='Acil'?0:1);}).slice(0,4).map(function(ticket){return '<button type="button" class="work-order" data-go="tickets"><span class="work-order-mark '+(ticket.priority==='Acil'?'urgent':'')+'">'+icon('tool',17)+'</span><span><strong>'+esc(ticket.title)+'</strong><small>'+esc(ticket.unit)+' · '+esc(ticket.owner)+'</small></span>'+badge(ticket.status)+icon('chevron',15)+'</button>';}).join(''):'<div class="work-empty">Açık iş bulunmuyor.</div>')+'</div></section>';
  var controls=expensePreview();
  return '<div class="work-dashboard work-signature">'+header+scope+YStudio.link()+metrics+'<div class="work-main-grid"><div>'+financial+work+'</div><aside>'+attention+pro+controls+'</aside></div></div>';
}
function residentUnitCode(){return DEMO_ACCOUNTS.resident.unit;}
function residentUnit(){
  return state.units.find(function(unit){return unit.unit===residentUnitCode();})||null;
}
function residentRecords(records){
  return records.filter(function(record){return record.unit===residentUnitCode();});
}
function canPreviewResidentPayment(unit){
  return unit&&Number(unit.amount)>0&&unit.status!=='Ödendi';
}
function residentPaymentPreview(){
  var unit=residentUnit();
  if(!canPreviewResidentPayment(unit))return '<div class="empty">Simülasyon için açık aidat kaydı bulunamadı.</div>';
  return '<div class="notice warning">'+icon('shield',17)+'<span>Bu işlem yalnızca bu tarayıcıda bir demo onayı oluşturur.</span></div>'+
    '<div class="row"><div><p class="eyebrow">KASIM 2026</p><div class="metric-val">'+currency(unit.amount)+'</div>'+
    '<p class="subtitle">'+esc(unit.unit)+' · '+esc(unit.name)+'</p></div>'+icon('credit',35)+'</div>'+
    '<div class="meter-stat"><span>Son ödeme tarihi</span><span>'+esc(unit.date||'—')+'</span></div>';
}
function simulateResidentPayment(){
  if(state.role!=='resident')return;
  var unit=residentUnit();
  if(!canPreviewResidentPayment(unit))return;
  save('resident-payment',{unit:unit.unit,amount:Number(unit.amount),date:todayISO()});
  go('dues');
  toast('Ödeme simülasyonu bu tarayıcıya kaydedildi.');
}
function residentDuesPage(){
  var unit=residentUnit();
  var head=title('DAİREM','Aidat ve Ödemeler',esc(residentUnitCode())+' · Kasım 2026');
  if(!unit)return head+'<div class="card empty">Daireniz için aidat kaydı bulunamadı.</div>';
  var simulation=storage('resident-payment',null);
  if(simulation?.unit!==unit.unit){
    simulation=unit.status==='İşlendi (demo)'?{amount:unit.amount,date:null}:null;
  }
  var history=simulation
    ?'<div class="activity"><span class="activity-icon">'+icon('check',14)+'</span><div class="activity-body"><strong>'+currency(simulation.amount)+'</strong>'+
      '<small>'+esc(simulation.date?dateTR(simulation.date):'Önceki demo kaydı')+'</small></div>'+badge('Demo onayı')+'</div>'
    :'<div class="empty">Henüz ödeme simülasyonu yapılmadı.</div>';
  return head+'<div class="split-alt"><section class="card card-pad"><div class="section-head"><h3>Dönem aidatı</h3>'+badge(unit.status)+'</div>'+
    '<div class="metric-val">'+currency(unit.amount)+'</div><div class="meter-stat"><span>Son ödeme tarihi</span><span>'+esc(unit.date||'—')+'</span></div>'+
    (canPreviewResidentPayment(unit)?'<div class="header-actions">'+button('Ödeme Simülasyonu','pay','primary','credit')+'</div>':'')+
    '</section><section class="card card-pad"><div class="section-head"><h3>Son ödeme simülasyonu</h3></div>'+history+
    '<p class="subtitle">Demo onayı yalnızca bu tarayıcıya kaydedilir. Aidat kaydı ayrı tutulur.</p></section></div>';
}
function duesPage(){
if(state.role==='resident')return residentDuesPage();
var head=title('FİNANS YÖNETİMİ','Aidat & Tahsilat','Çınar Park Sitesi · Kasım 2026 · örnek tahsilat verileri.',button('CSV İndir','duesCSV','','download')+button('Yeni Tahakkuk','newDues','primary','plus'));
var total=state.units.reduce(function(a,u){return a+u.amount;},0);var settled=state.units.filter(function(u){return /^Ödendi|^İşlendi/.test(u.status);});var stats='<div class="grid cols-4 mb16">'+metric('Örnek tahakkuk',currency(total),'12 kayıtla sınırlı','wallet')+metric('Ödenen kayıtlar',currency(settled.reduce(function(a,u){return a+u.amount;},0)),'örnek kayıtlar','chart')+metric('Geciken tutar',currency(state.units.filter(function(u){return u.status==='Gecikti';}).reduce(function(a,u){return a+u.amount;},0)),'örnek kayıtlar','alert')+metric('Örnek tahsilat',Math.round(settled.length/Math.max(state.units.length,1)*100)+'%','kayıt bazında','check')+'</div>';
var filtered=state.units.filter(function(u){var tab=state.tab;if(tab!=='all'&&tab!==u.status)return false;var q=state.query.toLocaleLowerCase('tr');return !q||[u.unit,u.name,u.block].join(' ').toLocaleLowerCase('tr').includes(q);});
var tabs='<div class="tabs"><button data-tab="all" class="'+(state.tab==='all'?'active':'')+'">Tümü</button><button data-tab="Ödendi" class="'+(state.tab==='Ödendi'?'active':'')+'">Ödenen</button><button data-tab="Bekliyor" class="'+(state.tab==='Bekliyor'?'active':'')+'">Bekleyen</button><button data-tab="Gecikti" class="'+(state.tab==='Gecikti'?'active':'')+'">Geciken</button></div>';
var toolbar='<div class="toolbar">'+tabs+'<div class="row"><input id="filter-search" class="filterbox" placeholder="Daire veya sakin ara" value="'+esc(state.query)+'" aria-label="Daire veya sakin ara"/><button class="btn small" data-action="reminder">'+icon('bell',12)+' Gecikme ve İhtar Hazırlığı</button></div></div>';
var table='<div class="card"><div class="table-wrap"><table class="data-table"><thead><tr><th>Daire</th><th>Sakin</th><th>Blok</th><th>Dönem</th><th>Tutar</th><th>Durum</th><th>İşlem</th></tr></thead><tbody>'+filtered.map(function(u){return '<tr><td class="td-bold">'+esc(u.unit)+'</td><td>'+esc(u.name)+'</td><td>'+esc(u.block)+'</td><td>Kasım 2026</td><td class="td-bold">'+currency(u.amount)+'</td><td>'+badge(u.status)+'</td><td><button class="btn small" data-action="duesRow" data-id="'+u.id+'">Detay</button>'+(!/^Ödendi|^İşlendi/.test(u.status)?'<button class="btn small" data-action="arrFromDues" data-id="'+u.id+'">Gecikme hesabı</button>':'')+'</td></tr>';}).join('')+'</tbody></table>'+(filtered.length?'':'<div class="empty">Bu filtreye uygun kayıt bulunamadı.</div>')+'</div><div class="table-foot"><span>'+filtered.length+' örnek kayıt gösteriliyor · 128 dairelik kurgusal site</span><span>Kasım 2026</span></div></div>';
return head+stats+'<div class="notice">'+icon('alert',16)+'<div><strong>Örnek muhasebe verileri.</strong> Gerçek banka hareketi, tahsilat ve otomatik tahakkuk sistemine bağlı değildir.</div></div>'+toolbar+table;}
function unitsPage(){var content=title('PORTFÖY YÖNETİMİ','Bağımsız Bölümler','Çınar Park Sitesi · 4 blok, toplam 128 daire',button('Listeyi İndir','unitsCSV','','download'));
content+='<div class="site-banner"><div class="photo"></div><div class="info"><span class="eyebrow">ÇINAR PARK SİTESİ</span><h3>Yapı ve yaşam envanteri</h3><p>Blok, daire ve sakin bilgileri tek bir görünümde. Kartlardaki bilgiler demo verisidir.</p><div class="site-facts"><span>4 BLOK</span><span>128 DAİRE</span><span>İSTANBUL · MALTEPE</span></div></div></div>';
content+='<div class="grid cols-4 mb16">'+['A','B','C','D'].map(function(b,i){return metric(b+' Blok','32','bağımsız bölüm','building');}).join('')+'</div>';
content+='<div class="toolbar"><h3 style="font-size:14px">Sakin ve Daire Rehberi</h3><input id="filter-search" class="filterbox" placeholder="İsim veya daire ara" value="'+esc(state.query)+'"></div>';
var filtered=state.units.filter(function(u){return !state.query||[u.name,u.unit,u.block].join(' ').toLocaleLowerCase('tr').includes(state.query.toLocaleLowerCase('tr'));});content+='<div class="card table-wrap"><table class="data-table"><thead><tr><th>Bağımsız Bölüm</th><th>İlgili Kişi</th><th>Blok</th><th>Güncel Aidat</th><th>Ödeme Durumu</th><th>İşlem</th></tr></thead><tbody>'+filtered.map(function(u){return '<tr><td class="td-bold">'+esc(u.unit)+'</td><td>'+esc(u.name)+'</td><td>'+esc(u.block)+'</td><td>'+currency(u.amount)+'</td><td>'+badge(u.status)+'</td><td><button class="btn small" data-action="unitDetails" data-id="'+u.id+'">Görüntüle</button></td></tr>';}).join('')+'</tbody></table></div>';return content;}
state.remoteMeters = {
  site: { loading: false, error: false, sample: null },
  resident: { loading: false, error: false, sample: null },
};

const meterReadingNumber = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 3 });
const meterReadingDate = new Intl.DateTimeFormat('tr-TR', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Istanbul',
});

function remoteMeterScope() {
  if (state.role === 'resident') return 'resident';
  if (state.role === 'admin' || state.role === 'field') return 'site';
  return null;
}

function meterReadingTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : meterReadingDate.format(date);
}

function meterReadingValue(value, unit) {
  if (!Number.isFinite(value)) return '—';
  const unitLabel = { m3: 'm³', kwh: 'kWh' }[unit] || unit || '';
  return [meterReadingNumber.format(value), unitLabel].filter(Boolean).join(' ');
}

function remoteMeterActionLabel(request) {
  if (request.loading) return 'Okumalar alınıyor…';
  return request.error ? 'Tekrar dene' : 'Örnek okumaları al';
}

function remoteMeterStatus(request) {
  if (request.loading) return 'Örnek sayaç okumaları alınıyor…';
  if (request.error) return 'Örnek okumalar alınamadı. Tekrar deneyin.';
  return request.sample ? 'Örnek sayaç paketi alındı.' : '';
}

function remoteMeterResult(sample) {
  if (!sample) return '';
  const gateway = [sample.gateway.name, sample.gateway.id].filter(Boolean).join(' · ');
  const kinds = { water: 'Su', electric: 'Elektrik', gas: 'Doğalgaz' };
  const source = '<div class="remote-meter-meta"><p><strong>'+esc(gateway)+'</strong><span class="td-small">Paket zamanı · '+
    esc(meterReadingTime(sample.collectedAt))+'</span></p><div class="remote-meter-counts">'+
    '<span class="pill ok">'+esc(sample.counts.accepted)+' kabul</span>'+
    '<span class="pill warn">'+esc(sample.counts.review)+' incelemede</span>'+
    '<span class="pill info">'+esc(sample.counts.duplicate)+' yinelenen</span></div></div>';
  if (!sample.readings.length) return source+'<p class="empty">Bu kapsam için örnek okuma bulunamadı.</p>';

  const rows = sample.readings.map((reading) => {
    const accepted = reading.status === 'accepted';
    return '<tr data-reading-status="'+esc(reading.status)+'" data-reading-unit="'+esc(reading.unit)+'">'+
      '<th scope="row">'+esc(reading.unit || 'Eşleşmemiş')+'<span class="td-small">'+esc(reading.serial || '—')+'</span></th>'+
      '<td>'+esc(kinds[reading.kind] || '—')+'</td>'+
      '<td>'+esc(meterReadingValue(reading.previousIndex, reading.unitOfMeasure))+'</td>'+
      '<td class="td-bold">'+esc(meterReadingValue(reading.index, reading.unitOfMeasure))+'</td>'+
      '<td>'+esc(meterReadingValue(reading.consumption, reading.unitOfMeasure))+'</td>'+
      '<td>'+esc(meterReadingTime(reading.readAt))+'</td>'+
      '<td><span class="pill '+(accepted?'ok':'warn')+'">'+(accepted?'Kabul edildi':'İncelemede')+'</span>'+
      (reading.reason?'<span class="td-small remote-meter-reason">'+esc(reading.reason)+'</span>':'')+'</td></tr>';
  }).join('');
  return source+'<div class="table-wrap remote-meter-table" role="region" aria-label="Örnek sayaç okuma geçmişi" tabindex="0">'+
    '<table class="data-table" id="remote-meter-readings"><thead><tr>'+
    ['Daire / Sayaç','Tür','Önceki endeks','Son endeks','Tüketim','Okuma zamanı','Durum'].map((label) => '<th scope="col">'+label+'</th>').join('')+
    '</tr></thead><tbody>'+rows+'</tbody></table></div>';
}

function remoteMeterSection() {
  const scope = remoteMeterScope();
  const request = state.remoteMeters[scope];
  const location = scope === 'resident' ? residentUnitCode() : 'Çınar Park Sitesi';
  return '<section id="remote-meter-sample" class="card card-pad mb16" data-scope="'+scope+'" aria-labelledby="remote-meter-title">'+
    '<div class="remote-meter-heading"><div><h3 id="remote-meter-title">Örnek uzaktan okuma</h3>'+
    '<p class="subtitle">'+esc(location)+' · Demo ağ geçidi</p></div>'+
    '<button type="button" class="btn primary" data-action="loadRemoteMeters" aria-disabled="'+request.loading+'">'+
    icon('activity',15)+'<span id="remote-meter-action-label">'+remoteMeterActionLabel(request)+'</span></button></div>'+
    '<p id="remote-meter-status" class="remote-meter-status'+(request.error?' is-error':'')+'" role="status">'+remoteMeterStatus(request)+'</p>'+
    '<div id="remote-meter-results" aria-busy="'+request.loading+'">'+remoteMeterResult(request.sample)+'</div></section>';
}

function refreshRemoteMeterSection(scope) {
  if (state.page !== 'meters' || remoteMeterScope() !== scope) return;
  const request = state.remoteMeters[scope];
  const panel = document.getElementById('remote-meter-sample');
  if (!panel) return;
  panel.querySelector('[data-action="loadRemoteMeters"]').setAttribute('aria-disabled', String(request.loading));
  panel.querySelector('#remote-meter-action-label').textContent = remoteMeterActionLabel(request);
  const status = panel.querySelector('#remote-meter-status');
  status.textContent = remoteMeterStatus(request);
  status.classList.toggle('is-error', request.error);
  const results = panel.querySelector('#remote-meter-results');
  results.setAttribute('aria-busy', String(request.loading));
  if (!request.loading && !request.error) results.innerHTML = remoteMeterResult(request.sample);
}

async function loadRemoteMeterReadings() {
  const scope = remoteMeterScope();
  if (state.page !== 'meters' || !scope) return;
  const request = state.remoteMeters[scope];
  if (request.loading) return;
  request.loading = true;
  request.error = false;
  refreshRemoteMeterSection(scope);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch('/api/meter-readings?scope='+scope, {
      headers: { Accept: 'application/json' }, cache: 'no-store', signal: controller.signal,
    });
    if (!response.ok) throw new Error('Sayaç okuma isteği başarısız.');
    const sample = await response.json();
    if (sample?.demo !== true || !sample.gateway || !sample.counts || !Array.isArray(sample.readings)) {
      throw new Error('Sayaç paketi okunamadı.');
    }
    if (scope === 'resident' && sample.readings.some((reading) => reading.unit !== residentUnitCode())) {
      throw new Error('Sayaç paketi daire kapsamıyla uyuşmuyor.');
    }
    request.sample = sample;
  } catch {
    request.error = true;
  } finally {
    clearTimeout(timeout);
    request.loading = false;
    refreshRemoteMeterSection(scope);
  }
}

function meterPage(){
var isResident=state.role==='resident',kind=state.meterKind;
var info={water:['Su Tüketimi','m³','droplet','1.842 m³'],electric:['Elektrik Tüketimi','kWh','activity','21.460 kWh'],gas:['Doğalgaz Tüketimi','m³','activity','5.106 m³']}[kind];
var head=title('AKILLI TÜKETİM & ÖLÇÜM',isResident?'Sayaçlarım':'Sayaç Okuma Merkezi',
  isResident?esc(residentUnitCode())+' · Son örnek sayaç okumaları':'Su, elektrik ve doğalgaz tüketim takibi · '+state.meters.length+' örnek sayaç kaydı',
  isResident?'':button('CSV Dışa Aktar','metersCSV','','download')+button('CSV İçe Aktar','csvImport','primary','plus'));
var selectors='<div class="meter-selectors mb16">'+[['water','Su','droplet'],['electric','Elektrik','activity'],['gas','Doğalgaz','activity']].map(function(a){return '<button type="button" class="'+(kind===a[0]?'active':'')+'" aria-pressed="'+(kind===a[0])+'" data-meter="'+a[0]+'">'+icon(a[2],15)+a[1]+'</button>';}).join('')+'</div>';
var notice='<div class="notice warning">'+icon('alert',17)+'<div><strong>Donanım bağlantısı henüz kurulmadı.</strong> Aşağıdaki değerler temsilî veya manuel CSV kayıtlarıdır; gerçek zamanlı/uzaktan okuma yapıldığı anlamına gelmez. Gateway/M-Bus entegrasyonu sonraki aşamadır.</div></div>';
var rows=isResident?residentRecords(state.meters):state.meters;
var table='<section class="card card-pad"><div class="section-head"><div><h3>'+(isResident?'Daire sayacım':'Sayaç kayıtları')+'</h3><p>Son kayıt zamanı ve veri kalitesi</p></div><span class="pill info">ÖRNEK VERİ</span></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Daire / Sayaç</th><th>Son Endeks</th><th>Kayıt Zamanı</th><th>Pil</th><th>Veri Durumu</th></tr></thead><tbody>'+rows.map(function(m){return '<tr><td class="td-bold">'+esc(m.unit)+'<span class="td-small">'+esc(m.id)+'</span></td><td class="td-bold">'+(m.status==='Bağlantı yok'?'—':(kind==='water'?m.water:kind==='electric'?m.electric:m.gas)+' '+info[1])+'</td><td>'+esc(m.date)+'<span class="td-small">Manuel / demo</span></td><td>'+esc(m.battery)+'%</td><td>'+badge(m.status)+'</td></tr>';}).join('')+'</tbody></table></div></section>';
if(isResident)return head+remoteMeterSection()+selectors+(rows.length?table:'<div class="card empty">Daireniz için sayaç kaydı bulunamadı.</div>');
var validRows=rows.filter(function(m){return m.status!=='Bağlantı yok';});var totalRead=validRows.reduce(function(sum,m){return sum+Number(m[kind]||0);},0);var stats='<div class="grid cols-4 mb16">'+metric(info[0],totalRead.toLocaleString('tr-TR',{maximumFractionDigits:1})+' '+info[1],'örnek kayıtların toplamı',info[2])+metric('Örnek sayaç adedi',String(rows.length),'bağımsız bölüm bazında','building')+metric('Kayıt bekleyen',String(rows.filter(function(m){return m.status==='Bağlantı yok';}).length),'manuel kontrol gereken','clock')+metric('Uyarı',String(rows.filter(function(m){return m.status==='Anomali';}).length),'inceleme gerektiren','alert')+'</div>';
var blocks=['A','B','C','D'].map(function(k){return [k+' Blok',rows.filter(function(m){return m.unit[0]===k&&m.status!=='Bağlantı yok';}).reduce(function(sum,m){return sum+Number(m[kind]||0);},0)];});var blockMax=Math.max.apply(null,blocks.map(function(x){return x[1];}).concat([1]));var insights='<section class="card card-pad"><div class="section-head"><div><h3>Bloklara Göre Tüketim</h3><p>Bu demo içindeki kayıtların dağılımı</p></div></div><div class="bars">'+blocks.map(function(x){return '<div><div class="bar-label"><span>'+x[0]+'</span><span>'+x[1].toLocaleString('tr-TR',{maximumFractionDigits:1})+' '+info[1]+'</span></div><div class="bar-track"><div style="width:'+Math.round(x[1]/blockMax*100)+'%"></div></div></div>';}).join('')+'</div></section>';
var area='<section class="card card-pad"><div class="section-head"><div><h3>Tüketim analizi</h3><p>Son altı aylık temsilî endeks karşılaştırması</p></div><span class="pill info">Örnek</span></div>'+chartSVG([46,53,59,68,61,72])+'</section>';
return head+remoteMeterSection()+notice+selectors+stats+'<div class="split mb16">'+area+insights+'</div>'+table+'<input type="file" id="meter-csv" accept=".csv,text/csv" style="display:none" aria-label="Sayaç CSV dosyası">';}
var TICKET_TEAMS = ['Teknik Ekip', 'Mehmet / Teknik', 'Elektrik Ekibi', 'Temizlik Ekibi'];
var TICKET_CATEGORIES = ['Teknik', 'Elektrik', 'Su', 'Temizlik', 'Otopark', 'Hizmet'];

function hasTicketOwner(ticket) {
  return Boolean(ticket.owner && ticket.owner !== 'Atanmadı');
}

function ticketStatus(ticket) {
  if (ticket.status === 'Tamamlandı') return ticket.status;
  if (hasTicketOwner(ticket) && ['Atandı', 'İşlemde'].includes(ticket.status)) return ticket.status;
  return 'Yeni';
}

function visibleTickets() {
  if (state.role === 'admin') return state.tickets;
  if (state.role === 'resident') return state.tickets.filter(function(ticket) { return ticket.unit === residentUnitCode(); });
  if (state.role === 'field') return state.tickets.filter(function(ticket) { return hasTicketOwner(ticket) && ticketStatus(ticket) !== 'Yeni'; });
  return [];
}

function ticketById(id) {
  return visibleTickets().find(function(ticket) { return String(ticket.id) === String(id); });
}

function canAssignTicket(ticket) {
  return state.role === 'admin' && ticket && ['Yeni', 'Atandı'].includes(ticketStatus(ticket));
}

function canCreateTicket() {
  return state.role === 'admin' || state.role === 'resident';
}

function ticketOptions(values, selected) {
  return values.map(function(value) {
    return '<option value="' + esc(value) + '"' + (value === selected ? ' selected' : '') + '>' + esc(value) + '</option>';
  }).join('');
}

function requestTicketForm(service) {
  var unit = state.role === 'resident'
    ? '<input value="' + esc(residentUnitCode()) + '" readonly>'
    : '<select name="unit" required><option value="">Daire seçin</option>' + ticketOptions(state.units.map(function(row) { return row.unit; })) + '</select>';
  return '<form id="form-ticket"><label class="field">Talep konusu<input name="title" maxlength="90" required placeholder="Örn. B Blok su kaçağı" value="' + esc(service || '') + '"></label>' +
    '<label class="field">Kategori<select name="category">' + ticketOptions(TICKET_CATEGORIES, service ? 'Hizmet' : 'Teknik') + '</select></label>' +
    '<label class="field">Daire' + unit + '</label><label class="field">Açıklama<textarea name="desc" maxlength="300" required placeholder="Sorunu açıklayın"></textarea></label>' +
    '<label class="field">Öncelik<select name="priority"><option>Normal</option><option>Acil</option></select></label></form>';
}

function ticketWorkflowForm(kind, ticket) {
  var hidden = '<input type="hidden" name="id" value="' + esc(ticket.id) + '">';
  var context = '<p class="subtitle mb16">' + esc(ticket.title) + ' · ' + esc(ticket.unit) + '</p>';
  if (kind === 'assignTicket') {
    return '<form id="form-ticket-assign">' + context + '<label class="field">Saha ekibi<select name="owner" required><option value="">Ekip seçin</option>' +
      ticketOptions(TICKET_TEAMS, ticket.owner) + '</select></label>' + hidden + '</form>';
  }
  return '<form id="form-ticket-complete">' + context + '<label class="field">Yapılan işlem<textarea name="note" required maxlength="300" placeholder="Örn. Arızalı parça değiştirildi ve kontrol edildi"></textarea></label>' + hidden + '</form>';
}

function updateTicket(ticket, status, message) {
  ticket.status = status;
  save('tickets',state.tickets);
  state.modal = null;
  render();
  toast(message);
}

function openTicketAction(action, id) {
  var ticket = ticketById(id);
  if (!ticket) return;
  if (action === 'assignTicket') {
    if (canAssignTicket(ticket)) openModal('assignTicket', {id: ticket.id});
    return;
  }
  if (state.role !== 'field') return;
  if (ticketStatus(ticket) === 'Atandı') updateTicket(ticket, 'İşlemde', 'İş emri başlatıldı.');
  else if (ticketStatus(ticket) === 'İşlemde') openModal('completeTicket', {id: ticket.id});
}

function submitTicketForm(formId, values) {
  if (formId === 'form-ticket') {
    if (!canCreateTicket()) return;
    var unit = state.role === 'resident' ? residentUnitCode() : values.unit;
    var title = String(values.title || '').trim();
    var description = String(values.desc || '').trim();
    if (!title || !description || !state.units.some(function(row) { return row.unit === unit; })) {
      toast('Talep konusu, açıklaması ve dairesi gerekli.');
      return;
    }
    if (!TICKET_CATEGORIES.includes(values.category) || !['Normal','Acil'].includes(values.priority)) return;
    var id = state.tickets.reduce(function(maximum, ticket) { return Math.max(maximum, Number(ticket.id) || 0); }, 2040) + 1;
    state.tickets.unshift({id: id, title: title, category: values.category, unit: unit, status: 'Yeni', priority: values.priority, owner: 'Atanmadı', desc: description});
    save('tickets',state.tickets);
    go('tickets');
    toast('Talep demo kayıtlarına eklendi.');
    return;
  }

  var ticket = ticketById(values.id);
  if (!ticket || !state.modal || String(state.modal.id) !== String(ticket.id)) return;
  if (formId === 'form-ticket-assign' && state.modal.type === 'assignTicket' && canAssignTicket(ticket)) {
    if (!TICKET_TEAMS.includes(values.owner)) return;
    ticket.owner = values.owner;
    updateTicket(ticket, 'Atandı', 'İş emri ekibe atandı.');
  }
  if (formId === 'form-ticket-complete' && state.modal.type === 'completeTicket' && state.role === 'field' && ticketStatus(ticket) === 'İşlemde') {
    var note = String(values.note || '').trim();
    if (!note) { toast('Yapılan işlemi kısaca açıklayın.'); return; }
    ticket.completionNote = note;
    updateTicket(ticket, 'Tamamlandı', 'İş emri tamamlandı.');
  }
}

function sortUrgentTickets(tickets) {
  return tickets.slice().sort(function(first, second) { return Number(second.priority === 'Acil') - Number(first.priority === 'Acil'); });
}

function fieldTicketAction(ticket) {
  var status = ticketStatus(ticket);
  var id = 'data-id="' + esc(ticket.id) + '"';
  if (status === 'Atandı') return button('İşe Başla', 'advanceTicket', 'small', 'arrow', id);
  if (status === 'İşlemde') return button('Tamamla', 'advanceTicket', 'small primary', 'check', id);
  return '';
}

function ticketCard(ticket, action) {
  return '<article class="kanban-card"><div class="meta"><span>#TK-' + esc(ticket.id) + ' · ' + esc(ticket.category) + '</span>' + badge(ticket.priority) + '</div>' +
    '<h4>' + esc(ticket.title) + '</h4><p>' + esc(ticket.desc) + '</p><div class="card-end" style="flex-wrap:wrap"><span style="color:var(--muted);font-size:10px">' +
    esc(ticket.unit) + ' · ' + esc(ticketStatus(ticket) === 'Yeni' ? 'Atama bekliyor' : ticket.owner || 'Ekip bilgisi yok') + '</span>' + action + '</div></article>';
}

function ticketColumn(status, tickets, action) {
  var rows = sortUrgentTickets(tickets.filter(function(ticket) { return ticketStatus(ticket) === status; }));
  return '<section class="kanban-col"><div class="kanban-head"><h3>' + status + '</h3>' + badge(String(rows.length)) + '</div>' +
    (rows.length ? rows.map(function(ticket) { return ticketCard(ticket, action(ticket)); }).join('') : '<div class="empty">Bu aşamada görev yok.</div>') + '</section>';
}

function completedTickets(tickets) {
  var rows = tickets.filter(function(ticket) { return ticketStatus(ticket) === 'Tamamlandı'; });
  return '<section class="card card-pad mt16"><div class="section-head"><h3>Tamamlanan işler</h3></div>' +
    (rows.length ? rows.map(function(ticket) {
      return '<div class="activity"><span class="activity-icon">' + icon('check',14) + '</span><div class="activity-body"><strong>' + esc(ticket.title) + '</strong><small>#TK-' +
        esc(ticket.id) + ' · ' + esc(ticket.unit) + ' · ' + esc(ticket.owner || 'Ekip bilgisi yok') + '</small>' +
        (ticket.completionNote ? '<small>' + esc(ticket.completionNote) + '</small>' : '') + '</div>' + badge('Tamamlandı') + '</div>';
    }).join('') : '<div class="empty">Tamamlanan iş yok.</div>') + '</section>';
}

function ticketPage() {
  var tickets = visibleTickets();
  if (state.role === 'resident') {
    var header = title('DAİRE PORTALIM', 'Taleplerim', residentUnitCode() + ' dairesinin arıza ve hizmet talepleri.', button('Yeni Talep', 'newTicket', 'primary', 'plus'));
    var cards = tickets.map(function(ticket) {
      return '<article class="card news-card"><span class="icon-bubble">' + icon('tool',18) + '</span><div style="flex:1"><strong>' + esc(ticket.title) + '</strong><p>' +
        esc(ticket.desc) + '</p><small>#TK-' + esc(ticket.id) + ' · ' + esc(ticket.category) + '</small>' +
        (ticket.completionNote ? '<p><b>Saha sonucu</b> ' + esc(ticket.completionNote) + '</p>' : '') + '</div>' + badge(ticketStatus(ticket)) + '</article>';
    }).join('');
    return header + (cards || '<section class="card empty">Daireniz için henüz bir talep kaydı yok.</section>');
  }

  if (state.role === 'field') {
    var fieldHeader = title('SAHA EKİBİ', 'Görevlerim', 'Sahaya atanan işleri başlatın ve tamamladığınızda sonucu kaydedin.', '');
    return fieldHeader + '<div class="split">' + ['Atandı', 'İşlemde'].map(function(status) {
      return ticketColumn(status, tickets, fieldTicketAction);
    }).join('') + '</div>' + completedTickets(tickets);
  }

  var adminHeader = title('GÜNLÜK YÖNETİM', 'Talepler ve İşler', 'Yeni talepleri ekiplere atayın ve saha ilerlemesini takip edin.', button('Yeni Talep', 'newTicket', 'primary', 'plus'));
  var metrics = '<div class="grid cols-4 mb16">' + [
    ['Yeni', 'Atama bekliyor', 'tool'], ['Atandı', 'Saha ekibini bekliyor', 'users'],
    ['İşlemde', 'Saha ekibi çalışıyor', 'clock'], ['Tamamlandı', 'Kapanan iş emirleri', 'check'],
  ].map(function(row) {
    return metric(row[0], String(tickets.filter(function(ticket) { return ticketStatus(ticket) === row[0]; }).length), row[1], row[2]);
  }).join('') + '</div>';
  return adminHeader + metrics + '<div class="kanban">' + ['Yeni', 'Atandı', 'İşlemde'].map(function(status) {
    return ticketColumn(status, tickets, function(ticket) {
      return canAssignTicket(ticket) ? button(status === 'Yeni' ? 'Ekibe Ata' : 'Atamayı Değiştir', 'assignTicket', 'small', 'users', 'data-id="' + esc(ticket.id) + '"') : '';
    });
  }).join('') + '</div>' + completedTickets(tickets);
}
function newsPage(){var header=title('İLETİŞİM MERKEZİ','Duyurular',state.role==='admin'?'Sakinlere yönelik site duyurularını yönetin.':'Sitenizle ilgili güncel bilgilendirmeleri takip edin.',state.role==='admin'?button('Yeni Duyuru','newNews','primary','plus'):'');return header+state.news.map(function(n){return '<section class="card news-card"><span class="icon-bubble">'+icon(n.kind==='Toplantı'?'calendar':'bell',19)+'</span><div style="flex:1"><div class="row" style="justify-content:flex-start;gap:10px;margin-bottom:4px">'+badge(n.kind)+'<small>'+esc(n.date)+'</small></div><strong>'+esc(n.title)+'</strong><p>'+esc(n.body)+'</p></div></section>';}).join('');}
function visitorHasCode(visitor){return /^\d{6}$/.test(visitor.code);}
function visitorInviteForm(){
  var isResident=state.role==='resident';
  var unit=isResident?residentUnitCode():'A-03';
  var today=todayISO();
  return '<form id="form-visitor"><label class="field">Ziyaretçi adı<input name="name" required maxlength="70" placeholder="Ad Soyad"></label>'+
    '<label class="field">Daire<input name="unit" maxlength="6" required '+(isResident?'readonly':'')+' value="'+esc(unit)+'"></label>'+
    '<label class="field">Ziyaret tarihi<input name="date" type="date" required min="'+today+'" value="'+today+'"></label>'+
    '<div class="notice">'+icon('shield',15)+' Davet kodu bu tarayıcıda örnek olarak oluşturulur.</div></form>';
}
function saveVisitorInvite(values){
  if(state.role!=='resident'&&state.role!=='admin')return;
  var name=String(values.name||'').trim();
  var unit=state.role==='resident'?residentUnitCode():String(values.unit||'').trim().toLocaleUpperCase('tr-TR');
  if(!name||!unit){toast('Ziyaretçi adı ve daire bilgisi gerekli.');return;}
  var date=values.date;
  if(!date||date<todayISO()){toast('Bugün veya ileri bir tarih seçin.');return;}
  var code=String(Math.floor(100000+Math.random()*900000));
  state.visitors.unshift({name:name,unit:unit,date:date,status:'Onaylı',code:code});
  save('visitors',state.visitors);
  go('visitors');
  toast('Örnek ziyaretçi daveti oluşturuldu.');
}
function copyVisitorCode(index){
  if(state.role!=='resident'&&state.role!=='admin')return;
  var visitor=state.visitors[Number(index)];
  if(!visitor||!visitorHasCode(visitor)||(state.role==='resident'&&visitor.unit!==residentUnitCode()))return;
  if(navigator.clipboard&&window.isSecureContext){
    navigator.clipboard.writeText(visitor.code).then(function(){toast('Örnek kod kopyalandı.');})
      .catch(function(){toast('Örnek davet kodu '+visitor.code);});
  }else toast('Örnek davet kodu '+visitor.code);
}
function visitorPage(){
  var isResident=state.role==='resident';
  var header=title('GİRİŞ VE GÜVENLİK',isResident?'Ziyaretçi Daveti':'Ziyaretçi Yönetimi',
    isResident?esc(residentUnitCode())+' · Ziyaretçi davetleriniz':'Dairelere ait örnek davet kayıtları',
    button('Yeni Davet','newVisitor','primary','plus'));
  var visible=isResident?residentRecords(state.visitors):state.visitors;
  var notice='<div class="notice">'+icon('shield',17)+' <span>Davetler ve kodlar bu tarayıcıda tutulan demo kayıtlarıdır.</span></div>';
  if(!visible.length)return header+notice+'<div class="card empty">Henüz ziyaretçi daveti yok.</div>';
  return header+notice+'<div class="card"><div class="table-wrap"><table class="data-table"><thead><tr><th>Ziyaretçi</th><th>Daire</th><th>Tarih</th><th>Demo kodu</th><th>Durum</th><th>İşlem</th></tr></thead><tbody>'+
    visible.map(function(visitor){
      var hasCode=visitorHasCode(visitor);
      return '<tr><td class="td-bold">'+esc(visitor.name)+'</td><td>'+esc(visitor.unit)+'</td><td>'+esc(dateTR(visitor.date))+'</td>'+
        '<td class="td-bold">'+(hasCode?esc(visitor.code):'—')+'</td><td>'+badge(visitor.status)+'</td><td>'+
        (hasCode?button('Kopyala','copyCode','small','copy','data-id="'+state.visitors.indexOf(visitor)+'"'):'—')+'</td></tr>';
    }).join('')+'</tbody></table></div></div>';
}
function servicesPage(){var header=title('YAŞAM SERVİSLERİ','Hizmet Pazarı','Sakinlere özel hizmet keşfi ve talep ön izlemesi.',button('Hizmet Talebi','serviceRequest','primary','plus'));var services=[['Temizlik & Bakım','Daire içi, ortak alan ve periyodik bakım hizmetleri.','leaf'],['Tesisat & Teknik','Su, elektrik ve küçük onarımlar için talep oluşturun.','tool'],['Taşınma & Nakliye','Güvenli taşınma planı ve taşıma ekibi talepleri.','building'],['Otopark & Yıkama','Otopark düzeni ve araç bakım talep yönetimi.','credit'],['Evcil Hayvan Hizmeti','Güvenilir bakım ve yürüyüş talepleri.','home'],['Kargo & Teslimat','Kargo bildirimlerini ve teslimat notlarını yönetin.','file']];return header+'<div class="site-banner"><div class="photo"></div><div class="info"><span class="eyebrow">YAŞAM KALİTESİ</span><h3>İyi bir site, iyi bir yaşam.</h3><p>Ortak alanlardan günlük ihtiyaçlara kadar bütün hizmetleri tek panelden keşfet.</p></div></div><div class="service-grid">'+services.map(function(s){return '<section class="service-card"><div class="ser-icon">'+icon(s[2],20)+'</div><h3>'+s[0]+'</h3><p>'+s[1]+'</p><button class="btn small" data-action="serviceRequest" data-service="'+s[0]+'">Talep Oluştur '+icon('arrow',12)+'</button></section>';}).join('')+'</div>';}
function compactExpenseMoney(cents){return '₺'+(cents/100).toLocaleString('tr-TR',{minimumFractionDigits:cents%100?2:0,maximumFractionDigits:2});}
function expensePeriodLabel(){
  return new Intl.DateTimeFormat('tr-TR',{month:'long',year:'numeric'}).format(new Date(state.governancePeriod+'-01T12:00:00'));
}
function expensePreview(){
  var rows=[];
  try{if(governanceStore&&!governanceStorageError)rows=governanceDomain.select(governanceStore,governanceContext()).expenses.slice().sort(function(a,b){return b.date.localeCompare(a.date);}).slice(0,3);}catch(ignore){}
  return '<section class="work-panel mvp-expenses"><div class="work-panel-head"><div><h2>Son masraflar</h2><p>'+esc(expensePeriodLabel())+' · kayıtlı giderler</p></div></div><div class="mvp-expense-list">'+(rows.length?rows.map(function(item){return '<button type="button" data-action="govDetail" data-id="'+esc(item.id)+'"><span class="mvp-expense-icon">'+icon('file',16)+'</span><span><strong>'+esc(item.title)+'</strong><small>'+esc(dateTR(item.date))+'</small></span><b>'+dailyFinanceUI.money(item.amountCents)+'</b></button>';}).join(''):'<p class="work-empty">'+(governanceStorageError?'Masraf kayıtları açılamadı.':'Bu dönemde masraf kaydı yok.')+'</p>')+'</div><div class="work-panel-foot"><button class="work-text-action" type="button" data-go="expenses">Masraf takibini aç '+icon('arrow',14)+'</button></div></section>';
}
function annualPlanPreview(mode){
  var rows=annualController.upcoming(3),summary=annualController.summary();
  var admin=mode==='admin';
  return '<section class="'+(admin?'work-assistant':'resident-panel')+' mvp-plan-card"><div class="'+(admin?'work-assistant-top':'resident-section-top')+'"><span>'+icon('calendar',18)+' Yıllık iş planı</span></div><h2>'+ (admin?'Sıradaki planlı işler':'Binamızda yapılacaklar')+'</h2><p>'+ (summary?summary.active+' açık iş · '+summary.completed+' tamamlandı':'Plan kayıtları kontrol edilmeli.')+'</p><div class="mvp-plan-list">'+(rows.length?rows.map(function(item){return '<button type="button" data-go="annual"><span class="mvp-plan-day"><b>'+esc(item.date.slice(8,10))+'</b><small>'+esc(new Intl.DateTimeFormat('tr-TR',{month:'short'}).format(new Date(item.date+'T12:00:00')))+'</small></span><span><strong>'+esc(item.title)+'</strong><small>'+esc(dateTR(item.date))+' · '+esc(item.status==='in_progress'?'Devam ediyor':'Planlandı')+'</small></span>'+icon('chevron',14)+'</button>';}).join(''):'<p class="mvp-plan-empty">'+(summary?'Seçili yılda sırada planlı iş yok.':'Yıllık planı açarak kayıtları kontrol edin.')+'</p>')+'</div><button type="button" class="'+(admin?'btn primary':'resident-link')+'" data-go="annual">Yıllık planı aç '+icon('arrow',15)+'</button></section>';
}
function financePage(){
  var settled=state.units.filter(function(unit){return /^Ödendi|^İşlendi/.test(unit.status);});
  var total=state.units.reduce(function(sum,unit){return sum+unit.amount;},0),income=settled.reduce(function(sum,unit){return sum+unit.amount;},0);
  var expenses=null;try{if(governanceStore&&!governanceStorageError)expenses=governanceDomain.summary(governanceStore,governanceContext());}catch(ignore){}
  return title('MALİ YÖNETİM','Finans özeti','Aidat ve masraf kayıtlarını kendi dönemleriyle takip edin.',button('Aidat CSV indir','duesCSV','','download'))+
    '<div class="mvp-finance-grid"><section class="work-panel"><div class="work-panel-head"><div><h2>Aidat takibi</h2><p>Kasım 2026 · '+state.units.length+' örnek daire kaydı</p></div>'+icon('wallet',20)+'</div><dl class="mvp-finance-facts"><div><dt>Tahakkuk</dt><dd>'+currency(total)+'</dd></div><div><dt>Tahsil edilen</dt><dd>'+currency(income)+'</dd></div><div><dt>Ödenmemiş toplam</dt><dd>'+currency(total-income)+'</dd></div></dl><div class="work-panel-foot"><button type="button" class="work-text-action" data-go="dues">Aidat kayıtları '+icon('arrow',14)+'</button><button type="button" class="work-text-action" data-go="bank">Banka eşleştirmeleri '+icon('arrow',14)+'</button></div></section><section class="work-panel"><div class="work-panel-head"><div><h2>Masraf takibi</h2><p>'+esc(expensePeriodLabel())+' · gider kayıtları</p></div>'+icon('file',20)+'</div><dl class="mvp-finance-facts"><div><dt>Kayıtlı masraf</dt><dd>'+(expenses?dailyFinanceUI.money(expenses.totalExpenseCents):'—')+'</dd></div><div><dt>Kayıt sayısı</dt><dd>'+(expenses?expenses.expenseCount:'—')+'</dd></div><div><dt>Belgesi eksik</dt><dd>'+(expenses?expenses.missingEvidence:'—')+'</dd></div></dl><div class="work-panel-foot"><button type="button" class="work-text-action" data-go="expenses">Masraf kayıtları '+icon('arrow',14)+'</button></div></section></div><p class="mvp-finance-note">Aidat ve masraf kayıtlarının dönemleri ayrıdır. Kayıtlı masraflar ödeme veya kasa hareketi anlamına gelmez.</p>';
}
function residentPage(){
  var unit=residentUnit();
  var name=unit?unit.name.split(' ')[0]:'';
  var head=title('SAKİN PORTALI',name?'Merhaba, '+esc(name)+'.':'Dairem','Çınar Park Sitesi · '+esc(residentUnitCode()),
    button('Talep aç','newTicket','primary','plus'));
  var activeTickets=residentRecords(state.tickets).filter(function(ticket){return ticket.status!=='Tamamlandı';});
  var latestNews=state.news[0];
  var shortcuts=[['tickets','tool','Taleplerim','Yönetimle iletişim'],['annual','calendar','İş planı','Planlanan çalışmalar'],['decisions','users','Oylamalarım','Katılın ve takip edin'],['owners','building','Yönetim rehberi','Kurallar ve belgeler']];
  var account='<section class="resident-account"><img class="resident-building-art" src="/assets/yonetir-residence.webp" width="1152" height="1366" alt="" aria-hidden="true" decoding="async">'+
    '<div class="resident-residence-tag"><span>'+icon('building',18)+' Çınar Park Sitesi</span><b>'+esc(residentUnitCode())+'</b></div>'+
    '<div class="resident-account-main"><span class="resident-account-caption">Kasım 2026 · Dönem aidatı</span><div class="resident-balance-line"><div class="resident-account-amount">'+(unit?currency(unit.amount):'—')+'</div>'+(unit?badge(unit.status):'')+'</div>'+
    '<div class="resident-account-meta"><span>Son ödeme <b>'+esc(unit?.date||'—')+'</b></span></div></div>'+
    '<div class="resident-account-foot"><button type="button" class="btn primary" data-go="dues">Aidat ve ödeme detayları '+icon('arrow',15)+'</button><small>Örnek dönem kaydı</small></div></section>';
  var announcement='<section class="resident-panel resident-announcement"><div class="resident-section-top"><span>'+icon('bell',17)+' Son duyuru</span><small>'+esc(latestNews?.date||'')+'</small></div>'+
    '<div class="resident-announcement-body"><h2>'+esc(latestNews?latestNews.title:'Henüz duyuru yok')+'</h2><p>'+esc(latestNews?latestNews.body:'Yönetimin paylaştığı duyuruları burada takip edebilirsiniz.')+'</p></div>'+
    '<button type="button" class="resident-link" data-go="news">Tüm duyurular '+icon('arrow',14)+'</button></section>';
  var daily='<section class="resident-daily"><div class="resident-heading"><h2>Günlük işlemler</h2><span>Daireniz için kısa yollar</span></div><div class="resident-shortcut-grid">'+shortcuts.map(function(item){return '<button type="button" data-go="'+item[0]+'"><span>'+icon(item[1],21)+'</span><strong>'+esc(item[2])+'</strong><small>'+esc(item[3])+'</small>'+icon('chevron',14)+'</button>';}).join('')+'</div></section>';
  var requests='<section class="resident-panel resident-requests"><div class="resident-heading"><h2>Taleplerim</h2><span class="resident-count">'+activeTickets.length+' açık talep</span></div>'+
    (activeTickets.length?activeTickets.slice(0,3).map(function(ticket){return '<button type="button" class="resident-request-row" data-go="tickets"><span class="resident-request-icon">'+icon('tool',18)+'</span><span><strong>'+esc(ticket.title)+'</strong><small>'+esc(ticket.owner==='Atanmadı'?'Sorumlu atanması bekleniyor':ticket.owner)+'</small></span>'+badge(ticketStatus(ticket))+'</button>';}).join(''):'<p class="resident-empty">Açık talebiniz bulunmuyor. Bir ihtiyaç olduğunda yeni talep oluşturabilirsiniz.</p>')+
    '<button type="button" class="resident-link" data-go="tickets">Tüm taleplerimi görüntüle '+icon('arrow',14)+'</button></section>';
  return '<div class="resident-workspace resident-first-release">'+head+'<div class="resident-home-top">'+account+daily+'</div>'+YStudio.link()+announcement+'<div class="resident-home-bottom">'+requests+'<div class="resident-records">'+annualPlanPreview('resident')+'</div></div></div>';
}
function fieldPage() {
  var tickets = visibleTickets();
  var active = sortUrgentTickets(tickets.filter(function(ticket) { return ticketStatus(ticket) !== 'Tamamlandı'; }));
  var plan=annualController.summary();
  var header = title('SAHA EKİBİ', 'Günlük görevlerim', 'Size atanan talepleri ve binanın planlanan işlerini takip edin.', '<button type="button" class="btn primary" data-go="tickets">' + icon('tool',14) + ' Görevleri aç</button>');
  var metrics = '<div class="grid cols-3 mb16">' + metric('Aktif görev', String(active.length), 'Atandı ve işlemde', 'tool') +
    metric('Tamamlanan', String(tickets.length - active.length), 'Kapanan iş emirleri', 'check') +
    metric('Planlı iş', plan?String(plan.active):'—', 'Paylaşılan açık işler', 'calendar') + '</div>';
  var work = '<section class="card card-pad"><div class="section-head"><h3>Aktif işler</h3></div>' + (active.length ? active.map(function(ticket) {
    return '<div class="activity"><span class="activity-icon">' + icon('tool',16) + '</span><div class="activity-body"><strong>' + esc(ticket.title) + '</strong><small>' +
      esc(ticketStatus(ticket)) + ' · ' + esc(ticket.unit) + ' · ' + esc(ticket.owner) + '</small></div>' + fieldTicketAction(ticket) + '</div>';
  }).join('') : '<div class="empty">Atanmış açık iş yok.</div>') + '</section>';
  return header + metrics + '<div class="split">' + work + annualPlanPreview('field') + '</div>';
}
/* V15 feature modules: all values are clearly illustrative and persist in this browser only. */
function sectionIntro(hint){return '<div class="context-ribbon">'+icon('shield',15)+' '+esc(hint||'Bu alanda gösterilen kayıtlar örnektir. İşlemler yalnızca bu tarayıcıda saklanır.')+'</div>';}
function detailEmpty(titleText,description,action){return '<div class="empty-state"><span class="empty-glyph">'+icon('file',24)+'</span><h3>'+esc(titleText)+'</h3><p>'+esc(description)+'</p>'+(action||'')+'</div>';}
function bookingsPage(){
 var resident=state.role==='resident',field=state.role==='field';
 var visible=state.bookings.filter(function(b){return !resident||b.unit==='B-08';}).sort(function(a,b){return b.date.localeCompare(a.date);});
 var resources=[['Sosyal Tesis Salonu','Toplantı, buluşma ve etkinlikler','building'],['Spor Salonu','Ortak kullanım alanı','activity'],['Toplantı Odası','Küçük toplantı ve görüşmeler','users'],['Misafir Otoparkı','Ziyaretçi park alanı','key']];
 var html=title('ORTAK YAŞAM',resident?'Rezervasyonlarım':'Ortak Alan Rezervasyonları',resident?'Dairenize ait ortak alan başvurularını izleyin.':'Alan talepleri, tarih ve onayları tek yerden yönetin.',field?'':button('Rezervasyon Oluştur','newBooking','primary','calendar'));
 html+=sectionIntro('Takvim bu demo için örnek talepler gösterir; gerçek tesis müsaitliğine bağlı değildir.');
 html+='<div class="grid cols-4 mb16">'+resources.map(function(r){var count=state.bookings.filter(function(b){return b.resource===r[0]&&b.status!=='İptal edildi'&&b.status!=='Reddedildi';}).length;return '<article class="resource-card"><span class="resource-icon">'+icon(r[2],21)+'</span><div><h3>'+r[0]+'</h3><p>'+r[1]+'</p></div><small>'+count+' örnek talep</small></article>';}).join('')+'</div>';
 html+='<section class="card card-pad"><div class="section-head"><div><h3>'+(resident?'Başvurularım':'Rezervasyon Talepleri')+'</h3><p>Başvuru tarihi, kullanım saati ve karar durumu</p></div>'+badge(visible.filter(function(x){return x.status==='Onay bekliyor';}).length+' onay bekliyor')+'</div>';
 html+=visible.length?'<div class="records-list">'+visible.map(function(b){var buttons='';if(b.status==='Onay bekliyor'&&state.role==='admin')buttons='<div class="record-actions">'+button('Onayla','approveBooking','primary','check','data-id="'+b.id+'"')+button('Reddet','rejectBooking','','close','data-id="'+b.id+'"')+'</div>';if(b.status==='Onay bekliyor'&&resident)buttons='<div class="record-actions">'+button('İptal Et','cancelBooking','','close','data-id="'+b.id+'"')+'</div>';return '<div class="record-row"><span class="record-icon">'+icon('calendar',19)+'</span><div class="record-main"><h4>'+esc(b.resource)+'</h4><p>'+dateTR(b.date)+' · '+esc(b.time)+' · '+esc(b.unit)+'</p>'+(b.note?'<small>'+esc(b.note)+'</small>':'')+'</div><div class="record-side">'+badge(b.status)+buttons+'</div></div>';}).join('')+'</div>':detailEmpty('Henüz rezervasyon yok','Ortak alan kullanım talepleri burada görünecek.',field?'':button('Rezervasyon Oluştur','newBooking','primary','plus'));
 return html+'</section>';
}
function documentsPage(){
 var admin=state.role==='admin';
 var html=title('KURUMSAL KAYITLAR','Belgeler ve Kararlar','Yönetim kararlarını, işletme projesini ve bilgilendirme metinlerini görüntüleyin.',admin?button('Belge Özeti Ekle','newDocument','primary','plus'):'');
 html+=sectionIntro('Burada belge metinlerinin örnek özetleri bulunur. İmzalı PDF, e-imza ve hukuki belge saklama servisi bağlı değildir.');
 html+='<div class="documents-layout"><section class="card card-pad"><div class="section-head"><div><h3>Belge Kütüphanesi</h3><p>Yayınlanmış örnek kayıtlar</p></div><span class="small-count">'+state.documents.length+' kayıt</span></div><div class="records-list">'+state.documents.map(function(d){return '<div class="record-row"><span class="record-icon">'+icon('file',20)+'</span><div class="record-main"><h4>'+esc(d.title)+'</h4><p>'+esc(d.category)+' · '+dateTR(d.date)+'</p></div><div class="record-side">'+button('İncele','openDocument','','arrow','data-id="'+d.id+'"')+'</div></div>';}).join('')+'</div></section><aside class="card card-pad"><h3>Belge merkezi</h3><div class="side-note">'+icon('shield',20)+'<p>Resmî belgeler için yetkilendirme, sürüm takibi ve değiştirilemez kayıt altyapısı gereklidir. Bu sürümde yalnızca metin özeti tutulur.</p></div><div class="record-ministat"><span>Karar özeti</span><strong>'+state.documents.filter(function(d){return d.category==='Karar özeti';}).length+'</strong></div><div class="record-ministat"><span>Diğer kayıtlar</span><strong>'+state.documents.filter(function(d){return d.category!=='Karar özeti';}).length+'</strong></div><div style="margin-top:16px">'+button('Duyurulara Git','goNews','','bell')+'</div></aside></div>';
 return html;
}
function bankPage(){
 if(state.role!=='admin')return title('YETKİ','Erişim Kısıtlı','Banka hareketleri yönetim rolü için hazırlanmıştır.');
 var unlinked=state.bank.filter(function(x){return x.status!=='Eşleştirildi';}), linked=state.bank.filter(function(x){return x.status==='Eşleştirildi';});
 var html=title('FİNANS OPERASYONU','Banka Hareketleri','Örnek hareketleri açık aidat kayıtlarıyla eşleştirin.',button('Aidatlara Git','goDues','','wallet'));
 html+=sectionIntro('Banka API bağlantısı yoktur. Aşağıdaki hareketler temsili örnektir; eşleştirme bu tarayıcıdaki kayıtları günceller.');
 html+='<div class="grid cols-3 mb16">'+metric('Örnek hareket',String(state.bank.length),'CSV senaryosu','credit')+metric('Eşleşmiş kayıt',String(linked.length),'örnek işlemler','check')+metric('İncelenecek',String(unlinked.length),'otomatik banka bağlantısı yok','clock')+'</div>';
 html+='<div class="card"><div class="section-head card-pad compact"><div><h3>Eşleştirme Kuyruğu</h3><p>Hareket açıklamasından önerilen daire, tutar eşleşmesiyle doğrulanır.</p></div><span class="pill info">BAĞLI BANKA YOK</span></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Tarih</th><th>İşlem Açıklaması</th><th>Tutar</th><th>Önerilen Daire</th><th>Durum</th><th>İşlem</th></tr></thead><tbody>'+state.bank.map(function(b){var can=!!state.units.find(function(u){return u.unit===b.unit&&Number(u.amount)===Number(b.amount)&&!/^Ödendi|^İşlendi/.test(u.status);});return '<tr><td>'+dateTR(b.date)+'</td><td class="td-bold">'+esc(b.note)+'</td><td class="td-bold">'+currency(b.amount)+'</td><td>'+esc(b.unit||'Belirlenmedi')+'</td><td>'+badge(b.status)+'</td><td>'+(b.status==='Eşleştirildi'?'<span class="muted">Tamamlandı</span>':can?button('Eşleştir','matchBank','primary','check','data-id="'+b.id+'"'):button('İncele','bankInfo','','search','data-id="'+b.id+'"'))+'</td></tr>';}).join('')+'</tbody></table></div></div>';
 return html;
}
function movesPage(){
 var isResident=state.role==='resident',visible=state.moves.filter(function(m){return !isResident||m.unit==='B-08';});
 var html=title('SAHA VE GÜVENLİK',isResident?'Taşınma Bildirimlerim':'Taşınma ve İzinler',isResident?'Taşınma takvimi için yönetim ekibine örnek bildirim oluşturun.':'Taşınma taleplerini, saat aralıklarını ve kararları takip edin.',state.role==='field'?'':button('Taşınma Bildirimi','newMove','primary','plus'));
 html+=sectionIntro('Gerçek asansör/otopark rezervasyonu veya güvenlik bildirimi yapılmaz. Talep ve onaylar yalnızca yerel örnek kayıtlardır.');
 html+='<div class="split-alt"><section class="card card-pad"><div class="section-head"><div><h3>'+(isResident?'Başvurularım':'Taşınma Takvimi')+'</h3><p>Daire, tarih, saat ve onay durumu</p></div></div>';
 html+=visible.length?'<div class="records-list">'+visible.map(function(m){return '<div class="record-row"><span class="record-icon">'+icon('key',19)+'</span><div class="record-main"><h4>'+esc(m.unit)+' · '+esc(m.kind)+'</h4><p>'+dateTR(m.date)+' · '+esc(m.time)+'</p><small>'+esc(m.note||'Not eklenmedi')+'</small></div><div class="record-side">'+badge(m.status)+(state.role==='admin'&&m.status==='Onay bekliyor'?'<div class="record-actions">'+button('Onayla','approveMove','primary','check','data-id="'+m.id+'"')+button('Reddet','rejectMove','','close','data-id="'+m.id+'"')+'</div>':'')+'</div></div>';}).join('')+'</div>':detailEmpty('Henüz bildirim yok','Taşınma başvurularınız bu alanda listelenir.',isResident?button('Bildirim Oluştur','newMove','primary','plus'):'');
 html+='</section><aside class="card card-pad"><div class="section-head"><h3>Taşınma Kuralları</h3></div><div class="rule-line">'+icon('clock',17)+' <span>Önerilen saat aralığı: 09.00–19.00</span></div><div class="rule-line">'+icon('shield',17)+' <span>Yönetim onayı olmadan rezervasyon kesinleşmez.</span></div><div class="rule-line">'+icon('key',17)+' <span>Güvenlik birimine bildirim, üretim entegrasyonu gerektirir.</span></div></aside></div>';
 return html;
}
function pollsPage(){
 var admin=state.role==='admin',resident=state.role==='resident';
 var html=title('TOPLULUK İLETİŞİMİ','Anket ve Oylamalar','Site sakinlerinin görüşlerini toplamak için örnek anket akışı.',admin?button('Anket Oluştur','newPoll','primary','plus'):'');
 html+=sectionIntro('Bu bölüm hukuken bağlayıcı kat malikleri kurulu oylaması değildir; seçilen görüşler yalnızca tarayıcıda saklanır.');
 html+='<div class="poll-grid">'+state.polls.map(function(p){var votes=Object.values(p.votes||{}),total=votes.length,voted=p.votes&&p.votes['B-08']!=null;return '<section class="card card-pad poll-card"><div class="section-head"><div><span class="eyebrow">'+(p.closed?'SONUÇLANDI':'GÖRÜŞ TOPLAMA')+'</span><h3>'+esc(p.title)+'</h3></div>'+badge(p.closed?'Kapalı':'Açık')+'</div><p class="subtitle">'+esc(p.description)+'</p><div class="poll-options">'+p.options.map(function(opt,i){var count=votes.filter(function(v){return Number(v)===i;}).length,pct=total?Math.round(count/total*100):0;return '<div class="poll-option"><div class="poll-option-meta"><span>'+esc(opt)+'</span><strong>'+pct+'%</strong></div><div class="poll-bar"><div style="width:'+pct+'%"></div></div>'+(resident&&!voted&&!p.closed?'<button class="vote-choice" type="button" data-vote="'+p.id+'" data-index="'+i+'">Bu Seçeneği İşaretle '+icon('arrow',12)+'</button>':'')+'</div>';}).join('')+'</div><div class="poll-bottom"><span>'+total+' örnek katılım · '+(p.closed?'Oylama kapandı':'Görüşler açık')+'</span>'+(resident&&voted?badge('Katıldınız'):admin&&!p.closed?button('Anketi Kapat','closePoll','','close','data-id="'+p.id+'"'):'')+'</div></section>';}).join('')+'</div>';
 return html;
}
function settingsPage(){
 var html=title('ÜRÜN BİLGİLERİ','Yardım ve Ayarlar','İşlevler, kullanım notları ve bağlantı durumları.');
 var capabilities=[['Aidat takibi','Daire bazında tutar ve durum / CSV','check'],['Masraf takibi','Dönem, tedarikçi, tutar ve belge özeti','check'],['Yıllık iş planı','Tarih, sorumlu, bütçe ve durum','check'],['Talepler ve işler','Sakin → yönetici → saha akışı','check'],['Duyurular ve belgeler','Ortak bilgilendirme kayıtları','check'],['Pro ve diğer modüller','Ayrı menüde örnek akışlar','check'],['Sayaç okuma','İlk sürüm kapsamı dışında','clock'],['Banka ve ödeme servisi','Bağlı değil','alert'],['SMS / e-posta / push','Bağlı değil','alert'],['Güvenli kullanıcı oturumu','Bağlı değil','alert']];
 html+='<div class="split-alt"><section class="card card-pad"><div class="section-head"><div><h3>Modül Durumları</h3><p>İşlem türünü açıkça belirtir</p></div><span class="pill info">ÖN İZLEME</span></div>'+capabilities.map(function(c){return '<div class="record-ministat"><span>'+icon(c[2],15)+' '+esc(c[0])+'</span><strong>'+esc(c[1])+'</strong></div>';}).join('')+'</section><section class="card card-pad"><div class="section-head"><h3>PIST Yönetir Hakkında</h3></div><div class="brand-showcase"><span class="brand-emblem">'+logoSVG()+'</span><div><strong>PIST Yönetir</strong><small>Site ve Apartman Yönetimi</small></div></div><p class="long-copy">Bu ön izlemede yönetici, danışman, avukat, denetçi, sakin ve saha rolleri arasında geçiş yapabilirsiniz. Yetkiler gösterim amaçlıdır; canlı sistemde kullanıcı bazında sunucu tarafında kontrol edilmelidir.</p><div class="help-actions">'+(['advisor','lawyer'].includes(state.role)?button('Danışmanlık Dosyaları','advisory','','file'):state.role==='auditor'?button('Denetim Merkezi','audit','','shield')+button('Gider Kayıtları','governance','','file'):button('Aidat İşlemleri','goDues','','wallet')+button('İş Emirleri','goTickets','','tool')+button('Belgeler','goDocuments','','file'))+'</div><div class="help-sub">Tasarım: onaylı lacivert · beyaz<br>Yerel veri: tarayıcı depolaması · Resmî üretim kaydı değildir.</div></section></div>';
 return html;
}
function logoSVG(){return '<img src="/logo.svg" width="52" height="52" alt="PIST Yönetir amblemi">';}
function globalResults(query){
 if(state.role==='advisor'||state.role==='lawyer')return advisoryController.search(query);
 if(state.role==='auditor')return governanceSearch(query);
 var q=String(query||'').trim().toLocaleLowerCase('tr');if(!q)return '<div class="empty">Aramak istediğiniz daire, talep veya duyuru başlığını yazın.</div>';
 var results=[];(state.role==='admin'?state.units:[]).filter(function(x){return (x.unit+' '+x.name+' '+x.block).toLocaleLowerCase('tr').includes(q);}).slice(0,7).forEach(function(x){results.push({title:x.unit+' · '+x.name,detail:x.block+' · Aidat kaydı',page:'units',ic:'building'});});
 visibleTickets().filter(function(x){return (x.title+' '+x.unit+' '+x.category).toLocaleLowerCase('tr').includes(q);}).slice(0,7).forEach(function(x){results.push({title:x.title,detail:'#TK-'+x.id+' · '+x.unit,page:'tickets',ic:'tool'});});
 state.news.filter(function(x){return (x.title+' '+x.body).toLocaleLowerCase('tr').includes(q);}).slice(0,7).forEach(function(x){results.push({title:x.title,detail:'Duyuru · '+x.date,page:'news',ic:'bell'});});
 return results.length?'<div class="records-list search-results">'+results.map(function(x){return '<button class="record-row result-row" type="button" data-go="'+x.page+'"><span class="record-icon">'+icon(x.ic,18)+'</span><span class="record-main"><strong>'+esc(x.title)+'</strong><small>'+esc(x.detail)+'</small></span>'+icon('arrow',15)+'</button>';}).join('')+'</div>':detailEmpty('Eşleşme bulunamadı','Farklı bir daire numarası veya anahtar sözcük deneyin.','');
}

function modalHTML(){if(!state.modal)return '';if(state.modal.type.startsWith('arr:'))return arrearsController.modal(state.modal.type.slice(4),state.modal.id);if(state.modal.type.startsWith('br:'))return buildingRulesController.modal(state.modal.type.slice(3),state.modal.id);if(state.modal.type.startsWith('setup:'))return buildingSetupController.modal(state.modal.type.slice(6),state.modal.id);if(state.modal.type.startsWith('annual:'))return annualController.modal(state.modal.type.slice(7),state.modal.id);if(state.modal.type.startsWith('svc:'))return advisoryController.modal(state.modal.type.slice(4),state.modal.id);if(state.modal.type.startsWith('gov:'))return governanceModal();var m=state.modal,kind=m.type,body='',heading='';
if(kind==='newTicket'||kind==='serviceRequest'){heading=kind==='newTicket'?'Yeni Talep':'Hizmet Talebi';body=canCreateTicket()?requestTicketForm(m.service):'';}
else if(kind==='assignTicket'||kind==='completeTicket'){var ticket=ticketById(m.id);if(!ticket)return '';heading=kind==='assignTicket'?'İş Emri Ataması':'İş Emrini Tamamla';body=ticketWorkflowForm(kind,ticket);}
else if(kind==='newNews'){heading='Yeni Duyuru';body='<form id="form-news"><label class="field">Başlık<input name="title" required maxlength="90" placeholder="Duyuru başlığı"></label><label class="field">Kategori<select name="kind"><option>Bilgilendirme</option><option>Toplantı</option><option>Bakım</option></select></label><label class="field">Duyuru metni<textarea name="body" required maxlength="400"></textarea></label><div class="notice">'+icon('bell',15)+' Duyuru yalnızca bu tarayıcının örnek verilerine eklenir.</div></form>';}
else if(kind==='newVisitor'){heading='Ziyaretçi Daveti';body=visitorInviteForm();}
else if(kind==='newDues'){heading='Yeni Tahakkuk · Demo';body='<form id="form-dues"><label class="field">Daire<select name="id">'+state.units.map(function(x){return '<option value="'+x.id+'">'+esc(x.unit)+' · '+esc(x.name)+'</option>';}).join('')+'</select></label><label class="field">Aidat tutarı (₺)<input type="number" name="amount" min="1" max="100000" value="4500" required></label><div class="notice">'+icon('wallet',15)+' Bu işlem örnek veriyi günceller, hukuki tahakkuk oluşturmaz.</div></form>';}
else if(kind==='pay'){heading='Aidat Ödeme Simülasyonu';body=residentPaymentPreview();}
else if(kind==='assistant'){heading='Operasyon Kontrol Listesi';body='<div class="notice">'+icon('shield',20)+' Bu kontrol maddeleri örnek kayıtların durumuna dayalıdır; otomatik karar veya gerçek bildirim üretilmez.</div>'+[['Tahsilat takibi','Geciken aidat kayıtlarını inceleyin; gönderim için gerçek iletişim altyapısı gerekir.'],['Sayaç veri kalitesi','Eksik veya olağan dışı veriler onaylanmadan faturalandırılmamalıdır.'],['Saha planlaması','Acil öncelikli bakım taleplerini iş emri kuyruğunda doğrulayın.']].map(function(a){return '<div class="activity"><span class="activity-icon">'+icon('check',16)+'</span><div class="activity-body"><strong>'+a[0]+'</strong><small>'+a[1]+'</small></div></div>';}).join('');}
else if(kind==='newBooking'){heading='Ortak Alan Rezervasyonu';body='<form id="form-booking"><label class="field">Alan Seçimi<select name="resource" required><option>Sosyal Tesis Salonu</option><option>Spor Salonu</option><option>Toplantı Odası</option><option>Misafir Otoparkı</option></select></label><div class="form-grid"><label class="field">Kullanım Tarihi<input type="date" name="date" required min="'+todayISO()+'" value="'+todayISO()+'"></label><label class="field">Başlangıç Saati<select name="time" required><option>09:00</option><option>12:00</option><option>15:00</option><option>18:00</option></select></label></div><label class="field">Daire<select name="unit" '+(state.role==='resident'?'disabled':'')+'>'+state.units.filter(function(u){return state.role!=='resident'||u.unit==='B-08';}).map(function(u){return '<option '+(u.unit==='B-08'?'selected':'')+'>'+esc(u.unit)+'</option>';}).join('')+'</select></label><label class="field">Açıklama (isteğe bağlı)<textarea name="note" maxlength="250" placeholder="Organizasyon notu"></textarea></label><div class="notice">'+icon('calendar',15)+' Bu bir talep kaydıdır. Yönetici onayından önce kesin rezervasyon sayılmaz.</div></form>';}
else if(kind==='newMove'){heading='Taşınma Bildirimi';body='<form id="form-move"><label class="field">Taşınma Türü<select name="kind"><option>Taşınma</option><option>Eşya Teslimatı</option><option>Büyük Eşya Girişi</option></select></label><label class="field">Daire<select name="unit" '+(state.role==='resident'?'disabled':'')+'>'+state.units.filter(function(u){return state.role!=='resident'||u.unit==='B-08';}).map(function(u){return '<option '+(u.unit==='B-08'?'selected':'')+'>'+esc(u.unit)+'</option>';}).join('')+'</select></label><div class="form-grid"><label class="field">Planlanan Tarih<input type="date" name="date" required min="'+todayISO()+'" value="'+todayISO()+'"></label><label class="field">Saat<select name="time"><option>09:00</option><option>10:00</option><option>12:00</option><option>14:00</option><option>16:00</option><option>18:00</option></select></label></div><label class="field">Not<textarea name="note" maxlength="250" placeholder="Eşya asansörü vb. talepler"></textarea></label><div class="notice">'+icon('shield',15)+' Yönetim ve güvenlik ekibine gerçek bildirim gönderilmez.</div></form>';}
else if(kind==='newDocument'){heading='Belge Özeti Ekle';body='<form id="form-document"><label class="field">Belge Başlığı<input name="title" maxlength="110" required placeholder="Örn. Kasım toplantısı karar özeti"></label><label class="field">Tür<select name="category"><option>Karar özeti</option><option>İşletme projesi</option><option>Bilgilendirme</option></select></label><label class="field">Özet Metni<textarea name="body" maxlength="1000" required placeholder="Belgede geçen karar veya bilgilendirme"></textarea></label><div class="notice">'+icon('file',15)+' Dosya yüklemesi ve resmî onay yoktur; metin yalnızca örnek kayda eklenir.</div></form>';}
else if(kind==='newPoll'){heading='Yeni Anket';body='<form id="form-poll"><label class="field">Anket Başlığı<input name="title" required maxlength="110" placeholder="Örn. Toplantı için uygun gün"></label><label class="field">Açıklama<textarea name="description" maxlength="400" required placeholder="Anketin amacı"></textarea></label><label class="field">Yanıt Seçenekleri (her satıra bir seçenek)<textarea name="options" maxlength="350" required placeholder="Hafta içi 19.00&#10;Cumartesi 14.00&#10;Pazar 12.00"></textarea></label><div class="notice">'+icon('message',15)+' En az 2, en çok 5 seçenek. Bu anket karar defteri veya resmî oylama yerine geçmez.</div></form>';}
else if(kind==='document'){var item=state.documents.find(function(d){return String(d.id)===String(m.id);});heading=item?item.title:'Belge';body=item?'<div class="document-sheet"><p class="eyebrow">'+esc(item.category)+' · '+dateTR(item.date)+'</p><p class="document-body">'+esc(item.body)+'</p><div class="notice">'+icon('shield',15)+' Bu metin özet kaydıdır; imzalı PDF veya resmî belge değildir.</div></div>':'Kayıt bulunamadı.';}
else if(kind==='quickActions'){heading='Yeni İşlem';body='<div class="quick-modal-grid">'+[['newDues','Aidat kaydı','wallet'],['govExpense','Masraf ekle','file'],['annualNew','Planlı iş ekle','calendar'],['newTicket','Talep oluştur','tool'],['newNews','Duyuru','bell']].filter(function(x){return x[0]!=='newTicket'||canCreateTicket();}).map(function(x){return '<button type="button" class="quick-modal-btn" data-action="'+x[0]+'">'+icon(x[2],19)+' <span>'+x[1]+'</span>'+icon('arrow',13)+'</button>';}).join('')+'</div>';}
else if(kind==='notifications'){heading='Bildirim Merkezi';var messages=['advisor','lawyer'].includes(state.role)?[['Danışmanlık ve süreç dosyaları','advisory','file']]:state.role==='auditor'?[['Dönemin inceleme bulguları','audit','shield'],['Gider ve belge kayıtları','governance','file']]:[['Aidat kayıtları','dues','wallet'],['Talepler ve işler','tickets','tool'],['Yıllık iş planı','annual','calendar'],['Bina duyuruları','news','bell']].filter(function(item){return navSet().some(function(route){return route[0]===item[1];});});body='<div class="records-list">'+messages.map(function(x){return '<button class="record-row result-row" data-go="'+x[1]+'"><span class="record-icon">'+icon(x[2],18)+'</span><span class="record-main"><strong>'+x[0]+'</strong><small>İlgili ekrana git</small></span>'+icon('arrow',15)+'</button>';}).join('')+'</div><div class="notice">'+icon('shield',14)+' Mobil bildirim ve SMS gönderimi bu sürümde etkin değildir.</div>';}
else if(kind==='search'){heading='Arama Sonuçları';body='<form id="form-search"><label class="field">Arama<input name="q" minlength="1" maxlength="90" required placeholder="Daire, talep veya duyuru ara" value="'+esc(m.query||'')+'"></label></form>'+globalResults(m.query);}
else if(kind==='info'){heading=m.title||'Detaylar';body='<div class="notice">'+icon('file',17)+' '+esc(m.body||'Bu ekran örnek verilerle çalışmaktadır.')+'</div>';}
var canSubmit=['newTicket','serviceRequest','assignTicket','completeTicket','newNews','newVisitor','newDues','newBooking','newMove','newDocument','newPoll','search'].includes(kind);return '<div class="modal-scrim" data-action="modalBackdrop"><section class="modal" role="dialog" aria-modal="true" aria-label="'+esc(heading)+'"><div class="modal-head"><h3>'+esc(heading)+'</h3><button class="close-icon" data-action="closeModal" aria-label="Kapat">'+icon('close',17)+'</button></div><div class="modal-body">'+body+'</div><div class="modal-actions">'+button('Vazgeç','closeModal','','close')+(canSubmit?'<button type="submit" form="'+(kind==='newNews'?'form-news':kind==='newVisitor'?'form-visitor':kind==='newDues'?'form-dues':kind==='newBooking'?'form-booking':kind==='newMove'?'form-move':kind==='newDocument'?'form-document':kind==='newPoll'?'form-poll':kind==='search'?'form-search':kind==='assignTicket'?'form-ticket-assign':kind==='completeTicket'?'form-ticket-complete':'form-ticket')+'" class="btn primary">'+esc(({newBooking:'Başvuruyu Kaydet',newMove:'Bildirim Oluştur',newDocument:'Özeti Kaydet',newPoll:'Anketi Kaydet',newNews:'Duyuruyu Kaydet',newDues:'Tahakkuku Kaydet',search:'Ara',newTicket:'Talebi Kaydet',serviceRequest:'Talebi Kaydet',assignTicket:'Atamayı Kaydet',completeTicket:'Tamamlandı Olarak Kaydet'})[kind]||'Kaydet')+' '+icon('arrow',13)+'</button>':kind==='pay'?button('Simülasyonu Onayla','simulatePay','primary','check'):'')+'</div></section></div>';}
function screen(){switch(state.page){case 'studio':return YStudio.page();case 'arrears':return arrearsController.page();case 'rules':return buildingRulesController.page();case 'decisions':return decisionVotingController.page();case 'owners':return ownersPage();case 'annual':return annualController.page();case 'expenses':return expensesPage();case 'paperwork':return documentController.page();case 'premium':return premiumController.page();case 'advisory':return advisoryController.page();case 'governance':case 'audit':return governancePage();case 'overview':return dashboard();case 'resident':return residentPage();case 'field':return fieldPage();case 'dues':return duesPage();case 'units':return unitsPage();case 'meters':return meterPage();case 'tickets':return ticketPage();case 'news':return newsPage();case 'visitors':return visitorPage();case 'services':return servicesPage();case 'finance':return financePage();case 'bookings':return bookingsPage();case 'documents':return documentsPage();case 'bank':return bankPage();case 'moves':return movesPage();case 'polls':return pollsPage();case 'settings':return settingsPage();default:return state.role==='resident'?residentPage():dashboard();}}
function render() {
  const app = document.getElementById('app');
  if (!state.role) {
    app.innerHTML = demoEntry();
    return;
  }
  if (!navSet().some((item) => item[0] === state.page)) state.page = navSet()[0][0];
  app.innerHTML = shell(screen());
}
function openModal(type,extra){state.modal=Object.assign({type:type},extra||{});render();var first=document.querySelector('.modal input:not([disabled]),.modal textarea:not([disabled]),.modal select:not([disabled]),.modal .close-icon');if(first)first.focus();}
function csvDownload(filename,cols,rows){var csv='\uFEFF'+[cols].concat(rows).map(function(row){return row.map(function(v){return '"'+String(v==null?'':v).replace(/"/g,'""')+'"';}).join(';');}).join('\r\n');var url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));var a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url);},1000);toast('CSV dosyası oluşturuldu.');}
function act(a,b){if(a==='dashboardDues'){if(state.role!=='admin')return;go('dues');state.tab=['all','Gecikti','Bekliyor','Ödendi'].includes(b)?b:'all';render();return;}if(/^arr[A-Z]/.test(a))return arrearsController.action(a,b);if(/^br[A-Z]/.test(a))return buildingRulesController.action(a,b);if(/^vote[A-Z]/.test(a))return decisionVotingAction(a,b);if(/^setup[A-Z]/.test(a))return buildingSetupController.action(a,b);if(/^owner[A-Z]/.test(a))return ownersAction(a);if(/^annual[A-Z]/.test(a))return annualController.action(a,b);if(/^doc[A-Z]/.test(a))return documentController.action(a,b);if(/^premium[A-Z]/.test(a))return premiumController.action(a,b);if(/^svc[A-Z]/.test(a))return advisoryController.action(a,b);if(/^gov[A-Z]/.test(a))return governanceAction(a,b);if(['auditor','advisor','lawyer'].includes(state.role)&&!['navToggle','navClose','closeModal','modalBackdrop','search','notifications','print'].includes(a)&&!navSet().some(function(item){return item[0]===a;}))return;if(navSet().some(function(item){return item[0]===a;})){go(a);return;}if(a==='goNews'){state.modal=null;go('news');return;}if(a==='goDues'){state.modal=null;go('dues');return;}if(a==='goTickets'){state.modal=null;go('tickets');return;}if(a==='goDocuments'){state.modal=null;go('documents');return;}if(a==='bankInfo'){openModal('info',{title:'Eşleştirme İncelemesi',body:'Bu örnek hareket için aynı tutarda açık bir borç ve güvenilir daire eşleşmesi bulunamadı. Manuel inceleme gerekir.'});return;}if(a==='units'){go('units');return;}if(['newBooking','newMove','newDocument','newPoll'].includes(a)){openModal(a);return;}if(a==='quickActions'){openModal('quickActions');return;}if(a==='search'){openModal('search',{query:state.query});return;}if(a==='openDocument'){var d=state.documents.find(function(x){return String(x.id)===String(b);});if(d)openModal('document',{id:d.id});return;}if(a==='approveBooking'||a==='rejectBooking'||a==='cancelBooking'){var booking=state.bookings.find(function(x){return String(x.id)===String(b);});if(!booking)return;if(a==='cancelBooking'&&state.role!=='admin'&&booking.unit!=='B-08')return;if(a!=='cancelBooking'&&state.role!=='admin')return;booking.status=a==='approveBooking'?'Onaylandı':a==='rejectBooking'?'Reddedildi':'İptal edildi';save('bookings',state.bookings);render();toast('Rezervasyonun örnek durumu güncellendi.');return;}if(a==='approveMove'||a==='rejectMove'){if(state.role!=='admin')return;var moving=state.moves.find(function(x){return String(x.id)===String(b);});if(!moving)return;moving.status=a==='approveMove'?'Onaylandı':'Reddedildi';save('moves',state.moves);render();toast('Taşınma bildiriminin örnek durumu güncellendi.');return;}if(a==='closePoll'){if(state.role!=='admin')return;var closing=state.polls.find(function(x){return String(x.id)===String(b);});if(closing){closing.closed=true;save('polls',state.polls);render();toast('Anket kapatıldı.');}return;}if(a==='castVote'){if(state.role!=='resident'){toast('Bu örnek oylamaya sadece sakin rolü katılabilir.');return;}var poll=state.polls.find(function(x){return String(x.id)===String(b);});if(!poll||poll.closed||poll.votes['B-08']!=null)return;openModal('vote',{id:poll.id});return;}if(a==='matchBank'){if(state.role!=='admin')return;var movement=state.bank.find(function(x){return String(x.id)===String(b);});if(!movement||movement.status==='Eşleştirildi')return;var unit=state.units.find(function(u){return u.unit===movement.unit&&Number(u.amount)===Number(movement.amount)&&!/^Ödendi|^İşlendi/.test(u.status);});if(!unit){toast('Eşleşen açık borç bulunamadı; kayıt incelemeye bırakıldı.');return;}movement.status='Eşleştirildi';unit.status='Ödendi';save('bank',state.bank);save('units',state.units);render();toast('Örnek banka hareketi ve daire borcu eşleştirildi.');return;}if(a==='export'){act('duesCSV');return;}if(a==='navToggle'){state.nav=!state.nav;render();return;}if(a==='navClose'){state.nav=false;render();return;}if(a==='closeModal'||a==='modalBackdrop'){state.modal=null;if(governanceStale)governanceStore=readGovernanceStore();advisoryController.refreshIfStale();annualController.refreshIfStale();buildingSetupController.refreshIfStale();decisionVotingController.refreshIfStale();arrearsController.refreshIfStale();buildingRulesController.refreshIfStale();render();focusMain();return;}if(a==='newTicket'||a==='serviceRequest'){if(canCreateTicket())openModal(a,b?{service:b}:{});return;}if(a==='newVisitor'){if(state.role==='resident'||state.role==='admin')openModal(a);return;}if(a==='pay'){if(state.role==='resident'&&canPreviewResidentPayment(residentUnit()))openModal(a);return;}if(a==='newNews'||a==='newDues'||a==='assistant'){openModal(a,b?{service:b}:{});return;}if(a==='notifications'){openModal('notifications');return;}if(a==='newOperation'){openModal('quickActions');return;}if(a==='reminder'){if(state.role==='admin')go('arrears');return;}if(a==='range6'){state.range='6';render();return;}if(a==='range12'){state.range='12';render();return;}if(a==='duesCSV'||a==='unitsCSV'){csvDownload(a==='duesCSV'?'yonetai-aidat-demo.csv':'yonetai-daireler-demo.csv',['Daire','Sakin','Blok','Tutar','Durum','Dönem'],state.units.map(function(x){return[x.unit,x.name,x.block,x.amount,x.status,'Kasım 2026'];}));return;}if(a==='metersCSV'){csvDownload('yonetai-sayac-demo.csv',['Daire','SayacID','Su_m3','Elektrik_kWh','Gaz_m3','Pil','Durum','Tarih'],state.meters.map(function(x){return[x.unit,x.id,x.water,x.electric,x.gas,x.battery,x.status,x.date];}));return;}if(a==='csvImport'){document.getElementById('meter-csv')?.click();return;}if(a==='print'){window.print();return;}if(a==='simulatePay'){if(state.modal?.type==='pay')simulateResidentPayment();return;}if(a==='advanceTicket'||a==='assignTicket'){openTicketAction(a,b);return;}if(a==='duesRow'||a==='unitDetails'){var u=state.units.find(function(x){return String(x.id)===String(b);});if(u)openModal('info',{title:u.unit+' · '+u.name,body:'Blok: '+u.block+' · Dönem: Kasım 2026 · Tutar: '+currency(u.amount)+' · Durum: '+u.status+'. Bu kayıt demo amaçlıdır.'});return;}if(a==='copyCode'){copyVisitorCode(b);return;} }
document.addEventListener('click', (event) => {
  const target = event.target;
  if (!state.role) {
    const group = target.closest('[data-entry-role]');
    const account = target.closest('[data-demo-role]');
    if (group) {
      entryRole = group.dataset.entryRole;
      render();
      document.querySelector('[data-entry-role][aria-pressed="true"]')?.focus();
    } else if (account) startDemoSession(account.dataset.demoRole);
    return;
  }

  if (!target.closest('.account-menu')) document.querySelector('.account-menu[open]')?.removeAttribute('open');
  const vote = target.closest('[data-vote]');
  if (vote) {
    if (state.role !== 'resident') return;
    const poll = state.polls.find((item) => String(item.id) === vote.dataset.vote);
    const choice = Number(vote.dataset.index);
    const unit = DEMO_ACCOUNTS.resident.unit;
    if (!poll || poll.closed || poll.votes[unit] != null || !Number.isInteger(choice) || choice < 0 || choice >= poll.options.length) return;
    poll.votes[unit] = choice;
    save('polls', state.polls);
    render();
    toast('Örnek oyunuz kaydedildi.');
    return;
  }

  const destination = target.closest('[data-go]');
  if (destination) return go(destination.dataset.go);
  const filter = target.closest('[data-tab], [data-meter]');
  if (filter) {
    if (filter.dataset.tab) state.tab = filter.dataset.tab;
    else state.meterKind = filter.dataset.meter;
    render();
    return;
  }

  const control = target.closest('[data-action]');
  if (!control) return;
  const { action, id, service } = control.dataset;
  if (action === 'changeSession' || action === 'logout') return endDemoSession();
  if (action === 'loadRemoteMeters') return loadRemoteMeterReadings();
  if (action === 'modalBackdrop' && target !== control) return;
  act(action, id || service);
});
document.addEventListener('input',function(e){var arrForm=e.target.closest('form[id^="form-arr-"]');if(arrForm)arrearsController.capture(arrForm.id,Object.fromEntries(new FormData(arrForm)));var brForm=e.target.closest('form[id^="form-br-"]');if(brForm)buildingRulesController.capture(brForm.id,Object.fromEntries(new FormData(brForm)));var votingForm=e.target.closest('form[id^="form-voting-"]');if(votingForm)decisionVotingController.capture(votingForm);var form=e.target.closest('form[id^="form-premium-"]');if(form)premiumController.capture(form);var docForm=e.target.closest('form[id^="form-doc-"]');if(docForm)documentController.capture(docForm);});
document.addEventListener('change',function(e){var arrForm=e.target.closest('form[id^="form-arr-"]');if(arrForm){arrearsController.capture(arrForm.id,Object.fromEntries(new FormData(arrForm)));return;}var brForm=e.target.closest('form[id^="form-br-"]');if(brForm){buildingRulesController.capture(brForm.id,Object.fromEntries(new FormData(brForm)));return;}var votingForm=e.target.closest('form[id^="form-voting-"]');if(votingForm){decisionVotingController.capture(votingForm);return;}if(e.target.id==='annual-year'){annualController.changeYear(e.target.value);return;}var docForm=e.target.closest('form[id^="form-doc-"]');if(docForm){documentController.capture(docForm);return;}if(e.target.name==='docSection'){documentController.change(e.target.name,e.target.value);return;}var form=e.target.closest('form[id^="form-premium-"]');if(form){premiumController.capture(form);return;}if(e.target.id==='premium-plan'){premiumController.changePlan(e.target.value);return;}if(e.target.id==='advisory-case'){advisoryController.action('svcSelect',e.target.value);return;}if(e.target.id==='governance-period'){changeGovernancePeriod(e.target.value);return;}if(e.target.id==='governance-expense-filter'){state.governanceFilter=e.target.value;render();return;}if(e.target.id==='meter-csv'){
 var file=e.target.files&&e.target.files[0];if(!file)return;
 if(file.size>1024*1024){toast('CSV dosyası 1 MB sınırını aşıyor.');e.target.value='';return;}
 var reader=new FileReader();reader.onload=function(){
  try{
   var lines=String(reader.result).replace(/^\uFEFF/,'').split(/\r?\n/).filter(function(l){return l.trim();});
   if(lines.length<2)throw Error('Boş CSV');
   var separator=lines[0].includes(';')?';':',';
   function fields(line){var result=[],part='',quoted=false;
    for(var i=0;i<line.length;i++){var ch=line[i];if(ch==='"'){
     if(quoted&&line[i+1]==='"'){part+='"';i++;}else quoted=!quoted;
    }else if(ch===separator&&!quoted){result.push(part.trim());part='';}else part+=ch;}
    if(quoted)throw Error('Kapanmamış CSV alanı');result.push(part.trim());return result;
   }
   var header=fields(lines[0]).map(function(v){return v.toLocaleLowerCase('tr').replace(/[\s-]+/g,'_');});
   var ixUnit=header.indexOf('daire');if(ixUnit<0)ixUnit=header.indexOf('unit');if(ixUnit<0)ixUnit=0;
   var ixWater=header.findIndex(function(h){return h==='su_m3'||h==='su'||h==='su_tuketimi';});if(ixWater<0)ixWater=2;
   var changed=0;lines.slice(1,501).forEach(function(line){
    var row=fields(line),unit=(row[ixUnit]||'').trim(),meter=state.meters.find(function(m){return m.unit===unit;});if(!meter)return;
    var raw=(row[ixWater]||'').replace(/\s/g,'');if(!raw)return;
    var numeric=Number(raw.includes(',')?raw.replace(/\./g,'').replace(',','.'):raw);
    if(!Number.isFinite(numeric)||numeric<0||numeric>1000000)return;
    meter.water=numeric;meter.date=new Date().toLocaleDateString('tr-TR',{day:'numeric',month:'short',year:'numeric'});meter.status='İçe aktarıldı';changed++;
   });
   if(!changed){toast('Eşleşen daire ve geçerli su endeksi bulunamadı.');return;}
   save('meters',state.meters);render();toast(changed+' örnek sayaç endeksi içe aktarıldı.');
  }catch(ex){toast('CSV okunamadı. Daire ve Su_m3 başlıklarını kontrol edin.');}finally{e.target.value='';}
 };reader.readAsText(file,'UTF-8');return;
 }});
document.addEventListener('input',function(e){if(e.target.id==='filter-search'){var pos=e.target.selectionStart;state.query=e.target.value;var root=e.target.closest('.page');if(!root)return;var page=state.page;render();var x=document.getElementById('filter-search');if(x){x.focus();try{x.setSelectionRange(pos,pos);}catch(ignore){}}return;}});
document.addEventListener('keydown', (event) => {
  if (!state.role) return;
  const activeModal = document.querySelector('.modal');
  if (activeModal && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    return;
  }
  if (activeModal && event.key === 'Tab') {
    const focusable = Array.from(activeModal.querySelectorAll('button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex="0"]')).filter(element => element.offsetParent !== null);
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (!first) {event.preventDefault();return;}
    if (!activeModal.contains(document.activeElement) || (event.shiftKey && document.activeElement === first)) {event.preventDefault();(event.shiftKey ? last : first).focus();}
    else if (!event.shiftKey && document.activeElement === last) {event.preventDefault();first.focus();}
  }
  if (event.key === 'Escape') {
    const account = document.querySelector('.account-menu[open]');
    if (account) {
      account.open = false;
      account.querySelector('summary').focus();
      return;
    }
    if (state.modal) {
      state.modal = null;
      if (governanceStale) governanceStore = readGovernanceStore();
      advisoryController.refreshIfStale();
      arrearsController.refreshIfStale();
      buildingRulesController.refreshIfStale();
      render();
      focusMain();
    }
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    const search = document.getElementById('global-search');
    if (search?.offsetWidth) {
      event.preventDefault();
      search.focus();
    }
  }
  if (event.key === 'Enter' && event.target.id === 'global-search') {
    event.preventDefault();
    openModal('search', { query: event.target.value.trim() });
  }
});
document.addEventListener('submit',function(e){var form=e.target;var formId=form.getAttribute('id');if(!formId?.startsWith('form-'))return;e.preventDefault();var v=Object.fromEntries(new FormData(form));if(formId.startsWith('form-arr-')){arrearsController.submit(formId,v);return;}if(formId.startsWith('form-br-')){buildingRulesController.submit(formId,v);return;}if(formId.startsWith('form-voting-')){decisionVotingController.submit(formId,v);return;}if(formId==='form-building-setup'){buildingSetupController.submit(formId,v);return;}if(formId.startsWith('form-annual-')){annualController.submit(formId,v);return;}if(formId.startsWith('form-doc-')){documentController.submit(formId,v);return;}if(formId.startsWith('form-premium-')){premiumController.submit(formId,v);return;}if(formId.startsWith('form-svc-')){advisoryController.submit(formId,v);return;}if(formId.startsWith('form-gov-')){submitGovernanceForm(formId,v);return;}if(['auditor','advisor','lawyer'].includes(state.role)&&formId!=='form-search')return;if(['form-news','form-dues'].includes(formId)&&state.role!=='admin')return;if(['form-ticket','form-ticket-assign','form-ticket-complete'].includes(formId)){submitTicketForm(formId,v);}else if(formId==='form-news'){state.news.unshift({id:Date.now(),title:v.title,body:v.body,kind:v.kind,date:'25 Kas 2026'});save('news',state.news);state.modal=null;go('news');toast('Duyuru bu tarayıcıya kaydedildi.');}else if(formId==='form-visitor'){saveVisitorInvite(v);}else if(formId==='form-dues'){var u=state.units.find(function(x){return String(x.id)===String(v.id);});if(u){u.amount=Number(v.amount);u.status='Bekliyor';save('units',state.units);}state.modal=null;go('dues');toast('Örnek tahakkuk kaydı güncellendi.');}else if(formId==='form-booking'){var bookingUnit=state.role==='resident'?'B-08':v.unit;if(!bookingUnit||!v.date||!v.time||!v.resource)return;if(v.date<todayISO()){toast('Geçmiş tarihe rezervasyon oluşturulamaz.');return;}var collides=state.bookings.some(function(b){return b.resource===v.resource&&b.date===v.date&&b.time===v.time&&b.status!=='Reddedildi'&&b.status!=='İptal edildi';});if(collides){toast('Bu zaman diliminde örnek bir talep zaten var. Başka saat seçin.');return;}state.bookings.unshift({id:Date.now(),resource:v.resource,date:v.date,time:v.time,unit:bookingUnit,note:v.note||'',status:'Onay bekliyor'});save('bookings',state.bookings);state.modal=null;go('bookings');toast('Rezervasyon talebiniz örnek kayıtlara eklendi.');}
else if(formId==='form-move'){var moveUnit=state.role==='resident'?'B-08':v.unit;if(!moveUnit||!v.date||!v.time)return;if(v.date<todayISO()){toast('Geçmiş tarihli bildirim oluşturulamaz.');return;}state.moves.unshift({id:Date.now(),unit:moveUnit,kind:v.kind||'Taşınma',date:v.date,time:v.time,note:v.note||'',status:'Onay bekliyor'});save('moves',state.moves);state.modal=null;go('moves');toast('Taşınma bildirimi yerel kayıtlarınıza eklendi.');}
else if(formId==='form-document'){if(state.role!=='admin')return;state.documents.unshift({id:Date.now(),title:v.title.trim(),category:v.category,body:v.body.trim(),date:todayISO()});save('documents',state.documents);state.modal=null;go('documents');toast('Belge özeti örnek kayıtlara eklendi.');}
else if(formId==='form-search'){openModal('search',{query:(v.q||'').trim()});}
else if(formId==='form-poll'){if(state.role!=='admin')return;var options=(v.options||'').split(/\r?\n/).map(function(x){return x.trim();}).filter(Boolean);if(options.length<2||options.length>5||new Set(options.map(function(x){return x.toLocaleLowerCase('tr');})).size!==options.length){toast('2–5 farklı seçenek girin.');return;}state.polls.unshift({id:Date.now(),title:v.title.trim(),description:v.description.trim(),options:options,votes:{},closed:false,date:todayISO()});save('polls',state.polls);state.modal=null;go('polls');toast('Anket örnek olarak kaydedildi.');}});
render();
})();
