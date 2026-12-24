/* Building rules and private allegation records. No fines, notices or legal decisions are executed. */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.YonetirBuildingRules = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var VERSION = 1, STORAGE_KEY = 'yonetir-building-rules-v1';
  var ROLES = ['admin','advisor','lawyer','auditor','resident','field'];
  var MANAGERS = ['admin','advisor','lawyer','auditor'];
  var CATEGORIES = ['common_area','noise','pets','parking','renovation','cleanliness','other'];
  var CATEGORY_LABELS = {common_area:'Ortak alan',noise:'Gürültü',pets:'Evcil hayvan',parking:'Otopark',renovation:'Tadilat',cleanliness:'Temizlik',other:'Diğer'};
  var BASIS_TYPES = ['management_plan','assembly_decision','legislation'];
  var BASIS_LABELS = {management_plan:'Yönetim planı',assembly_decision:'Kat malikleri kararı',legislation:'Mevzuat dayanağı'};
  var STAGES = ['reported','reviewing','warning_draft','warning_shared','closed'];
  var STAGE_LABELS = {reported:'Bildirim alındı',reviewing:'İnceleniyor',warning_draft:'Uyarı taslağı',warning_shared:'Uygulamada paylaşıldı',closed:'Kapatıldı'};
  var RULE_FIELDS = ['title','category','body','basisType','basisReference','basisDate'];
  function fail(code,message) {var error = new Error(message);error.code = code;throw error;}
  function object(value) {return value !== null && typeof value === 'object' && !Array.isArray(value);}
  function clone(value) {return JSON.parse(JSON.stringify(value));}
  function keys(value,allowed,label) {if (!object(value) || Object.keys(value).some(function (key) {return allowed.indexOf(key) < 0;})) fail('INVALID_FIELDS',label + ' alanları geçersiz.');}
  function text(value,label,max,optional) {
    if (value === undefined && optional) return '';
    if (typeof value !== 'string') fail('INVALID_TEXT',label + ' metin olmalı.');
    var out = value.trim();
    if ((!optional && !out) || out.length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(out)) fail('INVALID_TEXT',label + ' boş veya desteklenen uzunluk dışında.');
    return out;
  }
  function integer(value,label,min) {if (!Number.isSafeInteger(value) || value < min) fail('INVALID_NUMBER',label + ' geçersiz.');return value;}
  function date(value,optional) {
    if ((value === '' || value === undefined) && optional) return '';
    if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) fail('INVALID_DATE','Tarihi YYYY-AA-GG biçiminde girin.');
    var time = Date.parse(value + 'T00:00:00.000Z');
    if (!Number.isFinite(time) || new Date(time).toISOString().slice(0,10) !== value) fail('INVALID_DATE','Takvim tarihi geçersiz.');
    return value;
  }
  function timestamp(value) {if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value) fail('INVALID_DATE','Kayıt zamanı geçersiz.');return value;}
  function today(now) {
    timestamp(now);
    var parts = new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(now));
    function part(type) {return parts.find(function (item) {return item.type === type;}).value;}
    return part('year') + '-' + part('month') + '-' + part('day');
  }
  function fields(input) {
    keys(input,RULE_FIELDS,'Kural');
    if (CATEGORIES.indexOf(input.category) < 0 || BASIS_TYPES.indexOf(input.basisType) < 0) fail('INVALID_RULE_TYPE','Kural konusu veya dayanak türü geçersiz.');
    return {title:text(input.title,'Kural başlığı',160),category:input.category,body:text(input.body,'Kural metni',6000),basisType:input.basisType,basisReference:text(input.basisReference,'Dayanak referansı',600,true),basisDate:date(input.basisDate,true)};
  }
  function context(ctx) {
    if (!object(ctx) || ROLES.indexOf(ctx.role) < 0) fail('ROLE_FORBIDDEN','Bu çalışma alanı için uygun kullanıcı rolü gerekli.');
    return {tenantId:text(ctx.tenantId,'Kurum kapsamı',160),buildingId:text(ctx.buildingId,'Bina kapsamı',160),role:ctx.role,actorName:text(ctx.actorName || ctx.role,'İşlem yapan',160),unit:text(ctx.unit==null?'':ctx.unit,'Daire',80,true),canManageRules:ctx.canManageRules === true};
  }
  function scope(record,ctx) {return record.tenantId === ctx.tenantId && record.buildingId === ctx.buildingId;}
  function publication(rule) {return rule.activePublicationId ? rule.publications.find(function (entry) {return entry.id === rule.activePublicationId;}) : null;}
  function revision(rule,number) {return rule.revisions.find(function (entry) {return entry.number === number;});}
  function current(rule) {return rule.revisions[rule.revisions.length - 1];}
  function status(rule) {var live = publication(rule);return live ? (live.revision === current(rule).number ? 'published' : 'draft_revision') : (rule.publications.length ? 'withdrawn' : 'draft');}
  function createStore() {return {version:VERSION,revision:0,rules:[],incidents:[]};}
  function validateEvents(record) {
    if (!Array.isArray(record.events) || !record.events.length || record.events.length !== record.version) fail('INVALID_HISTORY','İşlem geçmişi ve sürümü uyuşmuyor.');
    var prior = record.createdAt;
    record.events.forEach(function (event,index) {
      keys(event,['version','type','at','actorName','note'],'İşlem geçmişi');
      if (event.version !== index + 1) fail('INVALID_HISTORY','İşlem geçmişi sırası geçersiz.');
      text(event.type,'İşlem türü',80);timestamp(event.at);text(event.actorName,'İşlem yapan',160);text(event.note,'İşlem notu',2000,true);
      if (event.at < prior) fail('INVALID_HISTORY','İşlem zamanı geri gidemez.');
      prior = event.at;
    });
    if (prior !== record.updatedAt || record.events[0].at !== record.createdAt) fail('INVALID_HISTORY','Kayıt zamanı geçmişle uyuşmuyor.');
  }
  function validateBase(record) {
    text(record.id,'Kayıt kimliği',180);text(record.tenantId,'Kurum',160);text(record.buildingId,'Bina',160);integer(record.version,'Kayıt sürümü',1);
    timestamp(record.createdAt);timestamp(record.updatedAt);if (record.updatedAt < record.createdAt) fail('INVALID_HISTORY','Kayıt zamanı sırası geçersiz.');validateEvents(record);
  }
  function validateStore(store) {
    keys(store,['version','revision','rules','incidents'],'Kural deposu');
    if (store.version !== VERSION || !Array.isArray(store.rules) || !Array.isArray(store.incidents)) fail('INVALID_STORE','Kural deposu sürümü veya içeriği geçersiz.');
    integer(store.revision,'Depo sürümü',0);
    var ids = new Set(), changes = 0;
    store.rules.forEach(function (rule) {
      keys(rule,['id','tenantId','buildingId','version','createdAt','updatedAt','revisions','publications','activePublicationId','events'],'Kural kaydı');validateBase(rule);
      if (ids.has(rule.id)) fail('DUPLICATE_ID','Kayıt kimliği tekrar ediyor.');ids.add(rule.id);changes += rule.version;
      if (!Array.isArray(rule.revisions) || !rule.revisions.length || !Array.isArray(rule.publications)) fail('INVALID_RULE','Kural sürümleri eksik.');
      rule.revisions.forEach(function (item,index) {
        keys(item,['number','fields','at','actorName'],'Kural sürümü');
        var normalized=fields(item.fields);
        if (item.number !== index + 1 || RULE_FIELDS.some(function(name){return item.fields[name]!==normalized[name];})) fail('INVALID_RULE','Kural sürümü veya alanları geçersiz.');
        timestamp(item.at);text(item.actorName,'Hazırlayan',160);
        if (item.at < rule.createdAt || item.at > rule.updatedAt) fail('INVALID_HISTORY','Kural sürüm zamanı geçersiz.');
      });
      var publicationIds = new Set();
      rule.publications.forEach(function (item) {
        keys(item,['id','revision','at','actorName','reviewReference','authorityReference','documentChecked'],'Kural yayını');
        text(item.id,'Yayın kimliği',180);integer(item.revision,'Yayın içerik sürümü',1);timestamp(item.at);text(item.actorName,'Yayınlayan',160);
        text(item.reviewReference,'Belge kontrol referansı',600);text(item.authorityReference,'Yetki referansı',600);
        var content = revision(rule,item.revision);
        if (publicationIds.has(item.id) || !content || !content.fields.basisReference || !content.fields.basisDate || item.documentChecked !== true || item.at < content.at || item.at > rule.updatedAt) fail('INVALID_PUBLICATION','Kural yayını dayanak veya sürüm bilgileriyle uyuşmuyor.');
        publicationIds.add(item.id);
      });
      if (rule.activePublicationId !== null && !publicationIds.has(rule.activePublicationId)) fail('INVALID_PUBLICATION','Etkin yayın referansı geçersiz.');
    });
    store.incidents.forEach(function (item) {
      keys(item,['id','tenantId','buildingId','version','createdAt','updatedAt','ruleId','rulePublicationId','unit','occurredOn','summary','evidenceReference','stage','reviewNotes','warningDraft','sharedWarnings','replies','resolution','events'],'Bildirim kaydı');validateBase(item);
      if (ids.has(item.id)) fail('DUPLICATE_ID','Kayıt kimliği tekrar ediyor.');ids.add(item.id);changes += item.version;
      text(item.unit,'İlgili daire',80);date(item.occurredOn);text(item.summary,'Bildirim özeti',4000);text(item.evidenceReference,'İç delil referansı',600,true);
      var rule = store.rules.find(function (r) {return r.id === item.ruleId && r.tenantId === item.tenantId && r.buildingId === item.buildingId;});
      if (!rule || !rule.publications.some(function (p) {return p.id === item.rulePublicationId;})) fail('INVALID_REFERENCE','Bildirim, yayımlanmış bir kural sürümüne bağlanmalı.');
      if (STAGES.indexOf(item.stage) < 0 || !Array.isArray(item.reviewNotes) || !Array.isArray(item.sharedWarnings) || !Array.isArray(item.replies)) fail('INVALID_INCIDENT','Bildirim aşaması veya kayıtları geçersiz.');
      item.reviewNotes.forEach(function (note) {keys(note,['at','actorName','text'],'İnceleme notu');timestamp(note.at);text(note.actorName,'İşlem yapan',160);text(note.text,'İç inceleme notu',4000);});
      if (item.warningDraft !== null) {keys(item.warningDraft,['text','at','actorName','number'],'Uyarı taslağı');text(item.warningDraft.text,'Uyarı taslağı',8000);timestamp(item.warningDraft.at);text(item.warningDraft.actorName,'Hazırlayan',160);integer(item.warningDraft.number,'Taslak sürümü',1);}
      var warningNumbers = new Set();
      item.sharedWarnings.forEach(function (warning) {
        keys(warning,['text','draftNumber','at','actorName','reviewReference','recipientUnit','deliveryStatus'],'Paylaşılan uyarı');
        text(warning.text,'Uyarı metni',8000);integer(warning.draftNumber,'Taslak sürümü',1);timestamp(warning.at);text(warning.actorName,'Paylaşan',160);text(warning.reviewReference,'Kontrol referansı',600);
        if (warning.recipientUnit !== item.unit || warning.deliveryStatus !== 'in_app_only' || warningNumbers.has(warning.draftNumber) || !item.warningDraft || warning.draftNumber > item.warningDraft.number) fail('INVALID_WARNING','Uyarı paylaşım kaydı geçersiz.');
        warningNumbers.add(warning.draftNumber);
      });
      item.replies.forEach(function (reply) {keys(reply,['text','evidenceReference','at','actorName','unit'],'Sakin cevabı');text(reply.text,'Cevap',4000);text(reply.evidenceReference,'Cevap belge referansı',600,true);timestamp(reply.at);text(reply.actorName,'Cevaplayan',160);if(reply.unit !== item.unit)fail('INVALID_REPLY','Cevap daire kapsamı geçersiz.');});
      text(item.resolution,'Sonuç notu',4000,true);
      if ((item.stage === 'closed') !== Boolean(item.resolution) || item.stage === 'warning_draft' && !item.warningDraft || item.stage === 'warning_shared' && !item.sharedWarnings.length) fail('INVALID_INCIDENT','Bildirim aşaması kayıtlarla uyuşmuyor.');
    });
    if (changes !== store.revision) fail('INVALID_STORE','Depo ve kayıt sürümleri uyuşmuyor.');
    return true;
  }
  function event(record,type,now,ctx,note) {record.events.push({version:record.version,type:type,at:now,actorName:ctx.actorName,note:note || ''});}
  function createBase(id,ctx,now,type) {return {id:text(id,'Yeni kayıt kimliği',180),tenantId:ctx.tenantId,buildingId:ctx.buildingId,version:1,createdAt:now,updatedAt:now,events:[{version:1,type:type,at:now,actorName:ctx.actorName,note:''}]};}
  function requireWrite(ctx,roles) {if (roles.indexOf(ctx.role) < 0) fail('ROLE_FORBIDDEN','Bu işlemi mevcut rol yapamaz.');if(!ctx.canManageRules)fail('PLAN_FORBIDDEN','Yeni kural ve yönetim işlemleri için Pro danışmanlık kapsamı gerekir. Mevcut kayıtlar okunabilir.');}
  function visibleIncident(item,ctx) {return scope(item,ctx) && (MANAGERS.indexOf(ctx.role) >= 0 || ctx.role === 'resident' && ctx.unit && item.unit === ctx.unit);}
  function apply(store,ctxInput,command,now) {
    validateStore(store);var ctx = context(ctxInput);timestamp(now);
    if (!object(command) || typeof command.type !== 'string') fail('INVALID_COMMAND','İşlem türü gerekli.');
    var allowed = {
      'rule.create':['fields'], 'rule.update':['fields'], 'rule.publish':['publicationId','reviewReference','authorityReference','documentChecked'], 'rule.withdraw':['note'],
      'incident.create':['ruleId','unit','occurredOn','summary','evidenceReference'], 'incident.review':['note'], 'incident.warning':['text'], 'incident.share':['reviewReference','confirmed'], 'incident.reply':['text','evidenceReference'], 'incident.close':['resolution']
    };
    if (!Object.hasOwn(allowed,command.type)) fail('INVALID_COMMAND','Desteklenmeyen işlem.');
    keys(command,['type','id','expectedRevision','expectedVersion'].concat(allowed[command.type]),'İşlem');
    if (command.expectedRevision !== store.revision) fail('STALE_STORE','Kayıtlar başka sekmede değişti. Formunuz korundu; güncel kayıtları yükleyin.');
    if (store.revision === Number.MAX_SAFE_INTEGER) fail('REVISION_LIMIT','Depo sürüm sınırına ulaşıldı.');
    var next = clone(store), collection = command.type.startsWith('rule.') ? next.rules : next.incidents, isNew = command.type.endsWith('.create');
    var record = collection.find(function (item) {return item.id === command.id && scope(item,ctx);});
    if (isNew) {
      requireWrite(ctx,['admin','advisor']);
      if (store.rules.concat(store.incidents).some(function (item) {return item.id === command.id;})) fail('DUPLICATE_ID','Yeni kayıt kimliği zaten kullanılıyor.');
      if (command.expectedVersion !== undefined) fail('INVALID_COMMAND','Yeni kayıtta önceki sürüm bulunmaz.');
      record = createBase(command.id,ctx,now,command.type);
    } else {
      if (!record) fail('RECORD_NOT_FOUND','Kayıt mevcut kapsamda bulunamadı.');
      if (command.expectedVersion !== record.version) fail('STALE_RECORD','Kaydın daha yeni sürümü var. Formunuz korundu; güncel kaydı yükleyin.');
      if (now < record.updatedAt) fail('CLOCK_ROLLBACK','İşlem zamanı önceki kayıttan geri olamaz.');
      if (record.version === Number.MAX_SAFE_INTEGER) fail('REVISION_LIMIT','Kayıt sürüm sınırına ulaşıldı.');
      if (command.type === 'incident.reply') {if(ctx.role !== 'resident' || !ctx.unit || record.unit !== ctx.unit)fail('ROLE_FORBIDDEN','Yalnız kendi dairenize ilişkin bildirime cevap verebilirsiniz.');}
      else requireWrite(ctx,command.type === 'rule.publish' || command.type === 'rule.withdraw' || command.type === 'incident.share' ? ['admin'] : command.type === 'rule.update' ? ['admin','advisor'] : ['admin','advisor','lawyer']);
      if (command.type.startsWith('incident.') && record.stage === 'closed') fail('RECORD_CLOSED','Kapanan bildirim değiştirilemez; gerekirse yeni dosya oluşturun.');
      record.version += 1;record.updatedAt = now;
    }
    switch(command.type) {
      case 'rule.create': record.revisions=[{number:1,fields:fields(command.fields),at:now,actorName:ctx.actorName}];record.publications=[];record.activePublicationId=null;next.rules.push(record);break;
      case 'rule.update': record.revisions.push({number:current(record).number + 1,fields:fields(command.fields),at:now,actorName:ctx.actorName});break;
      case 'rule.publish':
        var content = current(record), live = publication(record);
        if (!content.fields.basisReference || !content.fields.basisDate || command.documentChecked !== true) fail('REVIEW_REQUIRED','Yayından önce dayanak belge ve tarihi ile kontrol beyanı gerekli.');
        if (live && live.revision === content.number) fail('ALREADY_PUBLISHED','Bu içerik sürümü zaten yayında.');
        var publicationId = text(command.publicationId,'Yayın kimliği',180);
        if (record.publications.some(function (item) {return item.id === publicationId;})) fail('DUPLICATE_ID','Yayın kimliği tekrar ediyor.');
        record.publications.push({id:publicationId,revision:content.number,at:now,actorName:ctx.actorName,reviewReference:text(command.reviewReference,'Belge kontrol referansı',600),authorityReference:text(command.authorityReference,'Yetki referansı',600),documentChecked:true});record.activePublicationId=publicationId;break;
      case 'rule.withdraw': if(!publication(record))fail('NOT_PUBLISHED','Bu kural halen yayında değil.');text(command.note,'Yayından kaldırma gerekçesi',2000);record.activePublicationId=null;break;
      case 'incident.create':
        var rule = next.rules.find(function (item) {return item.id === command.ruleId && scope(item,ctx);}), pub = rule && publication(rule);
        if(!pub)fail('RULE_NOT_PUBLISHED','Bildirim için yayımlanmış bir kural sürümü seçin.');
        var occurredOn = date(command.occurredOn);if(occurredOn > today(now))fail('FUTURE_INCIDENT','İleri tarihli bir olay gerçekleşmiş bildirim olarak kaydedilemez.');
        Object.assign(record,{ruleId:rule.id,rulePublicationId:pub.id,unit:text(command.unit,'İlgili daire',80),occurredOn:occurredOn,summary:text(command.summary,'Bildirimin ilgili daireye görünen özeti',4000),evidenceReference:text(command.evidenceReference,'İç delil referansı',600,true),stage:'reported',reviewNotes:[],warningDraft:null,sharedWarnings:[],replies:[],resolution:''});next.incidents.push(record);break;
      case 'incident.review': record.reviewNotes.push({at:now,actorName:ctx.actorName,text:text(command.note,'İç inceleme notu',4000)});record.stage='reviewing';break;
      case 'incident.warning': record.warningDraft={text:text(command.text,'Uyarı taslağı',8000),at:now,actorName:ctx.actorName,number:record.warningDraft ? record.warningDraft.number + 1 : 1};record.stage='warning_draft';break;
      case 'incident.share':
        if(!record.warningDraft || command.confirmed !== true)fail('REVIEW_REQUIRED','Uyarı taslağını kontrol edip ilgili daireyle paylaşmayı onaylayın.');
        if(record.sharedWarnings.some(function (item) {return item.draftNumber === record.warningDraft.number;}))fail('ALREADY_SHARED','Bu uyarı sürümü zaten uygulamada paylaşıldı.');
        record.sharedWarnings.push({text:record.warningDraft.text,draftNumber:record.warningDraft.number,at:now,actorName:ctx.actorName,reviewReference:text(command.reviewReference,'Kontrol referansı',600),recipientUnit:record.unit,deliveryStatus:'in_app_only'});record.stage='warning_shared';break;
      case 'incident.reply': record.replies.push({text:text(command.text,'Cevabınız',4000),evidenceReference:text(command.evidenceReference,'Cevap belge referansı',600,true),at:now,actorName:ctx.actorName,unit:ctx.unit});break;
      case 'incident.close': record.resolution=text(command.resolution,'Sonuç ve kapatma gerekçesi',4000);record.stage='closed';break;
    }
    if (!isNew) event(record,command.type,now,ctx,command.type === 'rule.withdraw' ? command.note.trim() : '');
    next.revision += 1;validateStore(next);return next;
  }
  function ruleView(rule,internal) {
    var live=publication(rule),content=internal?current(rule):live?revision(rule,live.revision):null;
    if(!content)return null;
    var out=Object.assign({id:rule.id,version:rule.version,contentVersion:content.number,status:internal?status(rule):'published',published:!!live,publishedContentVersion:live?live.revision:null,publishedAt:live?live.at:null},clone(content.fields));
    if(internal){out.publications=clone(rule.publications);out.events=clone(rule.events);out.revisions=clone(rule.revisions);}
    return out;
  }
  function incidentView(store,item,internal) {
    var rule=store.rules.find(function(r){return r.id===item.ruleId;}),pub=rule.publications.find(function(p){return p.id===item.rulePublicationId;}),source=revision(rule,pub.revision);
    var out={id:item.id,version:item.version,unit:item.unit,occurredOn:item.occurredOn,summary:item.summary,stage:item.stage,resolution:item.resolution,createdAt:item.createdAt,updatedAt:item.updatedAt,rule:{id:rule.id,contentVersion:source.number,title:source.fields.title,body:source.fields.body,basisType:source.fields.basisType,basisReference:source.fields.basisReference,basisDate:source.fields.basisDate},sharedWarnings:clone(item.sharedWarnings),replies:clone(item.replies)};
    if(internal){out.evidenceReference=item.evidenceReference;out.reviewNotes=clone(item.reviewNotes);out.warningDraft=clone(item.warningDraft);out.events=clone(item.events);}
    else out.sharedWarnings=item.sharedWarnings.map(function(w){return {text:w.text,draftNumber:w.draftNumber,at:w.at,recipientUnit:w.recipientUnit,deliveryStatus:w.deliveryStatus};});
    return out;
  }
  function select(store,ctxInput) {
    validateStore(store);var ctx=context(ctxInput),internal=MANAGERS.indexOf(ctx.role)>=0;
    return {revision:store.revision,role:ctx.role,canWrite:ctx.canManageRules && ['admin','advisor','lawyer'].indexOf(ctx.role)>=0,canPrepareRule:ctx.canManageRules && ['admin','advisor'].indexOf(ctx.role)>=0,canPublish:ctx.canManageRules && ctx.role==='admin',rules:store.rules.filter(function(r){return scope(r,ctx)&&(internal||publication(r));}).map(function(r){return ruleView(r,internal);}),incidents:store.incidents.filter(function(i){return visibleIncident(i,ctx);}).map(function(i){return incidentView(store,i,internal);})};
  }
  function warningText(store,ctxInput,id) {
    var ctx=context(ctxInput);requireWrite(ctx,['admin','advisor','lawyer']);var record=select(store,ctx).incidents.find(function(i){return i.id===id;});if(!record)fail('RECORD_NOT_FOUND','Bildirim bulunamadı.');
    return 'Sayın '+record.unit+' dairesi ilgilisi,\n\n'+record.occurredOn+' tarihli bildirimde aşağıdaki durum incelemeye alınmıştır:\n'+record.summary+'\n\nİlgili kural: '+record.rule.title+'\nDayanak: '+record.rule.basisReference+'\n\nBildirime ilişkin açıklama ve varsa belgelerinizi yönetimle paylaşmanızı, ortak yaşam kurallarının gözetilmesini rica ederiz. Bu metin bir ihlalin kesinleştiği veya para cezası uygulandığı anlamına gelmez.\n\nYönetim';
  }
  function handoffSource(store,ctxInput,id) {
    var ctx=context(ctxInput);requireWrite(ctx,['admin','advisor']);var item=select(store,ctx).incidents.find(function(i){return i.id===id;});if(!item)fail('RECORD_NOT_FOUND','Bildirim bulunamadı.');
    return {topic:'management',title:'Kural bildirimi: '+item.rule.title,unit:item.unit,sourceSummary:'Olay tarihi: '+item.occurredOn+'\nİlgili daire: '+item.unit+'\nBildirim özeti: '+item.summary+'\nKural dayanağı: '+item.rule.basisReference+'\nKayıt aşaması: '+STAGE_LABELS[item.stage]+'\nBu aktarım danışmanlık taslağıdır; dış hukuki işlem başlatmaz.',sourceId:'building-rule-incident:'+item.id,sourceVersion:item.version};
  }
  return Object.freeze({VERSION:VERSION,STORAGE_KEY:STORAGE_KEY,CATEGORIES:Object.freeze(CATEGORIES),CATEGORY_LABELS:Object.freeze(CATEGORY_LABELS),BASIS_TYPES:Object.freeze(BASIS_TYPES),BASIS_LABELS:Object.freeze(BASIS_LABELS),STAGES:Object.freeze(STAGES),STAGE_LABELS:Object.freeze(STAGE_LABELS),createStore:createStore,validateStore:validateStore,normalizeFields:fields,apply:apply,select:select,warningText:warningText,handoffSource:handoffSource,today:today});
});
