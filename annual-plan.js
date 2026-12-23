/* Annual work planning for the local demo. Budgets do not create expenses or dues. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory(typeof globalThis.crypto === 'object' ? globalThis.crypto : require('node:crypto'));
  else root.YonetirAnnualPlan = factory(root.crypto);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (cryptoApi) {
  'use strict';
  var VERSION = 1;
  var KEY = 'yonetir-annual-plan-v1';
  var CATEGORIES = {maintenance:'Bakım',cleaning:'Temizlik',safety:'Güvenlik',common:'Ortak alan',other:'Diğer'};
  var STATUSES = {planned:'Planlandı',in_progress:'Devam ediyor',completed:'Tamamlandı',cancelled:'İptal'};
  function fail(message) {throw new Error(message);}
  function object(value) {return value !== null && typeof value === 'object' && !Array.isArray(value);}
  function clone(value) {return JSON.parse(JSON.stringify(value));}
  function text(value,label,max,optional) {
    if (optional && (value === '' || value === undefined || value === null)) return '';
    if (typeof value !== 'string' || !value.trim()) fail(label + ' gerekli.');
    var clean = value.trim();
    if (clean.length > max || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(clean)) fail(label + ' geçersiz veya fazla uzun.');
    return clean;
  }
  function year(value) {
    var n = typeof value === 'string' && /^\d{4}$/.test(value) ? Number(value) : value;
    if (!Number.isInteger(n) || n < 2000 || n > 2100) fail('Yıl 2000–2100 arasında olmalı.');
    return n;
  }
  function date(value) {
    if (typeof value !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value)) fail('Geçerli bir plan tarihi seçin.');
    year(value.slice(0,4));
    var parsed = new Date(value + 'T12:00:00.000Z');
    if (!Number.isFinite(parsed.valueOf()) || parsed.toISOString().slice(0,10) !== value) fail('Geçerli bir plan tarihi seçin.');
    return value;
  }
  function timestamp(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value) fail('Kayıt zamanı geçersiz.');
    return value;
  }
  function cents(value) {
    if (value !== null && (!Number.isSafeInteger(value) || value < 0)) fail('Tahmini bütçe geçersiz.');
    return value;
  }
  function add(a,b) {var n=a+b;if(!Number.isSafeInteger(n))fail('Toplam bütçe hesap sınırını aşıyor.');return n;}
  function parseMoney(value) {
    if (typeof value !== 'string') fail('Bütçeyi TL olarak yazın.');
    var raw=value.trim();
    if (!raw) return null;
    if (/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(raw)) raw=raw.replace(/\./g,'').replace(',','.');
    else if (/^\d+(?:[.,]\d{1,2})?$/.test(raw)) raw=raw.replace(',','.');
    else fail('Bütçeyi 1.250,00 veya 1250.00 biçiminde yazın.');
    var parts=raw.split('.'), whole=Number(parts[0]), fraction=Number((parts[1]||'').padEnd(2,'0'));
    return cents(whole*100+fraction);
  }
  function context(value) {
    if (!object(value) || !['admin','resident','field'].includes(value.role)) fail('Yıllık plan için uygun demo rolü gerekli.');
    return {tenantId:text(value.tenantId,'Kurum kimliği',120),buildingId:text(value.buildingId,'Bina kimliği',120),role:value.role,actorName:text(value.actorName,'İşlemi yapan kişi',120),year:year(value.year)};
  }
  function validateStore(store) {
    if (!object(store) || store.version!==VERSION || !Number.isSafeInteger(store.revision) || store.revision<0 || !Array.isArray(store.works)) fail('Yıllık plan kaydı veya sürümü geçersiz.');
    var ids=new Set(), totals=new Map();
    store.works.forEach(function(work){
      if (!object(work)) fail('Plan işi geçersiz.');
      ['id','tenantId','buildingId'].forEach(function(key){if(text(work[key],'Kayıt kapsamı',180)!==work[key])fail('Kayıt kapsamı geçersiz.');});
      if(ids.has(work.id))fail('Plan işlerinin kimlikleri benzersiz olmalı.');ids.add(work.id);
      text(work.title,'İş başlığı',160);date(work.date);
      if(!Object.hasOwn(CATEGORIES,work.category)||!Object.hasOwn(STATUSES,work.status))fail('İş türü veya durumu geçersiz.');
      if(typeof work.owner!=='string'||typeof work.note!=='string')fail('Sorumlu ve iş notu metin olmalı.');
      text(work.owner,'Sorumlu',120,true);text(work.note,'İş notu',2000,true);cents(work.budgetCents);
      if(typeof work.published!=='boolean'||!Number.isSafeInteger(work.version)||work.version<1)fail('Yayın veya kayıt sürümü geçersiz.');
      timestamp(work.createdAt);timestamp(work.updatedAt);text(work.createdBy,'Kaydı oluşturan',120);text(work.updatedBy,'Kaydı güncelleyen',120);
      if(work.updatedAt<work.createdAt)fail('Güncelleme zamanı oluşturma zamanından önce olamaz.');
      var key=JSON.stringify([work.tenantId,work.buildingId,work.date.slice(0,4)]);
      if(work.status!=='cancelled'&&work.budgetCents!==null)totals.set(key,add(totals.get(key)||0,work.budgetCents));
    });
    return true;
  }
  function inScope(work,ctx) {return work.tenantId===ctx.tenantId&&work.buildingId===ctx.buildingId;}
  function select(store,input) {
    validateStore(store);var ctx=context(input);
    return store.works.filter(function(work){return inScope(work,ctx)&&work.date.slice(0,4)===String(ctx.year)&&(ctx.role==='admin'||work.published);}).map(function(work){return ctx.role==='admin'?clone(work):{id:work.id,title:work.title,category:work.category,date:work.date,status:work.status,published:work.published};}).sort(function(a,b){return a.date.localeCompare(b.date)||a.title.localeCompare(b.title,'tr');});
  }
  function isOverdue(work,today) {date(today);return !['completed','cancelled'].includes(work.status)&&work.date<today;}
  function summary(store,input,today) {
    date(today);var ctx=context(input),records=select(store,ctx), result={total:records.length,active:0,completed:0,cancelled:0,overdue:0,budgetCents:ctx.role==='admin'?0:null,unbudgeted:ctx.role==='admin'?0:null};
    records.forEach(function(work){
      if(work.status==='completed')result.completed++;
      else if(work.status==='cancelled')result.cancelled++;
      else result.active++;
      if(isOverdue(work,today))result.overdue++;
      if(ctx.role==='admin'&&work.status!=='cancelled'){if(work.budgetCents===null)result.unbudgeted++;else result.budgetCents=add(result.budgetCents,work.budgetCents);}
    });return result;
  }
  function upcoming(store,input,today,limit) {
    date(today);var count=limit===undefined?3:limit;
    if(!Number.isInteger(count)||count<0||count>100)fail('Plan liste sınırı geçersiz.');
    return select(store,input).filter(function(work){return !['completed','cancelled'].includes(work.status);}).slice(0,count);
  }
  function apply(store,input,command,options) {
    validateStore(store);var ctx=context(input);
    if(ctx.role!=='admin')fail('Yıllık planı yalnız yönetici düzenleyebilir.');
    if(!object(command)||!['work.create','work.update'].includes(command.type))fail('Plan işlemi geçersiz.');
    var now=timestamp(options&&options.now?options.now:new Date().toISOString());
    var fields={title:text(command.title,'İş başlığı',160),category:command.category,date:date(command.date),owner:text(command.owner,'Sorumlu',120,true),budgetCents:parseMoney(command.budget===undefined?'':command.budget),note:text(command.note,'İş notu',2000,true),status:command.status,published:command.published};
    if(!Object.hasOwn(CATEGORIES,fields.category)||!Object.hasOwn(STATUSES,fields.status))fail('İş türü veya durumu geçersiz.');
    if(typeof fields.published!=='boolean')fail('Sakin görünürlüğünü seçin.');
    if(fields.date.slice(0,4)!==String(ctx.year))fail('İş tarihi seçili plan yılında olmalı.');
    var next=clone(store), record;
    if(command.type==='work.update'){
      record=next.works.find(function(work){return work.id===command.id&&inScope(work,ctx)&&work.date.slice(0,4)===String(ctx.year);});
      if(!record)fail('Plan işi bu bina ve yılda bulunamadı.');
      if(command.version!==record.version)fail('İş kaydı değişti. Formu kapatıp yeniden açın.');
      if(now<record.updatedAt)fail('İşlem zamanı mevcut kayıttan önce olamaz.');
      Object.assign(record,fields,{version:record.version+1,updatedAt:now,updatedBy:ctx.actorName});
    }else{
      record=Object.assign({id:'annual-'+cryptoApi.randomUUID(),tenantId:ctx.tenantId,buildingId:ctx.buildingId,version:1,createdAt:now,updatedAt:now,createdBy:ctx.actorName,updatedBy:ctx.actorName},fields);
      next.works.push(record);
    }
    next.revision++;validateStore(next);return next;
  }
  function createSeed() {
    var common={tenantId:'demo-yonetir',buildingId:'cinar-park',version:1,createdAt:'2026-12-01T09:00:00.000Z',updatedAt:'2026-12-01T09:00:00.000Z',createdBy:'Murat Kaya',updatedBy:'Murat Kaya',status:'planned'};
    var rows=[
      ['asansor','Asansör bakım planı','maintenance','2027-01-15','Teknik ekip',1800000,'Servis kapsamı ve randevu yönetim tarafından teyit edilecek.',true],
      ['butce','Bakım tekliflerinin değerlendirilmesi','other','2027-01-22','Yönetim',null,'Teklif karşılaştırması ve bütçe hazırlığı.',false],
      ['depo','Su deposu temizliği','cleaning','2027-03-12','Temizlik ekibi',1250000,'Çalışma saati ve kullanım bilgisi sakinlerle paylaşılacak.',true],
      ['bahce','Bahçe ve ortak alan düzenlemesi','common','2027-05-08','Saha ekibi',2200000,'Mevsimlik bakım ve peyzaj hazırlığı.',true],
      ['aydinlatma','Ortak alan aydınlatma kontrolü','maintenance','2027-07-09','Teknik ekip',650000,'Arızalı aydınlatmaların tespiti ve iş planı.',true],
      ['guvenlik','Ortak alan güvenlik ekipmanı kontrolü','safety','2027-09-17','Yönetim',950000,'İhtiyaç ve servis kapsamı yerinde değerlendirilecek.',true],
      ['kis','Kış hazırlığı ve çatı kontrolü','maintenance','2027-11-06','Teknik ekip',1600000,'Gözlem ve ihtiyaç listesi oluşturulacak.',true]
    ];
    var store={version:VERSION,revision:0,works:rows.map(function(row){return Object.assign({},common,{id:'annual-demo-'+row[0],title:row[1],category:row[2],date:row[3],owner:row[4],budgetCents:row[5],note:row[6],published:row[7]});})};
    validateStore(store);return store;
  }
  function read(storage,key) {
    var raw=storage.getItem(key||KEY),store=raw===null?createSeed():JSON.parse(raw);
    validateStore(store);return {store:store,raw:raw};
  }
  function save(storage,snapshot,input,command,options) {
    if(!object(snapshot)||!Object.hasOwn(snapshot,'raw'))fail('Plan deposu önce okunmalı.');
    var key=options&&options.key?options.key:KEY,raw=storage.getItem(key);
    if(raw!==snapshot.raw)fail('Yıllık plan başka bir sekmede değişti. Formu kapatıp yeniden açın.');
    if(raw!==null)validateStore(JSON.parse(raw));
    var next=apply(snapshot.store,input,command,options),serialized=JSON.stringify(next);
    storage.setItem(key,serialized);
    return {store:next,raw:serialized};
  }
  return {VERSION:VERSION,STORAGE_KEY:KEY,CATEGORIES:CATEGORIES,STATUSES:STATUSES,validateYear:year,validateDate:date,validateStore:validateStore,parseMoney:parseMoney,createSeed:createSeed,select:select,summary:summary,upcoming:upcoming,isOverdue:isOverdue,apply:apply,read:read,save:save};
});
