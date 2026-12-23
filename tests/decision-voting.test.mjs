import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const D=require('../decision-voting.js');
const NOW='2026-12-24T12:00:00.000Z';
const ADMIN={tenantId:'demo-yonetir',buildingId:'cinar-park',role:'admin',actorName:'QA Yönetici',planCode:'PLUS',planVersion:'2026-12-10.2'};
const RESIDENT={...ADMIN,role:'resident',actorName:'QA Malik 1',memberId:'demo-resident-elif-kaya'};
function roster(n=4,changes={}) {
  return Array.from({length:n},(_,i)=>({id:'p'+(i+1),ownerId:'owner'+(i+1),name:'QA Malik '+(i+1),unit:'QA-'+(i+1),share:100/n,memberId:i===0?RESIDENT.memberId:'member-'+(i+1),capacity:'owner',legalVotes:1,excluded:false,exclusionReason:'',representativeId:'',representativeName:'',authorityReference:'',...changes}));
}
function fields(changes={}) {return {title:'QA ortak alan bakım önerisi',description:'Gündemdeki bakım teklifinin görüşülmesi.',decisionType:'ordinary',regime:'single_building',managementPlanReference:'QA plan özel referansı',rosterReference:'QA malik özel listesi',totalUnits:4,totalOwners:4,totalShare:100,rosterReviewed:true,planReviewed:true,scopeReviewed:true,source:{type:'annual',id:'annual-qa',title:'QA kaynak işi',version:1},...changes};}
function current(store) {return store.proposals.at(-1);}
function command(store,type,extra={},ctx=ADMIN,now=NOW) {const item=current(store);return D.apply(store,ctx,{type,id:item.id,version:item.version,...extra},{now});}
function draft(changes={},rows=roster(),ctx=ADMIN) {return D.apply(D.createEmpty(),ctx,{type:'proposal.create',fields:fields(changes),roster:rows},{now:NOW});}
function closed(changes={},rows=roster()) {let s=draft(changes,rows);s=command(s,'proposal.publish',{acknowledgeFrozen:true});return command(s,'proposal.close');}
function meeting(rows,votes=['yes','yes','yes','no'],changes={}) {
  return {meetingOn:'2026-12-24',round:'first',firstMeetingOn:null,venue:'QA toplantı yeri',reference:'QA gerçek toplantı dayanağı',procedureReviewed:true,actualMeetingConfirmed:true,rows:rows.map((r,i)=>({participantId:r.id,attendance:'present',vote:votes[i]||'unrecorded',dissent:votes[i]==='no'?'QA karşıoy gerekçesi':''})),...changes};
}
function recorded(changes={},rows=roster(),votes,meetingChanges={}) {let s=closed(changes,rows);return command(s,'meeting.record',{meeting:meeting(rows,votes,meetingChanges)});}
function minutes(store=recorded()) {return command(store,'minutes.finalize',{decisionText:'Fiilî toplantının kaydedilen sonucu.',acknowledgeRecordedResult:true});}
function memory(initial) {let value=initial===undefined?null:initial;return {getItem(){return value;},setItem(k,next){if(this.fail)throw Object.assign(new Error('Full'),{name:'QuotaExceededError'});value=next;},get value(){return value;},fail:false};}
function expectCode(fn,code) {assert.throws(fn,error=>error.code===code);}

test('empty store has no invented proposal, building roster, vote or signature',()=>{
  assert.deepEqual(D.createEmpty(),{version:1,revision:0,proposals:[]});
  const read=D.read(memory());assert.equal(read.raw,null);assert.equal(D.validateStore(read.store),true);
  assert.equal(JSON.stringify(read).includes('Arslan'),false);assert.equal(Object.isFrozen(read.store),true);
  assert.ok(D.getRuleMetadata().articles.includes('28'));assert.equal(D.getRuleMetadata().binding,false);
});

test('normalization preserves incomplete drafts and rejects invalid types, duplicates and unreviewed claims',()=>{
  const f=D.normalizeFields({title:' Yeni öneri '});assert.equal(f.title,'Yeni öneri');assert.equal(f.totalOwners,null);assert.equal(f.regime,'unconfirmed');
  for(const value of [0,-1,1.2,'4',true,NaN,Infinity])assert.throws(()=>D.normalizeFields({title:'Öneri',totalOwners:value}));
  assert.throws(()=>D.normalizeFields({title:'Öneri',decisionType:'__proto__'}));
  expectCode(()=>D.normalizeFields({title:'Öneri',rosterReviewed:true}),'ROSTER_REFERENCE_REQUIRED');
  expectCode(()=>D.normalizeFields({title:'Öneri',planReviewed:true}),'PLAN_REFERENCE_REQUIRED');
  assert.throws(()=>D.normalizeFields({title:'Öneri',source:{type:'external',id:'x'}}));
  assert.throws(()=>D.normalizeFields({title:'Öneri',description:'x'.repeat(8001)}));
  const rows=roster();rows[1].unit=rows[0].unit;expectCode(()=>D.normalizeRoster(rows),'DUPLICATE_PARTICIPANT');
  assert.throws(()=>D.normalizeRoster([{...roster()[0],excluded:true}]));
  assert.throws(()=>D.normalizeRoster([{...roster()[0],share:0}]));
});

test('writes require exact roles and current entitlement; updates return immutable independent stores',()=>{
  const base=D.createEmpty(),before=structuredClone(base),create={type:'proposal.create',fields:fields(),roster:roster()};
  for(const role of ['resident','auditor','lawyer','field'])expectCode(()=>D.apply(base,{...ADMIN,role},create,{now:NOW}),'ROLE_FORBIDDEN');
  for(const override of [{planCode:'TEMEL'},{planVersion:'2026-12-10'},{planVersion:'missing'}])expectCode(()=>D.apply(base,{...ADMIN,...override},create,{now:NOW}),'PLAN_FORBIDDEN');
  const s=D.apply(base,ADMIN,create,{now:NOW});assert.deepEqual(base,before);assert.equal(Object.isFrozen(current(s).roster),true);
  const advisor={...ADMIN,role:'advisor'};const a=draft({},roster(),advisor);assert.equal(a.proposals.length,1);
  expectCode(()=>command(a,'proposal.publish',{acknowledgeFrozen:true},advisor),'ROLE_FORBIDDEN');
  assert.equal(D.select(s,{...ADMIN,planCode:'TEMEL'}).length,1);
});

test('publishing freezes proposal text and roster; clone retains old evidence and starts empty new revision',()=>{
  let s=draft();expectCode(()=>command(s,'proposal.publish'),'FREEZE_CONFIRMATION_REQUIRED');
  s=command(s,'proposal.publish',{acknowledgeFrozen:true});const original=current(s);
  expectCode(()=>command(s,'proposal.edit',{fields:fields({title:'Changed'}),roster:roster()}),'FROZEN_PROPOSAL');
  s=command(s,'opinion.cast',{choice:'yes'},RESIDENT);
  const old=structuredClone(current(s));s=command(s,'proposal.clone');const next=current(s);
  assert.notEqual(next.id,old.id);assert.equal(next.parentId,old.id);assert.equal(next.status,'draft');assert.equal(next.revision,old.revision+1);
  for(const key of ['opinions','opinionHistory','signatures','history'])assert.deepEqual(next[key],[]);
  for(const key of ['meeting','minutes','bookReference'])assert.equal(next[key],null);
  assert.deepEqual(s.proposals[0],old);assert.equal(original.fields.description,next.fields.description);
  const corrupted=structuredClone(s);corrupted.proposals[0].fields.description='Mutated after publication';expectCode(()=>D.validateStore(corrupted),'FROZEN_CONTENT_MISMATCH');
});

test('resident casts only their bound direct opinion, changing it preserves history and closing prevents votes',()=>{
  let s=command(draft(),'proposal.publish',{acknowledgeFrozen:true});
  expectCode(()=>command(s,'opinion.cast',{choice:'yes'},{...RESIDENT,memberId:'unbound'}),'VOTER_NOT_ELIGIBLE');
  expectCode(()=>command(s,'opinion.cast',{choice:'yes',participantId:'p2'},RESIDENT),'UNKNOWN_FIELD');
  expectCode(()=>command(s,'opinion.cast',{choice:'yes'},ADMIN),'ROLE_FORBIDDEN');
  s=command(s,'opinion.cast',{choice:'yes'},RESIDENT);expectCode(()=>command(s,'opinion.cast',{choice:'yes'},RESIDENT),'UNCHANGED_VOTE');
  s=command(s,'opinion.cast',{choice:'no'},RESIDENT);const record=current(s);
  assert.equal(record.opinions.length,1);assert.equal(record.opinionHistory.length,2);assert.equal(record.opinionHistory[1].previousChoice,'yes');
  const summary=D.summarize(record);assert.equal(summary.online.participation.percent,25);assert.equal(summary.online.no,1);assert.equal(summary.online.distribution.no.denominator,1);
  s=command(s,'proposal.close');expectCode(()=>command(s,'opinion.cast',{choice:'abstain'},RESIDENT),'VOTING_CLOSED');
});

test('resident projection removes other owners, individual ballots, private references and operation history',()=>{
  let s=command(draft(),'proposal.publish',{acknowledgeFrozen:true});s=command(s,'opinion.cast',{choice:'yes'},RESIDENT);
  const view=D.select(s,RESIDENT)[0],serialized=JSON.stringify(view);
  assert.equal(view.own.choice,'yes');assert.equal(view.summary.online.voted,1);
  for(const key of ['roster','opinions','opinionHistory','history','signatures','bookReference'])assert.equal(key in view,false);
  for(const privateText of ['QA Malik 2','QA plan özel referansı','QA malik özel listesi','member-2'])assert.equal(serialized.includes(privateText),false);
  assert.deepEqual(D.select(s,{...RESIDENT,memberId:'unassigned'}),[]);
  assert.deepEqual(D.select(s,{...ADMIN,buildingId:'other'}),[]);
  expectCode(()=>D.select(s,{...ADMIN,role:'field'}),'ROLE_FORBIDDEN');
});

test('online opinions never become attendance or actual meeting votes',()=>{
  let s=command(draft(),'proposal.publish',{acknowledgeFrozen:true});s=command(s,'opinion.cast',{choice:'yes'},RESIDENT);s=command(s,'proposal.close');
  assert.equal(current(s).meeting,null);s=command(s,'meeting.record',{meeting:meeting(roster(),['no','no','no','no'])});
  const sum=D.summarize(current(s));assert.equal(sum.online.yes,1);assert.equal(sum.meeting.yesVotes,0);assert.equal(sum.meeting.noVotes,4);assert.equal(sum.assessment.outcome,'threshold_not_met');
});

test('ordinary strict majority uses present eligible votes, keeping abstentions in the denominator',()=>{
  const s=recorded({},roster(),['yes','yes','no','abstain']),sum=D.summarize(current(s));
  assert.deepEqual(sum.meeting.yesOfPresent,{numerator:2,denominator:4,percent:50});assert.equal(sum.assessment.outcome,'threshold_not_met');
  assert.equal(D.summarize(current(recorded())).assessment.outcome,'threshold_met');
  assert.equal(sum.assessment.canExecute,false);assert.equal(sum.assessment.binding,false);assert.equal(sum.assessment.requiresReview,true);
});

test('election and useful-improvement thresholds require majority of all owners AND all land shares',()=>{
  const rows=roster();rows.forEach((row,i)=>row.share=i===3?70:10);
  for(const decisionType of ['manager_election','auditor_election','useful_improvement']){
    const sum=D.summarize(current(recorded({decisionType},rows,['yes','yes','yes','no'])));
    assert.equal(sum.meeting.yesVotes,3);assert.equal(sum.meeting.yesShare,30);assert.equal(sum.assessment.decisionThresholdMet,false);
    assert.equal(D.summarize(current(recorded({decisionType}))).assessment.outcome,'threshold_met');
  }
});

test('ordinary second meeting differs from special thresholds and 7–15 day gap is checked',()=>{
  const rows=roster(),entries=meeting(rows,['yes','yes','no','unrecorded']).rows;entries[3].attendance='absent';
  const m={round:'second',firstMeetingOn:'2026-12-17',rows:entries};
  assert.equal(D.summarize(current(recorded({},rows,undefined,m))).assessment.outcome,'threshold_met');
  for(const decisionType of ['manager_election','auditor_election','plan_change'])assert.equal(D.summarize(current(recorded({decisionType},rows,undefined,m))).assessment.outcome,'threshold_not_met');
  for(const firstMeetingOn of ['2026-12-18','2026-12-08',null])assert.equal(D.summarize(current(recorded({},rows,undefined,{...m,firstMeetingOn}))).assessment.outcome,null);
});

test('management-plan four-fifths boundary is inclusive, unanimity requires everyone',()=>{
  const rows=roster(5),f={totalUnits:5,totalOwners:5},votes=['yes','yes','yes','yes','no'];
  assert.equal(D.summarize(current(recorded({...f,decisionType:'plan_change'},rows,votes))).assessment.outcome,'threshold_met');
  assert.equal(D.summarize(current(recorded({...f,decisionType:'plan_change'},rows,['yes','yes','yes','no','no']))).assessment.outcome,'threshold_not_met');
  assert.equal(D.summarize(current(recorded({...f,decisionType:'unanimous'},rows,votes))).assessment.outcome,'threshold_not_met');
  assert.equal(D.summarize(current(recorded({...f,decisionType:'unanimous'},rows,Array(5).fill('yes')))).assessment.outcome,'threshold_met');
});

test('first meeting exactly half is insufficient; zero participation stays zero and never yields NaN or authority',()=>{
  const rows=roster(),entries=meeting(rows,['yes','yes','unrecorded','unrecorded']).rows;entries[2].attendance='absent';entries[3].attendance='absent';
  assert.equal(D.summarize(current(recorded({},rows,undefined,{rows:entries}))).assessment.meetingQuorumMet,false);
  entries.forEach(entry=>{entry.attendance='absent';entry.vote='unrecorded';});
  const s=minutes(recorded({},rows,undefined,{rows:entries})),sum=D.summarize(current(s));
  assert.equal(sum.meeting.yesOfPresent.percent,null);assert.equal(sum.assessment.outcome,'threshold_not_met');assert.equal(sum.signatures.required,0);
  expectCode(()=>command(s,'book.record',{bookNumber:'1',pageNumber:'1',decisionNumber:'1',entryOn:'2026-12-24',acknowledgeEvidenceOnly:true}),'SIGNATURES_INCOMPLETE');
});

test('complex ownership, proxy, unknown shares, mismatched bases and unreviewed scope require separate review',()=>{
  const cases=[
    {fields:{regime:'collective_structure'}},{fields:{totalUnits:null}},{fields:{totalOwners:5}},{fields:{totalShare:101}},{fields:{scopeReviewed:false}},{fields:{planReviewed:false}},{fields:{decisionType:'other'}},
    {rows:roster().map((r,i)=>i===1?{...r,ownerId:'owner1'}:r)},
    {rows:roster().map((r,i)=>i===1?{...r,capacity:'proxy',representativeId:'rep1',representativeName:'QA Vekil',authorityReference:'QA vekâlet'}:r)},
    {rows:roster().map((r,i)=>i===1?{...r,capacity:'joint'}:r)},
    {rows:roster().map((r,i)=>i===1?{...r,share:null}:r)},
  ];
  for(const c of cases){const s=recorded(c.fields||{},c.rows||roster()),assessment=D.summarize(current(s)).assessment;assert.equal(assessment.status,'review_required');assert.equal(assessment.outcome,null);}
  const proxyRows=roster().map((r,i)=>i===0?{...r,capacity:'proxy'}:r),p=command(draft({},proxyRows),'proposal.publish',{acknowledgeFrozen:true});
  expectCode(()=>command(p,'opinion.cast',{choice:'yes'},RESIDENT),'VOTER_NOT_ELIGIBLE');
});

test('missing votes and missing dissent are explicit review items and can still be minuted without approval',()=>{
  const a=minutes(recorded({},roster(),['yes','yes','unrecorded','abstain']));assert.equal(D.summarize(current(a)).meeting.unrecordedVotes,1);assert.equal(current(a).minutes.snapshot.assessment.outcome,null);
  const data=meeting(roster());data.rows[3].dissent='';const b=minutes(command(closed(),'meeting.record',{meeting:data}));
  assert.equal(current(b).minutes.snapshot.meeting.rows[3].dissent,'');assert.ok(current(b).minutes.snapshot.assessment.reasons.some(reason=>reason.includes('karşıoy')));
  const c=meeting(roster());c.rows[3]={participantId:'p4',attendance:'unknown',vote:'unrecorded',dissent:''};const s=command(closed(),'meeting.record',{meeting:c});
  expectCode(()=>minutes(s),'ATTENDANCE_UNKNOWN');
});

test('meeting recording rejects impossible attendance, duplicates, fabricated completion and future dates',()=>{
  const s=closed(),base=meeting(roster());
  const duplicate=structuredClone(base);duplicate.rows[1].participantId='p1';expectCode(()=>command(s,'meeting.record',{meeting:duplicate}),'DUPLICATE_ATTENDANCE');
  const absent=structuredClone(base);absent.rows[0].attendance='absent';expectCode(()=>command(s,'meeting.record',{meeting:absent}),'ABSENT_VOTE');
  expectCode(()=>command(s,'meeting.record',{meeting:{...base,actualMeetingConfirmed:false}}),'MEETING_CONFIRMATION_REQUIRED');
  expectCode(()=>command(s,'meeting.record',{meeting:{...base,meetingOn:'2027-01-01'}}),'FUTURE_MEETING');
  const historic=recorded({},roster(),undefined,{meetingOn:'2026-05-21'});assert.equal(D.summarize(current(historic)).assessment.outcome,null);
  const later=command(s,'meeting.record',{meeting:{...base,meetingOn:'2026-12-25'}},ADMIN,'2026-12-26T12:00:00.000Z');assert.equal(D.summarize(current(later)).assessment.outcome,null);
});

test('minutes snapshot is fixed; printing-style reads never sign, mutate or make a decision executable',()=>{
  const s=minutes(),before=structuredClone(s),record=current(s),report=D.summarize(record);
  assert.equal(record.status,'minuted');assert.equal(record.signatures.length,0);assert.equal(record.bookReference,null);
  assert.equal(record.minutes.canExecute,false);assert.equal(record.minutes.signaturesNotVerified,true);
  assert.deepEqual(record.minutes.snapshot.onlineSummary,report.online);assert.deepEqual(record.minutes.snapshot.assessment,report.assessment);
  D.select(s,ADMIN);D.summarize(record);assert.deepEqual(s,before);
  expectCode(()=>command(s,'meeting.record',{meeting:meeting(roster())}),'INVALID_STAGE');
  const altered=structuredClone(s);altered.proposals[0].minutes.snapshot.assessment.outcome='threshold_not_met';expectCode(()=>D.validateStore(altered),'INVALID_MINUTES_TOTAL');
});

test('per-attendee physical evidence and book reference are explicit, ordered and cannot fabricate absent signatures',()=>{
  let s=minutes();expectCode(()=>command(s,'signature.record',{participantId:'p1',reference:'QA imza',signedOn:'2026-12-24'}),'EVIDENCE_CONFIRMATION_REQUIRED');
  expectCode(()=>command(s,'signature.record',{participantId:'p5',reference:'QA imza',signedOn:'2026-12-24',acknowledgeEvidenceOnly:true}),'SIGNER_NOT_PRESENT');
  for(const id of ['p1','p2','p3','p4'])s=command(s,'signature.record',{participantId:id,reference:'QA fiziksel imza '+id,signedOn:'2026-12-24',acknowledgeEvidenceOnly:true});
  assert.equal(current(s).status,'signed_copy_recorded');assert.equal(D.summarize(current(s)).signatures.completion.percent,100);
  expectCode(()=>command(s,'signature.record',{participantId:'p1',reference:'overwrite',signedOn:'2026-12-24',acknowledgeEvidenceOnly:true}),'DUPLICATE_SIGNATURE');
  s=command(s,'book.record',{bookNumber:'QA Defter',pageNumber:'12',decisionNumber:'QA-2026-1',entryOn:'2026-12-24',reference:'QA arşiv',acknowledgeEvidenceOnly:true});
  assert.equal(current(s).status,'book_reference_recorded');assert.equal(current(s).bookReference.evidenceOnly,true);assert.equal(current(s).minutes.canExecute,false);
});

test('schema validation rejects forged history, duplicate votes, altered snapshots and noninteger totals',()=>{
  let s=command(draft(),'proposal.publish',{acknowledgeFrozen:true});s=command(s,'opinion.cast',{choice:'yes'},RESIDENT);
  for(const mutate of [
    v=>{v.proposals.push(structuredClone(v.proposals[0]));},
    v=>{v.proposals[0].opinions.push(structuredClone(v.proposals[0].opinions[0]));},
    v=>{v.proposals[0].history[0].actorRole='resident';},
    v=>{v.proposals[0].fields.totalShare=100.5;},
    v=>{v.proposals[0].opinionHistory[0].actorMemberId='other';},
    v=>{v.proposals[0].status='signed_copy_recorded';},
    v=>{v.proposals[0].createdAt='2026-02-30T12:00:00.000Z';},
    v=>{v.proposals[0].roster[0].share=Number.MAX_SAFE_INTEGER;},
  ]){const broken=structuredClone(s);mutate(broken);assert.throws(()=>D.validateStore(broken));}
});

test('stale scope/version guards and storage failures preserve previous bytes and source objects',()=>{
  const storage=memory(),initial=D.read(storage),create={type:'proposal.create',fields:fields(),roster:roster()};
  const first=D.save(storage,initial,ADMIN,create,{now:NOW}),record=current(first.store),bytes=storage.value;
  expectCode(()=>D.save(storage,initial,ADMIN,create,{now:NOW}),'STALE_STORE');assert.equal(storage.value,bytes);
  expectCode(()=>D.apply(first.store,ADMIN,{type:'proposal.publish',id:record.id,version:record.version-1,acknowledgeFrozen:true},{now:NOW}),'STALE_RECORD');
  expectCode(()=>D.apply(first.store,{...ADMIN,buildingId:'arslan'}, {type:'proposal.close',id:record.id,version:record.version},{now:NOW}),'SCOPE_MISMATCH');
  storage.fail=true;assert.throws(()=>D.save(storage,first,ADMIN,{type:'proposal.publish',id:record.id,version:record.version,acknowledgeFrozen:true},{now:NOW}),e=>e.name==='QuotaExceededError');
  assert.equal(storage.value,bytes);assert.equal(current(first.store).status,'draft');
  const malformed=memory('{bad json');assert.throws(()=>D.read(malformed));assert.equal(malformed.value,'{bad json');
  const tampered={store:structuredClone(first.store),raw:first.raw};tampered.store.proposals[0].fields.title='unpersisted';storage.fail=false;expectCode(()=>D.save(storage,tampered,ADMIN,{type:'proposal.close',id:record.id,version:record.version},{now:NOW}),'SNAPSHOT_MISMATCH');
});
