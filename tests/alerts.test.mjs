import {test} from 'node:test';
import assert from 'node:assert/strict';
import {eligible,subscribe} from '../lib/notify.mjs';
const person={id:'user1',role:'resident',kind:'owner',enrolled:true,active:true,unit:'A1'};
const row={unit:'A1',memberId:'user1',capacity:'owner',ownerId:'id1',legalVotes:1};
test('voting requires enrolled, matching resident, capacity and apartment',()=>{
  const proposal={roster:[row]};
  assert.equal(eligible(person,proposal),true);
  for(const change of [{kind:'tenant'},{kind:'family'},{kind:'proxy'},{unit:'A2'},{id:'user2'},{active:false},{enrolled:false},{role:'admin'}]){
    assert.equal(eligible({...person,...change},proposal),false);
  }
});
test('push rejects unknown hosts before device registration',async()=>{
  await assert.rejects(subscribe(()=>assert.fail(),person,{subscription:{endpoint:'https://example.org/test'}}),{status:400});
});
