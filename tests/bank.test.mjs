import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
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
test('Same unit, period and amount require a single explicit type and an active debt',()=>{
 const dues={...debt,unit:'A-05'},central={...dues,id:'two',charge_type:'central'};
 const memo='Daire A-05 Şubat merkezi sistem ödemesi',aidat='AİDAT Daire A-05';
 assert.equal(pick(memo,[dues,central]),central.id);
 assert.equal(pick(aidat,[dues,central]),dues.id);
 assert.equal(pick(aidat,[central]),undefined);
 assert.equal(pick(memo,[dues]),undefined);
 assert.equal(pick(aidat,[{...dues,waived_at:'2025-01-01'},central]),undefined);
 for(const change of [{paid:true},{checkout:'card'},{linked:true}])
   assert.equal(pick(memo,[{...central,...change}]),undefined);
 for(const unclear of ['Daire A-05 ödeme',aidat+' ve doğalgaz',memo+' ve aidat',memo+' iade',memo+' Mart',memo+' Daire B-05',
   'Daire A-05 ve B-06 merkezi sistem 02/2025'])
   assert.equal(pick(unclear,[dues,central]),undefined,unclear);
});
test('Bank records use the selected debt type and reject a stale waived choice',async()=>{
 const user={role:'admin',building:'test'},central={...debt,id:'two',charge_type:'central'};
 const b={action:'bankCommit',account:'TL',rows:[{...row,memo:'Daire 12 ödeme',choice:central.id}]};
 let recorded;
 const q=async (sql,params)=>{
   if(sql.includes('from charges')){assert.match(sql,/waived_at is null/);return [debt,central]}
   if(sql.startsWith('update charges')){assert.match(sql,/waived_at is null/);return [central]}
   if(sql.startsWith('insert into bank_entries'))recorded=params;
   return [];
 };
 assert.deepEqual(await bank(q,user,b),{paid:1,expenses:0});
 assert.equal(recorded[6],central.id);
 assert.equal(recorded[8],'Merkezi sistem');
 await assert.rejects(bank(q,user,{...b,rows:[{...row,choice:'waived'}]}),{status:409});
});

test('Correcting the bank account clears feedback before focus leaves the input',async()=>{
 const handlers={},error={textContent:'Üstteki hesap adını doldurun.'},preview={innerHTML:'Eski hesap'};
 const document={
   addEventListener(type,fn){handlers[type]=fn},
   getElementById(id){return {'bank-error':error,'bank-preview':preview}[id]}
 };
 const source=await readFile(new URL('../production/bank.js',import.meta.url),'utf8');
 runInNewContext(source,{document,state:{page:'bank'}});
 const target={id:'bank-account',value:'Apartman TL',closest:()=>null};
 handlers.input({target});
 assert.equal(error.textContent,'');
 assert.equal(preview.innerHTML,'');
 // A late change on blur must not move the button under the user's pointer.
 preview.innerHTML='Yeni hesap';
 await handlers.change({target});
 assert.equal(preview.innerHTML,'Yeni hesap');
});
