/* Local voting and meeting records. Arithmetic previews never confer authority or verify signatures. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./plans.js'), typeof globalThis.crypto === 'object' ? globalThis.crypto : require('node:crypto'));
  else root.YonetirDecisionVoting = factory(root.YonetirPlans, root.crypto);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (plans, cryptoApi) {
  'use strict';
  var VERSION = 1, KEY = 'yonetir-decision-voting-v1', FEATURE = 'documents.guided_preparation';
  var DECISION_TYPES = {ordinary:'Olağan yönetim kararı',manager_election:'Yönetici seçimi',auditor_election:'Denetçi seçimi',plan_change:'Yönetim planı değişikliği',useful_improvement:'Faydalı yenilik / ilave',unanimous:'Oybirliği gerektiren konu',other:'Özel inceleme gereken konu'};
  var REGIMES = {unconfirmed:'Henüz belirlenmedi',single_building:'Tek bina',block:'Blok',collective_structure:'Toplu yapı'};
  var STATUSES = {draft:'Hazırlık',open:'Görüş oylaması açık',closed:'Görüş oylaması kapandı',meeting_recorded:'Toplantı kaydı',minuted:'Tutanak hazır',signed_copy_recorded:'İmza referansları tamamlandı',book_reference_recorded:'Defter referansı kaydedildi'};
  var CHOICES = {yes:'Kabul',no:'Ret',abstain:'Çekimser'};
  var SOURCE = {version:'2026-12-24.1',checkedOn:'2026-12-24',sourceUrl:'https://www.mevzuat.gov.tr/MevzuatMetin/1.5.634.htm',articles:['28','29','30','31','32','34','41','42','44','45'],scope:'single_building_direct_reviewed',binding:false};
  var ROLES = ['admin','advisor','auditor','lawyer','resident'];
  var TYPES = ['proposal.create','proposal.edit','proposal.publish','proposal.close','proposal.clone','opinion.cast','meeting.record','minutes.finalize','signature.record','book.record'];
  var FIELD_KEYS = ['title','description','decisionType','regime','managementPlanReference','rosterReference','totalUnits','totalOwners','totalShare','rosterReviewed','planReviewed','scopeReviewed','source'];
  var ROW_KEYS = ['id','ownerId','name','unit','share','memberId','capacity','representativeId','representativeName','authorityReference','legalVotes','excluded','exclusionReason'];
  var CORE_KEYS = ['id','tenantId','buildingId','version','revision','status','fields','roster','opinions','opinionHistory','meeting','minutes','signatures','bookReference','createdAt','createdBy','updatedAt','updatedBy','parentId','sourceVersion','publishedAt','closedAt'];
  function fail(code,message) {var error=new Error(message);error.code=code;throw error;}
  function object(value) {return value!==null&&typeof value==='object'&&!Array.isArray(value);}
  function clone(value) {return JSON.parse(JSON.stringify(value));}
  function freeze(value) {if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;}
  function same(a,b) {return JSON.stringify(a)===JSON.stringify(b);}
  function keys(value,allowed,label) {if(!object(value))fail('INVALID_OBJECT',label+' nesne olmalı.');Object.keys(value).forEach(function(key){if(!allowed.includes(key))fail('UNKNOWN_FIELD',label+' desteklenmeyen alan içeriyor: '+key+'.');});}
  function text(value,label,max,optional) {if(optional&&(value===undefined||value===null||value===''))return '';if(typeof value!=='string'||!value.trim())fail('REQUIRED_TEXT',label+' gerekli.');var clean=value.trim();if(clean.length>max||/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(clean))fail('INVALID_TEXT',label+' geçersiz veya çok uzun.');return clean;}
  function integer(value,label,min,max,nullable) {if(nullable&&(value===undefined||value===null||value===''))return null;if(!Number.isSafeInteger(value)||value<min||(max!==undefined&&value>max))fail('INVALID_INTEGER',label+' geçerli bir tam sayı olmalı.');return value;}
  function bool(value,label) {if(value===undefined)return false;if(typeof value!=='boolean')fail('INVALID_BOOLEAN',label+' doğru/yanlış değeri olmalı.');return value;}
  function enumeration(value,choices,label,fallback) {if(value===undefined&&fallback!==undefined)value=fallback;if(!choices.includes(value))fail('INVALID_ENUM',label+' geçersiz.');return value;}
  function add(a,b) {var n=a+b;if(!Number.isSafeInteger(n))fail('TOTAL_OVERFLOW','Toplam güvenli hesap sınırını aşıyor.');return n;}
  function inc(value) {return add(value,1);}
  function date(value,label,optional) {if(optional&&(value===undefined||value===null||value===''))return null;if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value<'1000-01-01')fail('INVALID_DATE',label+' YYYY-AA-GG biçiminde olmalı.');var d=new Date(value+'T12:00:00.000Z');if(!Number.isFinite(d.valueOf())||d.toISOString().slice(0,10)!==value)fail('INVALID_DATE',label+' geçerli bir tarih olmalı.');return value;}
  function timestamp(value) {if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)||value<'1000'||!Number.isFinite(Date.parse(value))||new Date(value).toISOString()!==value)fail('INVALID_TIMESTAMP','Kayıt zamanı geçersiz.');return value;}
  function today(now) {var parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(now)),out={};parts.forEach(function(part){out[part.type]=part.value;});return out.year+'-'+out.month+'-'+out.day;}
  function dayGap(a,b) {return (Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/86400000;}
  function ratio(n,d) {return {numerator:n,denominator:d,percent:n===null||d===null||d===0?null:Number((BigInt(n)*10000n+BigInt(d)/2n)/BigInt(d))/100};}
  function majority(n,d) {return BigInt(n)*2n>BigInt(d);}
  function context(value) {if(!object(value)||!ROLES.includes(value.role))fail('ROLE_FORBIDDEN','Bu çalışma alanı için uygun hesap rolü gerekli.');return {tenantId:text(value.tenantId,'Kurum kimliği',120),buildingId:text(value.buildingId,'Bina kimliği',120),role:value.role,actorName:text(value.actorName,'İşlemi yapan kişi',120),memberId:text(value.memberId,'Üyelik kimliği',160,true),planCode:value.planCode,planVersion:value.planVersion};}
  function inScope(record,ctx) {return record.tenantId===ctx.tenantId&&record.buildingId===ctx.buildingId;}
  function normalizeSource(value) {if(value===undefined||value===null)return null;keys(value,['type','id','title','version'],'Kaynak');return {type:enumeration(value.type,['annual','expense','document','manual'],'Kaynak türü'),id:text(value.id,'Kaynak kimliği',180,true),title:text(value.title,'Kaynak başlığı',160,true),version:integer(value.version,'Kaynak sürümü',1,undefined,true)};}
  function normalizeFields(value) {
    keys(value,FIELD_KEYS,'Öneri alanları');
    var out={title:text(value.title,'Öneri başlığı',160),description:text(value.description,'Oylamaya sunulan metin',8000,true),decisionType:enumeration(value.decisionType,Object.keys(DECISION_TYPES),'Karar türü','other'),regime:enumeration(value.regime,Object.keys(REGIMES),'Yapı kapsamı','unconfirmed'),managementPlanReference:text(value.managementPlanReference,'Yönetim planı referansı',500,true),rosterReference:text(value.rosterReference,'Malik/temsil listesi referansı',500,true),totalUnits:integer(value.totalUnits,'Toplam bağımsız bölüm',1,100000,true),totalOwners:integer(value.totalOwners,'Toplam malik',1,100000,true),totalShare:integer(value.totalShare,'Toplam arsa payı',1,undefined,true),rosterReviewed:bool(value.rosterReviewed,'Malik listesi kontrolü'),planReviewed:bool(value.planReviewed,'Yönetim planı kontrolü'),scopeReviewed:bool(value.scopeReviewed,'Karar kapsamı kontrolü'),source:normalizeSource(value.source)};
    if(out.rosterReviewed&&!out.rosterReference)fail('ROSTER_REFERENCE_REQUIRED','Malik listesi kontrolü için dayanak referansı gerekli.');
    if(out.planReviewed&&!out.managementPlanReference)fail('PLAN_REFERENCE_REQUIRED','Yönetim planı kontrolü için referans gerekli.');
    return out;
  }
  function normalizeRoster(value) {
    if(!Array.isArray(value)||value.length>1000)fail('INVALID_ROSTER','Malik listesi en fazla 1000 satır olmalı.');
    var ids=new Set(),units=new Set();
    return value.map(function(row){
      keys(row,ROW_KEYS,'Malik satırı');
      var out={id:text(row.id,'Katılımcı kimliği',160),ownerId:text(row.ownerId,'Malik kişi kimliği',160),name:text(row.name,'Malik adı',160),unit:text(row.unit,'Bağımsız bölüm',80),share:integer(row.share,'Arsa payı',1,undefined,true),memberId:text(row.memberId,'Uygulama üyeliği',160,true),capacity:enumeration(row.capacity,['owner','proxy','joint','unverified'],'Temsil sıfatı','owner'),representativeId:text(row.representativeId,'Temsilci kimliği',160,true),representativeName:text(row.representativeName,'Temsilci adı',160,true),authorityReference:text(row.authorityReference,'Temsil belgesi referansı',500,true),legalVotes:integer(row.legalVotes===undefined?1:row.legalVotes,'Kayıtlı oy hakkı',0,100000),excluded:bool(row.excluded,'Bu konuda oy dışı'),exclusionReason:text(row.exclusionReason,'Oy dışında kalma gerekçesi',1000,true)};
      if(ids.has(out.id)||units.has(out.unit))fail('DUPLICATE_PARTICIPANT','Katılımcı kimliği ve bağımsız bölüm her satırda benzersiz olmalı.');ids.add(out.id);units.add(out.unit);
      if(out.excluded&&!out.exclusionReason)fail('EXCLUSION_REASON_REQUIRED','Oy dışında bırakma gerekçesi gerekli.');
      return out;
    });
  }
  function onlineRows(record) {
    return record.roster.filter(function(row){return (row.capacity==='owner'||(row.capacity==='proxy'&&row.representativeId&&row.representativeName&&row.authorityReference))&&!row.excluded&&row.legalVotes===1&&row.memberId&&record.roster.filter(function(other){return other.ownerId===row.ownerId;}).length===1&&record.roster.filter(function(other){return other.memberId===row.memberId;}).length===1;});
  }
  function normalizeMeeting(value,record) {
    keys(value,['meetingOn','round','firstMeetingOn','venue','reference','procedureReviewed','actualMeetingConfirmed','rows'],'Toplantı');
    var out={meetingOn:date(value.meetingOn,'Toplantı tarihi'),round:enumeration(value.round,['first','second'],'Toplantı sırası'),firstMeetingOn:date(value.firstMeetingOn,'İlk toplantı tarihi',true),venue:text(value.venue,'Toplantı yeri',300),reference:text(value.reference,'Gerçek toplantı referansı',500),procedureReviewed:bool(value.procedureReviewed,'Toplantı usulü kontrolü'),actualMeetingConfirmed:bool(value.actualMeetingConfirmed,'Fiilî toplantı teyidi'),rows:[]};
    if(!out.actualMeetingConfirmed)fail('MEETING_CONFIRMATION_REQUIRED','Gerçek toplantı kaydı için fiilî toplantı teyidi gerekli.');
    if(out.round==='first'&&out.firstMeetingOn!==null&&out.firstMeetingOn!==out.meetingOn)fail('INVALID_FIRST_DATE','İlk toplantı kaydındaki tarihler aynı olmalı.');
    if(out.round==='second'&&out.firstMeetingOn!==null&&out.firstMeetingOn>=out.meetingOn)fail('INVALID_SECOND_DATE','İkinci toplantı ilk toplantıdan sonra olmalı.');
    if(!Array.isArray(value.rows)||value.rows.length!==record.roster.length)fail('INCOMPLETE_ATTENDANCE','Her malik satırı için ayrı katılım kaydı gerekli.');
    var seen=new Set();
    out.rows=value.rows.map(function(entry){
      keys(entry,['participantId','attendance','vote','dissent'],'Toplantı katılımı');
      var id=text(entry.participantId,'Katılımcı kimliği',160),row=record.roster.find(function(item){return item.id===id;});
      if(!row||seen.has(id))fail('DUPLICATE_ATTENDANCE','Toplantı katılımı malik listesiyle uyuşmuyor.');seen.add(id);
      var result={participantId:id,attendance:enumeration(entry.attendance,['present','absent','unknown'],'Katılım'),vote:enumeration(entry.vote,['yes','no','abstain','unrecorded','ineligible'],'Toplantı oyu'),dissent:text(entry.dissent,'Karşıoy gerekçesi',3000,true)};
      if(result.attendance!=='present'&&result.vote!=='unrecorded')fail('ABSENT_VOTE','Katılımı bulunmayan veya bilinmeyen kişiye oy yazılamaz.');
      if(result.attendance==='present'&&(row.excluded||row.legalVotes===0)&&result.vote!=='ineligible')fail('INELIGIBLE_VOTE','Oy hakkı dışında kalan satır oy dışı olarak kaydedilmeli.');
      if(result.attendance==='present'&&!row.excluded&&row.legalVotes>0&&result.vote==='ineligible')fail('ELIGIBLE_VOTE','Oy dışı kaydı için malik listesinde gerekçeli oy dışı durumu gerekli.');
      return result;
    });
    return out;
  }
  function sumShares(rows) {if(rows.some(function(row){return row.share===null;}))return null;return rows.reduce(function(total,row){return add(total,row.share);},0);}
  function summarize(record) {
    var eligible=onlineRows(record),cast=record.opinions,online={eligible:eligible.length,voted:cast.length,yes:0,no:0,abstain:0,missing:eligible.length-cast.length};
    cast.forEach(function(ballot){online[ballot.choice]++;});online.participation=ratio(online.voted,online.eligible);online.distribution={yes:ratio(online.yes,online.voted),no:ratio(online.no,online.voted),abstain:ratio(online.abstain,online.voted)};
    var meeting=record.meeting,entries=meeting?meeting.rows:[],present=entries.filter(function(entry){return entry.attendance==='present';}),roster=record.roster;
    function participants(list) {return list.map(function(entry){return roster.find(function(row){return row.id===entry.participantId;});});}
    var presentRows=participants(present),votingRows=roster.filter(function(row){return !row.excluded;}),presentVotingRows=presentRows.filter(function(row){return !row.excluded;});
    function voteTotal(choice) {return participants(present.filter(function(entry){return entry.vote===choice;})).reduce(function(total,row){return add(total,row.legalVotes);},0);}
    var m={exists:!!meeting,totalOwners:record.fields.totalOwners,ownersPresent:new Set(presentRows.map(function(row){return row.ownerId;})).size,unitsPresent:presentRows.length,totalVotes:votingRows.reduce(function(total,row){return add(total,row.legalVotes);},0),presentVotes:presentVotingRows.reduce(function(total,row){return add(total,row.legalVotes);},0),yesVotes:voteTotal('yes'),noVotes:voteTotal('no'),abstainVotes:voteTotal('abstain'),unrecordedVotes:voteTotal('unrecorded'),unknownAttendance:entries.filter(function(entry){return entry.attendance==='unknown';}).length,totalShare:record.fields.totalShare,presentShare:sumShares(presentRows),yesShare:sumShares(participants(present.filter(function(entry){return entry.vote==='yes';}))),noShare:sumShares(participants(present.filter(function(entry){return entry.vote==='no';}))),abstainShare:sumShares(participants(present.filter(function(entry){return entry.vote==='abstain';}))),proxyPresent:presentRows.filter(function(row){return row.capacity==='proxy';}).length};
    var recorded=add(add(m.yesVotes,m.noVotes),m.abstainVotes);
    m.ownerAttendance=ratio(m.ownersPresent,m.totalOwners);m.shareAttendance=ratio(m.presentShare,m.totalShare);m.yesOfPresent=ratio(m.yesVotes,m.presentVotes);m.yesShareOfTotal=ratio(m.yesShare,m.totalShare);m.distribution={yes:ratio(m.yesVotes,recorded),no:ratio(m.noVotes,recorded),abstain:ratio(m.abstainVotes,recorded)};
    var assessment=assess(record,m),required=presentRows.length,recordedSignatures=record.signatures.length;
    return freeze({online:online,meeting:m,signatures:{required:required,recorded:recordedSignatures,missing:required-recordedSignatures,completion:ratio(recordedSignatures,required)},assessment:assessment});
  }
  function assess(record,m) {
    var f=record.fields,meeting=record.meeting,reasons=[],ruleIds={ordinary:'KMK30',manager_election:'KMK34',auditor_election:'KMK41',plan_change:'KMK28',useful_improvement:'KMK42',unanimous:'KMK44_45',other:'REVIEW_REQUIRED'};
    var result={status:meeting?'review_required':'not_recorded',outcome:null,meetingQuorumMet:null,decisionThresholdMet:null,reasons:reasons,ruleId:ruleIds[f.decisionType],sourceVersion:SOURCE.version,checkedOn:SOURCE.checkedOn,sourceUrl:SOURCE.sourceUrl,requiresReview:true,canExecute:false,binding:false};
    if(!meeting){reasons.push('Fiilî toplantı ve oylar henüz kaydedilmedi.');return result;}
    if(f.regime!=='single_building')reasons.push('Yapı kapsamı tek bina olarak belirlenmedi.');
    if(!f.rosterReviewed||!f.planReviewed||!f.scopeReviewed)reasons.push('Malik listesi, yönetim planı ve karar kapsamı kontrolleri tamamlanmalı.');
    if(!meeting.procedureReviewed)reasons.push('Çağrı ve toplantı usulü ayrıca kontrol edilmeli.');
    if(f.totalUnits===null||f.totalOwners===null||f.totalShare===null)reasons.push('Toplam bağımsız bölüm, malik ve arsa payı tabanları eksik.');
    if(f.totalUnits!==record.roster.length||f.totalOwners!==record.roster.length||new Set(record.roster.map(function(row){return row.ownerId;})).size!==record.roster.length)reasons.push('Bire bir malik / bağımsız bölüm içeren tam liste gerekli.');
    if(record.roster.length<3)reasons.push('Üçten az bağımsız bölümde oy hakkı tabanı ayrıca incelenmeli.');
    if(record.roster.some(function(row){return row.capacity!=='owner'||row.excluded||row.legalVotes!==1||row.authorityReference||row.representativeId||row.representativeName;}))reasons.push('Vekâlet, ortaklık, özel oy hakkı veya konuya özgü istisna ayrıca incelenmeli.');
    if(sumShares(record.roster)!==f.totalShare||m.presentShare===null||m.yesShare===null)reasons.push('Arsa payları ortak tabanda ve toplamla uyumlu olmalı.');
    if(m.unknownAttendance)reasons.push('Fiilî katılımı bilinmeyen satırlar var.');
    if(m.unrecordedVotes)reasons.push('Katılanların kaydedilmemiş oyları var.');
    if(meeting.rows.some(function(row){return row.vote==='no'&&!row.dissent;}))reasons.push('Ret oyu verenlerin karşıoy gerekçelerinde eksik kayıt var.');
    if(meeting.round==='second'&&(!meeting.firstMeetingOn||dayGap(meeting.firstMeetingOn,meeting.meetingOn)<7||dayGap(meeting.firstMeetingOn,meeting.meetingOn)>15))reasons.push('İkinci toplantı için ilk toplantı tarihi ve 7–15 günlük aralık incelenmeli.');
    if(f.decisionType==='other')reasons.push('Karar konusu için özel nisap incelemesi gerekli.');
    if(meeting.meetingOn>SOURCE.checkedOn)reasons.push('Toplantı tarihi için mevzuat kaynakları yeniden kontrol edilmeli.');
    if(meeting.meetingOn<'2026-05-22')reasons.push('Geçmiş toplantı tarihi için o tarihteki mevzuat ayrıca incelenmeli.');
    if(reasons.length)return result;
    result.status='arithmetic_preview';
    result.meetingQuorumMet=meeting.round==='second'?m.ownersPresent>0:majority(m.ownersPresent,f.totalOwners)&&majority(m.presentShare,f.totalShare);
    var decision=false;
    if(f.decisionType==='ordinary')decision=majority(m.yesVotes,m.presentVotes);
    else if(['manager_election','auditor_election','useful_improvement'].includes(f.decisionType))decision=majority(m.yesVotes,f.totalOwners)&&majority(m.yesShare,f.totalShare);
    else if(f.decisionType==='plan_change')decision=BigInt(m.yesVotes)*5n>=BigInt(f.totalOwners)*4n;
    else if(f.decisionType==='unanimous')decision=m.yesVotes===f.totalOwners;
    result.decisionThresholdMet=decision;
    result.outcome=result.meetingQuorumMet&&decision?'threshold_met':'threshold_not_met';
    return result;
  }
  function coreSnapshot(record) {var out={};CORE_KEYS.forEach(function(key){out[key]=clone(record[key]);});return out;}
  function validateCore(record) {
    keys(record,CORE_KEYS,'Oylama kaydı');
    ['id','tenantId','buildingId','createdBy','updatedBy'].forEach(function(key){if(text(record[key],'Kayıt kimliği / kişi',180)!==record[key])fail('INVALID_RECORD','Kayıt metni biçimi geçersiz.');});
    integer(record.version,'Kayıt sürümü',1);integer(record.revision,'İçerik sürümü',1);enumeration(record.status,Object.keys(STATUSES),'Kayıt durumu');timestamp(record.createdAt);timestamp(record.updatedAt);
    if(record.updatedAt<record.createdAt)fail('CLOCK_ROLLBACK','Kayıt zamanı sırası geçersiz.');
    if(record.parentId!==null&&text(record.parentId,'Önceki öneri',180)!==record.parentId)fail('INVALID_PARENT','Önceki öneri kimliği geçersiz.');
    if(record.sourceVersion!==SOURCE.version)fail('SOURCE_VERSION','Kural kaynak sürümü desteklenmiyor.');
    if(!same(record.fields,normalizeFields(record.fields))||!same(record.roster,normalizeRoster(record.roster)))fail('INVALID_RECORD','Öneri veya malik listesi kayıt biçimi geçersiz.');
    if(record.publishedAt!==null)timestamp(record.publishedAt);if(record.closedAt!==null)timestamp(record.closedAt);
    if(record.publishedAt!==null&&(record.publishedAt<record.createdAt||record.publishedAt>record.updatedAt))fail('INVALID_PUBLICATION','Yayın zamanı geçersiz.');
    if(record.closedAt!==null&&(record.publishedAt===null||record.closedAt<record.publishedAt||record.closedAt>record.updatedAt))fail('INVALID_CLOSURE','Kapanış zamanı geçersiz.');
    if(record.status==='draft'?(record.publishedAt!==null||record.closedAt!==null):record.publishedAt===null)fail('INVALID_STAGE','Yayın aşaması tutarsız.');
    if(record.status==='open'&&record.closedAt!==null)fail('INVALID_STAGE','Açık oylamanın kapanış zamanı olamaz.');
    if(!['draft','open'].includes(record.status)&&record.closedAt===null)fail('INVALID_STAGE','Kapanış kaydı eksik.');
    if(!Array.isArray(record.opinions)||!Array.isArray(record.opinionHistory)||!Array.isArray(record.signatures))fail('INVALID_COLLECTION','Oy veya imza kayıtları eksik.');
    var eligible=onlineRows(record),opinionIds=new Set(),lastOpinions=new Map();
    record.opinionHistory.forEach(function(entry){
      keys(entry,['participantId','choice','previousChoice','at','actorMemberId'],'Görüş geçmişi');
      var row=eligible.find(function(item){return item.id===entry.participantId;});
      if(!row||row.memberId!==entry.actorMemberId)fail('INVALID_BALLOT','Görüş geçmişinin üyelik yetkisi uyuşmuyor.');
      enumeration(entry.choice,Object.keys(CHOICES),'Görüş');if(entry.previousChoice!==null)enumeration(entry.previousChoice,Object.keys(CHOICES),'Önceki görüş');timestamp(entry.at);
      if(entry.previousChoice!==(lastOpinions.has(entry.participantId)?lastOpinions.get(entry.participantId).choice:null))fail('INVALID_BALLOT_HISTORY','Görüş değişiklik sırası geçersiz.');
      if(!record.publishedAt||entry.at<record.publishedAt||entry.at>record.updatedAt||(record.closedAt&&entry.at>record.closedAt))fail('INVALID_BALLOT_TIME','Görüş zamanı oylama aralığında olmalı.');
      lastOpinions.set(entry.participantId,entry);
    });
    record.opinions.forEach(function(ballot){
      keys(ballot,['participantId','memberId','choice','castAt','revision'],'Görüş oyu');var row=eligible.find(function(item){return item.id===ballot.participantId;}),last=lastOpinions.get(ballot.participantId);
      if(!row||row.memberId!==ballot.memberId||opinionIds.has(ballot.participantId)||!last||last.choice!==ballot.choice||last.at!==ballot.castAt||ballot.revision!==record.revision)fail('INVALID_BALLOT','Görüş oyu ve son değişiklik kaydı uyuşmuyor.');
      opinionIds.add(ballot.participantId);enumeration(ballot.choice,Object.keys(CHOICES),'Görüş');timestamp(ballot.castAt);
    });
    if(opinionIds.size!==lastOpinions.size)fail('INVALID_BALLOT_HISTORY','Son görüş kayıtları eksik.');
    if(record.status==='draft'&&(record.opinions.length||record.opinionHistory.length))fail('INVALID_STAGE','Taslakta oy bulunamaz.');
    if(record.meeting!==null){
      keys(record.meeting,['meetingOn','round','firstMeetingOn','venue','reference','procedureReviewed','actualMeetingConfirmed','rows','recordedAt','recordedBy'],'Toplantı kaydı');
      var input=clone(record.meeting);delete input.recordedAt;delete input.recordedBy;
      if(!same(input,normalizeMeeting(input,record)))fail('INVALID_MEETING','Toplantı kaydı biçimi geçersiz.');timestamp(record.meeting.recordedAt);text(record.meeting.recordedBy,'Toplantıyı kaydeden',120);
      if(!record.closedAt||record.meeting.recordedAt<record.closedAt||record.meeting.recordedAt>record.updatedAt||record.meeting.meetingOn>today(record.meeting.recordedAt))fail('INVALID_MEETING_TIME','Toplantı veya kayıt tarihi geçersiz.');
    }
    if(['draft','open','closed'].includes(record.status)!==(record.meeting===null))fail('INVALID_STAGE','Toplantı aşaması tutarsız.');
    if(record.minutes!==null){
      var minutes=record.minutes;keys(minutes,['id','number','finalizedAt','finalizedBy','proposalRevision','proposalVersion','decisionText','snapshot','canExecute','signaturesNotVerified'],'Tutanak');
      text(minutes.id,'Tutanak kimliği',180);text(minutes.number,'Tutanak kayıt numarası',180);timestamp(minutes.finalizedAt);text(minutes.finalizedBy,'Tutanağı kaydeden',120);text(minutes.decisionText,'Kaydedilen toplantı sonucu',12000);
      if(!record.meeting||minutes.proposalRevision!==record.revision||!Number.isSafeInteger(minutes.proposalVersion)||minutes.proposalVersion>=record.version||minutes.canExecute!==false||minutes.signaturesNotVerified!==true)fail('INVALID_MINUTES','Tutanak sürümü veya niteliği tutarsız.');
      keys(minutes.snapshot,['fields','roster','meeting','onlineSummary','assessment','sourceMetadata'],'Tutanak görüntüsü');
      if(!same(minutes.snapshot.fields,record.fields)||!same(minutes.snapshot.roster,record.roster)||!same(minutes.snapshot.meeting,record.meeting)||!same(minutes.snapshot.sourceMetadata,SOURCE))fail('INVALID_MINUTES_SNAPSHOT','Tutanak sabit içerikle uyuşmuyor.');
      if(minutes.finalizedAt<record.meeting.recordedAt||minutes.finalizedAt>record.updatedAt)fail('INVALID_MINUTES_TIME','Tutanak kayıt zamanı geçersiz.');
      var s=summarize(record);
      if(!same(minutes.snapshot.onlineSummary,s.online)||!same(minutes.snapshot.assessment,s.assessment))fail('INVALID_MINUTES_TOTAL','Tutanak sayımları kayıtlarla uyuşmuyor.');
    }
    if(['minuted','signed_copy_recorded','book_reference_recorded'].includes(record.status)!==(record.minutes!==null))fail('INVALID_STAGE','Tutanak aşaması tutarsız.');
    var signed=new Set(),presentIds=record.meeting?record.meeting.rows.filter(function(row){return row.attendance==='present';}).map(function(row){return row.participantId;}):[];
    record.signatures.forEach(function(signature){
      keys(signature,['participantId','reference','signedOn','recordedAt','recordedBy','evidenceOnly'],'İmza referansı');
      if(!record.minutes||!presentIds.includes(signature.participantId)||signed.has(signature.participantId)||signature.evidenceOnly!==true)fail('INVALID_SIGNATURE','İmza referansı katılım veya kayıt aşamasıyla uyuşmuyor.');signed.add(signature.participantId);
      text(signature.reference,'İmzalı nüsha referansı',500);date(signature.signedOn,'İmza tarihi');timestamp(signature.recordedAt);text(signature.recordedBy,'İmzayı kaydeden',120);
      if(signature.signedOn<record.meeting.meetingOn||signature.signedOn>today(signature.recordedAt)||signature.recordedAt<record.minutes.finalizedAt||signature.recordedAt>record.updatedAt)fail('INVALID_SIGNATURE_TIME','İmza veya kayıt tarihi geçersiz.');
    });
    var allSigned=presentIds.length>0&&signed.size===presentIds.length;
    if(['signed_copy_recorded','book_reference_recorded'].includes(record.status)!==allSigned)fail('INVALID_STAGE','İmza tamamlanma aşaması tutarsız.');
    if(record.bookReference!==null){
      var book=record.bookReference;keys(book,['bookNumber','pageNumber','decisionNumber','entryOn','reference','recordedAt','recordedBy','evidenceOnly'],'Defter referansı');
      ['bookNumber','pageNumber','decisionNumber','recordedBy'].forEach(function(field){text(book[field],'Defter kaydı',180);});text(book.reference,'Defter referansı',500,true);date(book.entryOn,'Deftere işleme tarihi');timestamp(book.recordedAt);
      if(!allSigned||book.evidenceOnly!==true||book.recordedAt>record.updatedAt||book.entryOn>today(book.recordedAt)||record.signatures.some(function(signature){return book.entryOn<signature.signedOn||book.recordedAt<signature.recordedAt;}))fail('INVALID_BOOK','Defter referansı imza kayıtları ve tarihlerle uyuşmuyor.');
    }
    if((record.status==='book_reference_recorded')!==(record.bookReference!==null))fail('INVALID_STAGE','Defter aşaması tutarsız.');
    summarize(record);
  }
  function validateStore(store) {
    keys(store,['version','revision','proposals'],'Oylama deposu');if(store.version!==VERSION)fail('STORE_VERSION','Oylama kayıt sürümü desteklenmiyor.');integer(store.revision,'Depo sürümü',0);
    if(!Array.isArray(store.proposals)||store.proposals.length>1000)fail('INVALID_STORE','Oylama listesi geçersiz.');var ids=new Map();
    store.proposals.forEach(function(record){
      keys(record,CORE_KEYS.concat(['history']),'Öneri');var core={};CORE_KEYS.forEach(function(key){core[key]=record[key];});validateCore(core);
      if(ids.has(record.id))fail('DUPLICATE_RECORD','Öneri kimlikleri benzersiz olmalı.');
      if(record.parentId!==null){var parent=ids.get(record.parentId);if(!parent||!inScope(parent,record)||record.revision<=parent.revision)fail('INVALID_PARENT','Yeni içerik önceki öneriye aynı bina kapsamında bağlanmalı.');}
      ids.set(record.id,record);
      if(!Array.isArray(record.history)||record.history.length!==record.version-1)fail('INVALID_HISTORY','Kayıt sürümü ve geçmiş uzunluğu uyuşmuyor.');
      record.history.forEach(function(entry,index){
        keys(entry,['action','version','at','actorName','actorRole','snapshot'],'İşlem geçmişi');enumeration(entry.action,TYPES.filter(function(type){return !['proposal.create','proposal.clone'].includes(type);}), 'Geçmiş işlem');timestamp(entry.at);text(entry.actorName,'İşlemi yapan',120);enumeration(entry.actorRole,ROLES,'İşlem rolü');
        var allowedRoles=entry.action==='proposal.edit'?['admin','advisor']:entry.action==='opinion.cast'?['resident']:['admin'];
        if(!allowedRoles.includes(entry.actorRole))fail('INVALID_HISTORY_ROLE','Geçmiş işlemin hesap rolü uygun değil.');
        if(entry.version!==index+1||entry.snapshot.version!==entry.version||entry.snapshot.id!==record.id||!inScope(entry.snapshot,record)||entry.at<entry.snapshot.updatedAt||entry.at>record.updatedAt)fail('INVALID_HISTORY','İşlem geçmişi kimlik, sürüm veya zaman bilgisi geçersiz.');validateCore(entry.snapshot);
      });
      var publication=record.history.find(function(entry){return entry.action==='proposal.publish';});
      if(record.status!=='draft'&&(!publication||publication.at!==record.publishedAt||!same(publication.snapshot.fields,record.fields)||!same(publication.snapshot.roster,record.roster)||publication.snapshot.revision!==record.revision))fail('FROZEN_CONTENT_MISMATCH','Yayımlanan metin, malik listesi veya içerik sürümü değişmiş.');
    });return true;
  }
  function requireWrite(ctx,type) {
    var roles=['proposal.create','proposal.edit','proposal.clone'].includes(type)?['admin','advisor']:type==='opinion.cast'?['resident']:['admin'];
    if(!roles.includes(ctx.role))fail('ROLE_FORBIDDEN','Bu işlemi yapmaya uygun hesap rolü gerekli.');
    if(!plans.hasFeature(ctx.planCode,FEATURE,ctx.planVersion))fail('PLAN_FORBIDDEN','Oylama ve tutanak hazırlığı güncel Pro / Premium kapsamındadır.');
  }
  function createEmpty() {return freeze({version:VERSION,revision:0,proposals:[]});}
  function apply(store,input,command,options) {
    validateStore(store);var ctx=context(input);if(!object(command)||!TYPES.includes(command.type))fail('UNKNOWN_COMMAND','Oylama işlemi tanınmıyor.');requireWrite(ctx,command.type);
    var allowed={
      'proposal.create':['fields','roster'],'proposal.edit':['fields','roster'],'proposal.publish':['acknowledgeFrozen'],'proposal.close':[],'proposal.clone':[],
      'opinion.cast':['choice'],'meeting.record':['meeting'],'minutes.finalize':['decisionText','acknowledgeRecordedResult'],
      'signature.record':['participantId','reference','signedOn','acknowledgeEvidenceOnly'],'book.record':['bookNumber','pageNumber','decisionNumber','entryOn','reference','acknowledgeEvidenceOnly']
    };
    keys(command,['type','id','version','expectedRevision'].concat(allowed[command.type]),'İşlem');
    if(command.expectedRevision!==undefined&&command.expectedRevision!==store.revision)fail('STALE_STORE','Oylama kayıtları başka bir işlemde değişti.');
    var now=timestamp(options&&options.now?options.now:new Date().toISOString()),next=clone(store),record=null,before=null;
    if(command.type!=='proposal.create'){
      record=next.proposals.find(function(item){return item.id===command.id&&inScope(item,ctx);});if(!record)fail('SCOPE_MISMATCH','Öneri bu bina kapsamında bulunamadı.');
      if(command.version!==record.version)fail('STALE_RECORD','Öneri değişti. Güncel kaydı yükleyin.');if(now<record.updatedAt)fail('CLOCK_ROLLBACK','İşlem zamanı mevcut kayıttan önce olamaz.');before=coreSnapshot(record);
    }
    if(command.type==='proposal.create'||command.type==='proposal.clone'){
      var parent=record;
      if(parent&&parent.status==='draft')fail('DRAFT_CLONE','Hazırlık taslağı düzenlenebilir; yeni sürüm için önceki oylama yayımlanmış olmalı.');
      record={id:'decision-'+cryptoApi.randomUUID(),tenantId:ctx.tenantId,buildingId:ctx.buildingId,version:1,revision:parent?inc(parent.revision):1,status:'draft',fields:parent?clone(parent.fields):normalizeFields(command.fields),roster:parent?clone(parent.roster):normalizeRoster(command.roster||[]),opinions:[],opinionHistory:[],meeting:null,minutes:null,signatures:[],bookReference:null,history:[],createdAt:now,createdBy:ctx.actorName,updatedAt:now,updatedBy:ctx.actorName,parentId:parent?parent.id:null,sourceVersion:SOURCE.version,publishedAt:null,closedAt:null};
      next.proposals.push(record);before=null;
    } else if(command.type==='proposal.edit'){
      if(record.status!=='draft')fail('FROZEN_PROPOSAL','Yayımlanan metin ve malik listesi sabittir. Değişiklik için yeni taslak oluşturun.');
      record.fields=normalizeFields(command.fields);record.roster=normalizeRoster(command.roster||[]);record.revision=inc(record.revision);
    } else if(command.type==='proposal.publish'){
      if(record.status!=='draft')fail('INVALID_STAGE','Yalnız hazırlık taslağı oylamaya açılabilir.');
      if(command.acknowledgeFrozen!==true)fail('FREEZE_CONFIRMATION_REQUIRED','Öneri metni ve katılımcı listesini sabitlemeyi onaylayın.');
      if(!record.fields.description||!record.roster.length||!record.fields.rosterReviewed)fail('PUBLISH_INCOMPLETE','Öneri metni, katılımcılar ve dayanaklı malik listesi kontrolü gerekli.');
      record.status='open';record.publishedAt=now;
    } else if(command.type==='proposal.close'){
      if(record.status!=='open')fail('INVALID_STAGE','Yalnız açık görüş oylaması kapatılabilir.');record.status='closed';record.closedAt=now;
    } else if(command.type==='opinion.cast'){
      if(record.status!=='open')fail('VOTING_CLOSED','Görüş oylaması açık değil.');
      var row=onlineRows(record).find(function(item){return item.memberId===ctx.memberId;});if(!row)fail('VOTER_NOT_ELIGIBLE','Bu öneride hesabınıza bağlı doğrulanmış bir doğrudan oy kaydı bulunmuyor.');
      var choice=enumeration(command.choice,Object.keys(CHOICES),'Görüş'),previous=record.opinions.find(function(ballot){return ballot.participantId===row.id;});
      if(previous&&previous.choice===choice)fail('UNCHANGED_VOTE','Bu görüş zaten kaydedilmiş.');
      record.opinionHistory.push({participantId:row.id,choice:choice,previousChoice:previous?previous.choice:null,at:now,actorMemberId:ctx.memberId});
      var ballot={participantId:row.id,memberId:ctx.memberId,choice:choice,castAt:now,revision:record.revision};if(previous)record.opinions[record.opinions.indexOf(previous)]=ballot;else record.opinions.push(ballot);
    } else if(command.type==='meeting.record'){
      if(!['closed','meeting_recorded'].includes(record.status))fail('INVALID_STAGE','Gerçek toplantı kaydı için görüş oylamasını kapatın; tutanak sabitlendikten sonra yeni sürüm gerekir.');
      record.meeting=Object.assign(normalizeMeeting(command.meeting,record),{recordedAt:now,recordedBy:ctx.actorName});
      if(record.meeting.meetingOn>today(now))fail('FUTURE_MEETING','Gelecekteki toplantı gerçekleşmiş olarak kaydedilemez.');record.status='meeting_recorded';
    } else if(command.type==='minutes.finalize'){
      if(record.status!=='meeting_recorded')fail('INVALID_STAGE','Tutanak için gerçek toplantı kaydı gerekli.');
      if(command.acknowledgeRecordedResult!==true)fail('MINUTES_CONFIRMATION_REQUIRED','Tutanağın girilen gerçek toplantı kaydını yansıttığını onaylayın.');
      if(record.meeting.rows.some(function(row){return row.attendance==='unknown';}))fail('ATTENDANCE_UNKNOWN','Tutanaktan önce fiilî katılımı bilinmeyen satırları tamamlayın.');
      var sum=summarize(record);
      record.minutes={id:'minutes-'+cryptoApi.randomUUID(),number:'TUT-'+record.id.slice(-8).toUpperCase(),finalizedAt:now,finalizedBy:ctx.actorName,proposalRevision:record.revision,proposalVersion:record.version,decisionText:text(command.decisionText,'Kaydedilen toplantı sonucu',12000),snapshot:{fields:clone(record.fields),roster:clone(record.roster),meeting:clone(record.meeting),onlineSummary:clone(sum.online),assessment:clone(sum.assessment),sourceMetadata:clone(SOURCE)},canExecute:false,signaturesNotVerified:true};record.status='minuted';
    } else if(command.type==='signature.record'){
      if(!['minuted','signed_copy_recorded'].includes(record.status))fail('INVALID_STAGE','İmza referansı için sabit tutanak gerekli.');
      if(command.acknowledgeEvidenceOnly!==true)fail('EVIDENCE_CONFIRMATION_REQUIRED','Fiziksel imza referansı kaydettiğinizi onaylayın.');
      var id=text(command.participantId,'Katılımcı kimliği',160),attendee=record.meeting.rows.find(function(row){return row.participantId===id&&row.attendance==='present';});
      if(!attendee)fail('SIGNER_NOT_PRESENT','Yalnız fiilen katılmış malik / temsilci için imza referansı kaydedilebilir.');
      if(record.signatures.some(function(signature){return signature.participantId===id;}))fail('DUPLICATE_SIGNATURE','Bu katılım satırının imza referansı zaten var. Değişiklik için yeni kayıt sürümü oluşturun.');
      var signedOn=date(command.signedOn,'İmza tarihi');if(signedOn<record.meeting.meetingOn||signedOn>today(now))fail('INVALID_SIGNATURE_TIME','İmza tarihi toplantıdan önce veya gelecekte olamaz.');
      record.signatures.push({participantId:id,reference:text(command.reference,'İmzalı nüsha referansı',500),signedOn:signedOn,recordedAt:now,recordedBy:ctx.actorName,evidenceOnly:true});
      if(record.signatures.length===record.meeting.rows.filter(function(row){return row.attendance==='present';}).length)record.status='signed_copy_recorded';
    } else if(command.type==='book.record'){
      if(record.status!=='signed_copy_recorded')fail('SIGNATURES_INCOMPLETE','Defter referansı için katılanların imza referanslarını tamamlayın.');
      if(command.acknowledgeEvidenceOnly!==true)fail('EVIDENCE_CONFIRMATION_REQUIRED','Fiziksel defter referansı kaydettiğinizi onaylayın.');
      record.bookReference={bookNumber:text(command.bookNumber,'Defter numarası',180),pageNumber:text(command.pageNumber,'Sayfa numarası',180),decisionNumber:text(command.decisionNumber,'Karar numarası',180),entryOn:date(command.entryOn,'Deftere işleme tarihi'),reference:text(command.reference,'Defter referansı',500,true),recordedAt:now,recordedBy:ctx.actorName,evidenceOnly:true};record.status='book_reference_recorded';
    }
    if(before){record.history.push({action:command.type,version:before.version,at:now,actorName:ctx.actorName,actorRole:ctx.role,snapshot:before});record.version=inc(record.version);record.updatedAt=now;record.updatedBy=ctx.actorName;}
    next.revision=inc(next.revision);validateStore(next);return freeze(next);
  }
  function select(store,input) {
    validateStore(store);var ctx=context(input);
    return freeze(store.proposals.filter(function(record){return inScope(record,ctx)&&(ctx.role!=='resident'||(record.status!=='draft'&&onlineRows(record).some(function(row){return row.memberId===ctx.memberId;})));}).map(function(record){
      if(ctx.role!=='resident')return clone(record);
      var row=onlineRows(record).find(function(item){return item.memberId===ctx.memberId;}),vote=record.opinions.find(function(ballot){return ballot.participantId===row.id;});
      return {id:record.id,version:record.version,revision:record.revision,status:record.status,fields:{title:record.fields.title,description:record.fields.description,decisionType:record.fields.decisionType},summary:clone(summarize(record)),own:{participantId:row.id,unit:row.unit,name:row.name,choice:vote?vote.choice:null,eligible:true},meeting:record.meeting?{meetingOn:record.meeting.meetingOn,round:record.meeting.round}:null,minutes:record.minutes?{number:record.minutes.number,finalizedAt:record.minutes.finalizedAt,decisionText:record.minutes.decisionText}:null,createdAt:record.createdAt,updatedAt:record.updatedAt};
    }));
  }
  function read(storage) {var raw=storage.getItem(KEY),store=raw===null?createEmpty():JSON.parse(raw);validateStore(store);return freeze({store:store,raw:raw});}
  function save(storage,snapshot,input,command,options) {
    if(!object(snapshot)||!Object.hasOwn(snapshot,'raw'))fail('SNAPSHOT_REQUIRED','Oylama deposu önce okunmalı.');var raw=storage.getItem(KEY);
    if(raw!==snapshot.raw)fail('STALE_STORE','Oylama başka bir sekmede değişti. Formunuz korundu; güncel kayıtları yükleyin.');
    if(raw!==null){var current=JSON.parse(raw);validateStore(current);if(!same(current,snapshot.store))fail('SNAPSHOT_MISMATCH','Oylama kayıt görüntüsü depoyla uyuşmuyor.');}else if(!same(snapshot.store,createEmpty()))fail('SNAPSHOT_MISMATCH','Başlangıç oylama deposu boş olmalı.');
    var next=apply(snapshot.store,input,command,options),serialized=JSON.stringify(next);storage.setItem(KEY,serialized);return freeze({store:next,raw:serialized});
  }
  return freeze({VERSION:VERSION,STORAGE_KEY:KEY,DECISION_TYPES:DECISION_TYPES,REGIMES:REGIMES,STATUSES:STATUSES,CHOICES:CHOICES,eligibleRows:onlineRows,createEmpty:createEmpty,validateStore:validateStore,normalizeFields:normalizeFields,normalizeRoster:normalizeRoster,apply:apply,read:read,save:save,select:select,summarize:summarize,getRuleMetadata:function(){return freeze(clone(SOURCE));}});
});
