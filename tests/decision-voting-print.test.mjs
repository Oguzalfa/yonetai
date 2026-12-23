import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const require=createRequire(import.meta.url),D=require('../decision-voting.js');
const context={YonetirDecisionVoting:D};
vm.runInNewContext(readFileSync(new URL('../decision-voting-print.js',import.meta.url),'utf8'),context);
const Print=context.YonetirDecisionVotingPrint;
const NOW='2026-12-24T12:00:00.000Z';
const ADMIN={tenantId:'demo-yonetir',buildingId:'cinar-park',role:'admin',actorName:'QA Yönetici',planCode:'PLUS',planVersion:'2026-12-10.2'};
const RESIDENT={...ADMIN,role:'resident',actorName:'QA Kabul Maliki',memberId:'demo-resident-elif-kaya'};
function roster(){return ['QA Kabul Maliki','QA Ret Maliki','QA Çekimser Malik','QA Diğer Malik'].map((name,i)=>({id:'p'+i,ownerId:'o'+i,name,unit:'QA-'+i,share:25,memberId:i===0?RESIDENT.memberId:'',capacity:'owner',legalVotes:1,excluded:false,exclusionReason:'',representativeId:'',representativeName:'',authorityReference:''}));}
function fields(changes={}){return {title:'QA bakım önerisi',description:'Yalnız görüşülmek üzere bakım teklifi.',decisionType:'ordinary',regime:'single_building',managementPlanReference:'QA plan ref',rosterReference:'QA malik ref',totalUnits:4,totalOwners:4,totalShare:100,rosterReviewed:true,planReviewed:true,scopeReviewed:true,source:null,...changes};}
function apply(s,type,extra={},ctx=ADMIN){const r=s.proposals[0];return D.apply(s,ctx,{type,id:r?.id,version:r?.version,...extra},{now:NOW});}
function fixture(options={}){
  const people=options.roster||roster();
  let s=apply(D.createEmpty(),'proposal.create',{fields:fields(options.fields),roster:people});
  if(options.draft)return s;
  s=apply(s,'proposal.publish',{acknowledgeFrozen:true});
  if(options.online)s=apply(s,'opinion.cast',{choice:'yes'},RESIDENT);
  s=apply(s,'proposal.close');
  const rows=options.rows||people.map((p,i)=>({participantId:p.id,attendance:'present',vote:['yes','no','abstain','yes'][i],dissent:i===1?'Maliyet yüksek bulundu.':''}));
  s=apply(s,'meeting.record',{meeting:{meetingOn:'2026-12-24',round:'first',firstMeetingOn:null,venue:'QA toplantı yeri',reference:'QA toplantı kaydı',procedureReviewed:true,actualMeetingConfirmed:true,rows}});
  return apply(s,'minutes.finalize',{decisionText:options.decisionText||'Toplantıdaki oylar ve gerekçeler kayda geçirildi.',acknowledgeRecordedResult:true});
}
function render(s,summary,options){const r=s.proposals[0];return Print.render(r,summary||D.summarize(r),options||{buildingName:'QA örnek bina'});}
function section(html,start,end){const first=html.indexOf(start);assert.notEqual(first,-1);const last=html.indexOf(end,first+start.length);assert.notEqual(last,-1);return html.slice(first,last);}

test('saved minutes recompute formal totals from the frozen meeting instead of a stale caller summary',()=>{
  const s=fixture({online:true}),r=s.proposals[0],incorrect=structuredClone(D.summarize(r));
  incorrect.meeting.yesVotes=999;incorrect.meeting.noVotes=999;incorrect.meeting.yesOfPresent={numerator:999,denominator:999,percent:100};
  incorrect.assessment.outcome='threshold_met';incorrect.online.yes=888;
  const output=render(s,incorrect),main=section(output.html,'3. Katılım ve çoğunluk incelemesi','4. Hazirun ve toplantı oy çizelgesi');
  assert.equal(output.draft,false);assert.match(main,/2 \/ 1 \/ 1/);assert.match(main,/%50 \(2 \/ 4\)/);
  assert.equal(output.html.includes('999'),false);assert.equal(output.html.includes('888'),false);
  assert.match(output.html,/KAYDEDİLEN TOPLANTI TUTANAĞI/);
});

test('online opinion appendix and actual meeting votes keep distinct counts and denominators',()=>{
  const s=fixture({online:true}),html=render(s).html;
  const actual=section(html,'3. Katılım ve çoğunluk incelemesi','4. Hazirun ve toplantı oy çizelgesi');
  const online=html.slice(html.indexOf('Ek · Uygulama görüş oylaması'));
  assert.match(actual,/2 \/ 1 \/ 1/);assert.match(actual,/%50 \(2 \/ 4\)/);assert.match(actual,/%50 \(50 \/ 100\)/);
  assert.match(online,/Oy kullanabilen hesap<\/td><td>1<\/td>/);assert.match(online,/Kabul<\/td><td>1 · %100 \(1 \/ 1\)/);
  assert.match(online,/Toplantı oy çizelgesi ve imza yerine geçmez/);
});

test('each missing dissent is named and unrecorded votes remain visibly unrecorded',()=>{
  const people=roster(),rows=people.map((p,i)=>({participantId:p.id,attendance:'present',vote:['yes','no','abstain','unrecorded'][i],dissent:''}));
  const html=render(fixture({rows})).html,dissent=section(html,'5. Karşı oy ve çekimserlik açıklamaları','6. Karar metni imzaları');
  assert.ok(dissent.includes('QA Ret Maliki'));assert.match(dissent,/Karşıoy gerekçesi kaydedilmedi/i);
  const attendance=section(html,'4. Hazirun ve toplantı oy çizelgesi','5. Karşı oy ve çekimserlik açıklamaları');
  assert.match(attendance,/Çekimser/);assert.match(attendance,/Kaydedilmedi/);
  assert.match(html,/Kaydedilmemiş oy \/ belirsiz katılım<\/td><td>1 \/ 0/);assert.match(html,/Yeter sayı incelemesi gerekli/);
});

test('signature rows represent actual attendees only, including the zero-attendee meeting',()=>{
  const people=roster(),rows=people.map((p,i)=>({participantId:p.id,attendance:i===0?'present':'absent',vote:i===0?'abstain':'unrecorded',dissent:''}));
  const html=render(fixture({rows})).html,signatures=section(html,'6. Karar metni imzaları','7. İmzalı nüsha ve karar defteri referansları');
  assert.ok(signatures.includes('QA Kabul Maliki'));for(const name of ['QA Ret Maliki','QA Çekimser Malik','QA Diğer Malik'])assert.equal(signatures.includes(name),false);
  const none=rows.map(row=>({...row,attendance:'absent',vote:'unrecorded'}));
  const empty=section(render(fixture({rows:none})).html,'6. Karar metni imzaları','7. İmzalı nüsha ve karar defteri referansları');
  for(const person of people)assert.equal(empty.includes(person.name),false);
  assert.equal(empty.includes('class="signature-space"'),false);assert.match(empty,/katıl|katılım/i);
});

test('proxy signer identity and authority references appear in attendance and signature sections',()=>{
  const people=roster();people[1]={...people[1],capacity:'proxy',representativeId:'rep-qa',representativeName:'QA Yetkili Vekil',authorityReference:'QA Vekâlet 24/12'};
  const html=render(fixture({roster:people})).html;
  const attendance=section(html,'4. Hazirun ve toplantı oy çizelgesi','5. Karşı oy ve çekimserlik açıklamaları');
  const signatures=section(html,'6. Karar metni imzaları','7. İmzalı nüsha ve karar defteri referansları');
  for(const part of [attendance,signatures]){assert.ok(part.includes('QA Yetkili Vekil'));assert.ok(part.includes('QA Vekâlet 24/12'));}
  assert.match(html,/Yeter sayı incelemesi gerekli/);assert.match(html,/uygulama yetkisini doğrulamaz/);
});

test('all user text is escaped and the standalone artifact contains no active scripts, forms or network assets',()=>{
  const attack='<img src=x onerror="alert(1)"><script>alert(2)</script>&\'"';
  const people=roster();people[0].name=attack;people[1].capacity='proxy';people[1].representativeName=attack;people[1].authorityReference=attack;
  const s=fixture({roster:people,fields:{title:attack,description:attack,managementPlanReference:attack,rosterReference:attack},decisionText:attack});
  const output=render(s,undefined,{buildingName:attack}),html=output.html;
  assert.match(html,/&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);assert.match(html,/&lt;script&gt;alert\(2\)&lt;\/script&gt;/);
  assert.equal(/<script\b|<img\b|<form\b|<iframe\b|<link\b/i.test(html),false);
  assert.match(html,/default-src 'none'/);assert.match(html,/@page\{size:A4 portrait/);
});

test('rendering draft or signed records leaves every state byte unchanged and rejects resident-only projection',()=>{
  const draft=fixture({draft:true}),draftBytes=JSON.stringify(draft);assert.equal(render(draft).draft,true);assert.equal(JSON.stringify(draft),draftBytes);
  let s=fixture();for(const p of s.proposals[0].roster)s=apply(s,'signature.record',{participantId:p.id,reference:'QA imzalı nüsha '+p.id,signedOn:'2026-12-24',acknowledgeEvidenceOnly:true});
  const before=JSON.stringify(s),output=render(s);assert.equal(JSON.stringify(s),before);
  assert.equal(s.proposals[0].bookReference,null);assert.equal(s.proposals[0].minutes.canExecute,false);assert.match(output.html,/noter tasdiki veya imza doğrulaması yapmaz/);
  const signatureTable=section(output.html,'6. Karar metni imzaları','7. İmzalı nüsha ve karar defteri referansları');assert.equal((signatureTable.match(/class="signature-space"/g)||[]).length,4);
  const publicRecord=D.select(s,RESIDENT)[0];assert.throws(()=>Print.render(publicRecord,publicRecord.summary));
});
