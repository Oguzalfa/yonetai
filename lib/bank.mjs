import {createHash} from 'node:crypto';
import gov from '../governance.js';
const key='yonetir-governance-v1';
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status})};
const fold=s=>s.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu,'').replace(/ı/g,'i').replace(/\s+/g,' ').trim();
const digest=(...v)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const months='ocak subat mart nisan mayis haziran temmuz agustos eylul ekim kasim aralik'.split(' ');
const categories=[
 ['Elektrik',/elektrik|elektrık|enerjisa|bedas|ayedas/],
 ['Su',/\bsu\b|iski|aski|izsu/],['Doğal gaz',/dogal ?gaz|igdas|baskentgaz/],
 ['Asansör',/asansor/],['Temizlik',/temizlik/],['Bakım ve onarım',/bakim|onarim|tamir|tesisat/],
 ['Sigorta',/sigorta/],['Banka masrafı',/komisyon|banka masraf|eft ucret|havale ucret/],['Diğer',/.*/]
];
export function classify(row,charges,members){
 const s=fold(row.memo);
 if(row.cents<0)return {category:categories.find(([,rx])=>rx.test(s))[0]};
 // Never infer the debt type from the amount, even if only one debt is open.
 const dues=/\baidat/.test(s),central=/\bmerkezi (?:sistem|isitma)/.test(s);
 if(dues===central||dues&&/\b(?:merkezi|dogal ?gaz|isinma|isitma|yakit|kalorifer)\w*/.test(s))
   return {reason:'Aidat veya merkezi sistem ödemesini seçin'};
 const type=central?'central':'dues';
 const units=[...new Set([...s.matchAll(/\b(?:daire|d|bagimsiz bolum|bb)\s*(?:no|numara)?[.:#\s-]*([a-z]?-?\d+[a-z]?)\b/g)].map(m=>m[1]))];
 const names=[...new Set(members.filter(m=>fold(m.name).length>=6&&(' '+s.replace(/[^a-z0-9]+/g,' ')+' ').includes(' '+fold(m.name)+' ')).map(m=>fold(m.unit)))];
 const hints=[...new Set([...units,...names])];
 const terms=months.filter(m=>new RegExp('\\b'+m+'\\b').test(s));
 const years=[...s.matchAll(/\b20\d{2}\b/g)].map(m=>m[0]);
 const candidates=charges.filter(c=>(c.charge_type??'dues')===type&&!c.waived_at&&!c.paid&&!c.checkout&&
   fold(c.unit)===hints[0]&&Number(c.cents)===row.cents);
 const one=candidates[0];
 const period=one?.period||'';
 const periodPattern=/\b(?:(20\d\d)[./-](\d{1,2})|(\d{1,2})[./-](20\d\d))\b/g;
 const formatted=[...s.matchAll(periodPattern)].map(m=>(m[1]||m[4])+'-'+(m[2]||m[3]).padStart(2,'0'));
 const multiple=/\b[a-z]?-?\d+\s*(?:ve|[,&+\/])\s*[a-z]?-?\d+\b/.test(s.replace(periodPattern,' '));
 if(multiple||one?.linked||hints.length!==1||candidates.length!==1||terms.length>1||
   terms.some(m=>months.indexOf(m)+1!==Number(period.slice(5)))||
   years.some(y=>y!==period.slice(0,4))||formatted.some(p=>p!==period)||
   /iade|iptal|depozito|avans|kira|ek odeme|taksit|birden|toplu|kismi|mahsup/.test(s))
   return {reason:'Daire, dönem veya tutarı doğrulayın'};
 if(!terms.length&&!formatted.length&&period!==row.date.slice(0,7))return {reason:'Dönemi doğrulayın'};
 return {match:one.id,reason:units.length?'Daire ve tutar eşleşti':'İsim ve tutar eşleşti'};
}
export async function bank(q,u,b,ctx){
 if(u.role!=='admin')fail('Yetkiniz yok.',403);
 const building=u.building;
 if(b.action==='bankHistory')return {entries:await q(`select e.account,to_char(e.booked,'YYYY-MM-DD') as date,e.cents,e.category,c.unit,c.period,c.charge_type from bank_entries e left join charges c on e.charge=c.id and c.building=e.building and c.waived_at is null where e.building=$1 order by e.created desc,e.booked desc limit 100`,[building])};
 const commit=b.action==='bankCommit';
 if(typeof b.account!=='string'||!b.account.trim()||b.account.length>64||!Array.isArray(b.rows)||!b.rows.length||b.rows.length>500)fail('Hesap adı ve 1–500 hareket gerekli.');
 const account=b.account.trim();
 // Serialize imports per building without requiring UPDATE access to buildings.
 if(commit)await q("select pg_advisory_xact_lock(hashtext('bank-import'),hashtext($1))",[building]);
 const charges=await q('select id,unit,period,charge_type,cents,paid,card_url is not null as linked from charges where building=$1 and paid is null and waived_at is null and checkout is null order by unit,period desc,charge_type',[building]);
 const members=await q("select unit,name from people where building=$1 and active and role='resident' and kind in ('tenant','owner')",[building]);
 const [mod]=await q('select v,revision from modules where building=$1 and k=$2'+(commit?' for update':''),[building,key]);
 let ledger=mod?JSON.parse(mod.v):{version:1,revision:0,meetings:[],expenses:[],findings:[],events:[]};
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Istanbul'}).format(new Date());
 const rows=b.rows.map(r=>{
   if(!r||typeof r.memo!=='string'||!r.memo.trim()||r.memo.length>600||typeof r.ref!=='string'||r.ref.length>160||
     typeof r.date!=='string'||!/^20\d\d-\d\d-\d\d$/.test(r.date)||!Number.isFinite(Date.parse(r.date))||new Date(r.date).toISOString().slice(0,10)!==r.date||r.date>today||
     !Number.isSafeInteger(r.cents)||!r.cents||Math.abs(r.cents)>1e11)fail('Tarih, açıklama veya tutar geçersiz. İleri tarihli hareket kabul edilmez.');
   return {...r,fp:digest(building,r.date,r.cents,fold(r.memo)),rk:r.ref.trim()?digest(building,fold(account),fold(r.ref)):null};
 });
 const old=await q('select fingerprint,reference_key from bank_entries where building=$1 and (fingerprint=any($2::text[]) or reference_key=any($3::text[]))',[building,rows.map(r=>r.fp),rows.map(r=>r.rk).filter(Boolean)]);
 const seen=new Set(old.flatMap(x=>[x.fingerprint,x.reference_key]).filter(Boolean));
 const suggestions=rows.map(r=>{
   const duplicate=seen.has(r.fp)||!!(r.rk&&seen.has(r.rk));
   seen.add(r.fp);if(r.rk)seen.add(r.rk);
   if(duplicate)return {duplicate:true,reason:'Tekrarlanan hareket'};
   const same=ledger.expenses.find(x=>x.date===r.date&&x.amountCents===-r.cents);
   if(same)return {duplicate:true,reason:'Aynı tarih ve tutarda mevcut gider · '+same.title};
   return classify(r,charges,members);
 });
 for(const s of suggestions)if(s.match&&suggestions.filter(t=>t.match===s.match).length>1)s.reason='Aynı borca birden fazla ödeme';
 for(const s of suggestions)if(s.reason==='Aynı borca birden fazla ödeme')delete s.match;
 if(!commit)return {suggestions,categories:categories.map(x=>x[0]),charges};
 let paid=0,expenses=0;
 for(const [i,r] of rows.entries()){
   if(!r.choice)continue;
   if(suggestions[i].duplicate)fail('Bu hareket daha önce kaydedilmiş. Önizlemeyi yenileyin.',409);
   let charge=null,expense=null,category;
   if(r.cents>0){
     const target=charges.find(c=>c.id===r.choice&&Number(c.cents)===r.cents);
     if(!target||target.waived_at||!(await q("update charges set paid=($1::date+time '12:00') at time zone 'Europe/Istanbul' where id=$2 and building=$3 and paid is null and waived_at is null and checkout is null and cents=$4 returning id",[r.date,r.choice,building,r.cents])).length)fail('Borç değişti veya ödendi. Önizlemeyi yenileyin.',409);
     category=target.charge_type==='central'?'Merkezi sistem':'Aidat';
     charge=r.choice;paid++;
   }else{
     if(!categories.some(([v])=>v===r.choice)||typeof r.supplier!=='string'||!r.supplier.trim()||r.supplier.length>160)fail('Giderin kategorisini ve alıcısını doğrulayın.');
     if(++expenses>100)fail('Tek seferde en fazla 100 gider aktarın.');
     category=r.choice;
     try{ledger=gov.apply(ledger,{...ctx,period:r.date.slice(0,7)},{type:'expense.create',date:r.date,amount:(-r.cents/100).toFixed(2),supplier:r.supplier,title:category+' · Banka',note:'Banka ekstresi · '+account+' · '+r.memo})}
     catch(e){fail(e.message)}
     expense=ledger.expenses.at(-1).id;
   }
   await q('insert into bank_entries(building,fingerprint,reference_key,account,booked,cents,charge,expense,category,actor) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',[building,r.fp,r.rk,account,r.date,r.cents,charge,expense,category,u.id]);
 }
 if(!paid&&!expenses)fail('Aktarılacak satır seçin.');
 if(expenses){
   const v=JSON.stringify(ledger);
   if(v.length>2400000)fail('Gider arşivi sınırına ulaşıldı.');
   if(!(await q('insert into modules(building,k,v,revision) values($1,$2,$3,1) on conflict(building,k) do update set v=excluded.v,revision=modules.revision+1 where modules.revision=$4 returning revision',[building,key,v,mod?.revision??-1])).length)fail('Giderler değişti. Önizlemeyi yenileyin.',409);
 }
 return {paid,expenses};
}
