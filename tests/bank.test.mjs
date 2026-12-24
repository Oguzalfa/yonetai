import test from 'node:test';
import assert from 'node:assert/strict';
import {bank,classify} from '../lib/bank.mjs';
const debt={unit:'12',period:'2025-02',cents:'125000',id:'one'};
const member={name:'Yağmur Işık',unit:'12'};
const row={memo:'Daire 12 Şubat aidatı',ref:'42',date:'2025-02-22',cents:125000};
const pick=(memo,charges=[debt])=>classify({...row,memo},charges,[member]).match;
test('Exact unit or single known payer and period',()=>{
 assert.equal(pick(row.memo),'one');
 assert.equal(pick('YAĞMUR IŞIK 02/2025 AİDAT'),'one');
 for(const memo of ['Daire 12 ve 13 aidat','Daire 120 aidat','D.12 Ocak aidat','Aidat iade Daire 12','Daire 13 aidat Yağmur Işık','12 aidat','D.12 aidat 2024-02','Daire 12 kira'])assert.equal(pick(memo),undefined,memo);
 for(const change of [{paid:true},{linked:true},{cents:100}])assert.equal(pick(row.memo,[{...debt,...change}]),undefined);
 assert.equal(pick(row.memo,[debt,debt]),undefined);
 assert.equal(classify({...row,cents:-500,memo:'İSKİ faturası'},[],[]).category,'Su');
});
test('Resident denied, duplicate references suppressed and ambiguous receipts never preselected',async()=>{
 const user={role:'admin',building:'test'};
 const b={action:'bankPreview',account:'TL',rows:[row,{...row,memo:'D.12 aidat',ref:'43'},row]};
 const q=async sql=>sql.includes('from charges')?[debt]:[];
 await assert.rejects(bank(q,{role:'resident'},b),{status:403});
 const {suggestions:s}=await bank(q,user,b);
 assert.ok(!s.some(x=>x.match));
 assert.equal(s[2].duplicate,true);
 await assert.rejects(bank(q,user,{...b,rows:[{...row,date:'2025-02-30'}]}),{status:400});
});
