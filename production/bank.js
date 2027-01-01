const bankFields={date:'İşlem tarihi',memo:'Açıklama',amount:'İşaretli tutar (+/−)',plus:'Gelen / Alacak',minus:'Giden / Borç',direction:'Yön (A/B)',ref:'Dekont / Referans no',sender:'Gönderen / Alıcı',currency:'Para birimi'};
const bankAliases={date:/^(islem tarihi|tarih|islem tarih saat|tarih saat|date|transaction date|val[oö]r tarihi|booking date)$/,memo:/^(islem aciklamasi|islem aciklama|aciklama|detay|islem detayi|description|details|memo|aciklamalar|hareket aciklamasi)$/,amount:/^(tutar|miktar|islem tutari|islem tutar|amount|transaction amount|hareket tutari)$/,plus:/^(alacak|giren|gelen|giris|credit|yatan|para girisi)( tutari| tutar)?$/,minus:/^(borc|cikan|giden|cikis|debit|cekilen|para cikisi)( tutari| tutar)?$/,direction:/^(b a|a b|borc alacak|yon|direction|islem yonu)$/,ref:/^(referans|ref|referans no|referans numarasi|reference|dekont no|fis no|islem no|transaction id|dekont numarasi)$/,sender:/^(gonderen|gonderici|alici|gonderen alici|karsi taraf|ad soyad|sender|unvan)$/,currency:/^(doviz|doviz cinsi|para birimi|currency|pb)$/};
const bankNorm=v=>String(v??'').toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu,'').replace(/ı/g,'i').replace(/[^a-z0-9]+/g,' ').trim();
const bankMap=row=>Object.fromEntries(Object.entries(bankAliases).map(([k,rx])=>[k,row.findIndex(v=>rx.test(bankNorm(v).replace(/ (tl|try)$/,'')))]));
const bankState={sheets:[],sheet:0,head:0,account:'',history:null};
const bankDebtLabel=c=>(c.charge_type==='central'?'Merkezi sistem':'Aidat')+' · Daire '+c.unit+' · '+c.period;
function bankPage(){
 const b=bankState;
 const history=b.history===null?'<button class="p-btn" data-bank="history">Aktarım geçmişini göster</button>':list(b.history,x=>`<strong>${h(x.unit?bankDebtLabel(x):x.category)}</strong><p>${h(x.account)} · ${day(x.date)} · ${money(x.cents)}</p>`);
 const picker=`<div class="p-form"><label>Hesap adı<input id="bank-account" maxlength="64" value="${h(b.account)}" placeholder="Örn. Apartman TL hesabı"></label>
 <label class="bank-file">${miniature('statement')}Excel veya CSV seç<input id="bank-file" type="file" accept=".xlsx,.csv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></label>
 <small>TL hesap ekstresi · XLSX veya CSV · En fazla 5 MB ve 500 hareket. Eski XLS dosyalarını XLSX olarak kaydedin.</small>
 <small>Dosya cihazda okunur. Önizlemede eşleştirme için seçilen sütunlar sunucuya iletilir. Hesap adı olarak IBAN yazmayın.</small></div>`;
 return `<div class="bank"><h1>Banka hareketleri</h1><div class="bank-top">${card('Ekstre yükle',picker)}${card('Son 100 kayıt',`<div class="bank-history">${history}</div>`)}</div>
 <div id="bank-fields"></div><div id="bank-error" role="alert"></div><div id="bank-preview"></div></div>`;
}
const bankNode=id=>document.getElementById('bank-'+id);
function bankError(msg){const el=bankNode('error');if(el)el.textContent=msg}
function bankOptions(items,value){return items.map(([v,t])=>`<option value="${h(v)}" ${v===value?'selected':''}>${h(t)}</option>`).join('')}
function bankHeader(){
 const b=bankState,rows=b.sheets[b.sheet].data;
 const ranks=rows.slice(0,60).map(r=>Object.values(bankMap(r)).filter(n=>n>=0).length);
 b.head=ranks.indexOf(Math.max(...ranks));
}
function bankFieldsView(){
 const b=bankState,rows=b.sheets[b.sheet].data,headers=rows[b.head],mapping=bankMap(headers);
 const opts=[[-1,'Kullanma'],...Array.from(headers,(t,i)=>[i,(i+1)+' · '+String(t??'').slice(0,90)])];
 bankNode('fields').innerHTML=card('Sütunları kontrol et',`<div class="p-form bank-grid">
 <label>Çalışma sayfası<select id="bank-sheet">${bankOptions(b.sheets.map((s,i)=>[i,s.sheet]),b.sheet)}</select></label>
 <label>Başlık satırı<select id="bank-head">${bankOptions(rows.slice(0,60).map((r,i)=>[i,(i+1)+' · '+r.join(' ').slice(0,90)]),b.head)}</select></label>
 ${Object.entries(bankFields).map(([k,name])=>`<label>${name}<select data-col="${k}">${bankOptions(opts,mapping[k])}</select></label>`).join('')}</div>
 <p>Tutar sütununda eksi işareti gideri belirtir. Ayrı giriş ve çıkış sütunları varsa ikisini de seçin, tek tutar alanını boş bırakın.</p>
 <button class="p-btn primary" data-bank="preview">Eşleşmeleri önizle</button>`);
 bankNode('preview').innerHTML='';
}
async function bankRead(file){
 if(!file||!file.size||file.size>5242880)throw Error('Dosya boş veya 5 MB sınırını aşıyor.');
 const buf=await file.arrayBuffer();
 let sheets;
 if(/\.xlsx$/i.test(file.name)){
   const view=new DataView(buf);let total=0,files=0;
   for(let i=0;i+46<=view.byteLength;i++)if(view.getUint32(i,true)===0x02014b50){
     total+=view.getUint32(i+24,true);files++;
     if(total>24*1024*1024||files>300)throw Error('Çalışma kitabı çok büyük.');
   }
   if(!files)throw Error('Geçersiz veya şifreli Excel dosyası.');
   sheets=await readXlsxFile(buf,{worker:false});
 }else if(/\.(txt|csv)$/i.test(file.name)){
   let raw;
   try{raw=new TextDecoder('utf-8',{fatal:true}).decode(buf)}catch{raw=new TextDecoder('windows-1254').decode(buf)}
   if(new Uint8Array(buf)[0]===255)raw=new TextDecoder('utf-16le').decode(buf);
   raw=raw.replace(/^sep=.\r?\n/i,'');
   const choices=[';',',','\t','|'].map(delimiter=>{
     const p=Papa.parse(raw,{delimiter,skipEmptyLines:'greedy',preview:60});
     return {delimiter,score:Math.max(0,...p.data.map(r=>Object.values(bankMap(r)).filter(n=>n>=0).length*100+Math.min(30,r.length)))};
   }).sort((a,b)=>b.score-a.score);
   const parsed=Papa.parse(raw,{delimiter:choices[0].delimiter,skipEmptyLines:'greedy'});
   if(parsed.errors.length)throw Error('CSV tırnaklarını ve ayırıcılarını kontrol edin.');
   sheets=[{sheet:'CSV',data:parsed.data}];
 }else throw Error('Excel XLSX veya CSV dosyası seçin.');
 sheets=sheets.filter(s=>s.data.length>1);
 if(!sheets.length||sheets.some(s=>s.data.length>600||s.data.some(r=>r.length>160)))throw Error('Başlık ve işlem satırları gerekli. Ekstreyi daha küçük parçalara ayırın.');
 return sheets;
}
function bankDate(v){
 if(v instanceof Date)return v.toISOString().slice(0,10);
 if(Number.isFinite(v)&&v>35000&&v<70000)return new Date((Math.floor(v)-25569)*86400000).toISOString().slice(0,10);
 const parts=String(v).trim().match(/^(\d{1,4})[./-](\d{1,2})[./-](\d{1,4})(?:[ T].*)?$/);
 if(!parts)throw Error('Tarih okunmadı');
 const [,a,m,d]=parts;
 const iso=[a.length===4?a:d,m,a.length===4?d:a].map(x=>x.padStart(2,'0')).join('-');
 if(!/^20\d\d-/.test(iso)||!isFinite(Date.parse(iso))||new Date(iso).toISOString().slice(0,10)!==iso||iso>todayISO())throw Error('Tarih geçersiz');
 return iso;
}
function bankAmount(v){
 if(typeof v==='number'){
   if(!Number.isFinite(v)||Math.abs(Math.round(v*100)-v*100)>.0001)throw Error('Tutar geçersiz');
   return Math.round(v*100);
 }
 const t=String(v??'').trim().replace(/(?:TRY|TL|₺|\s)/gi,'').replace(/−/g,'-');
 if(!t||t==='-'||/^0+([,.]0+)?$/.test(t))return 0;
 const minus=/^-|-$|^\(.*\)$/.test(t);
 return (minus?-1:1)*governanceDomain.parseMoney(t.replace(/^\((.*)\)$/,'$1').replace(/^[-+]|-$/g,''));
}
function bankExtract(){
 const map=Object.fromEntries([...document.querySelectorAll('[data-col]')].map(e=>[e.dataset.col,Number(e.value)]));
 const indices=Object.values(map).filter(n=>n>=0);
 if(new Set(indices).size!==indices.length||map.date<0||map.memo<0||
   !(map.amount>=0&&map.plus<0&&map.minus<0||map.amount<0&&map.plus>=0&&map.minus>=0&&map.direction<0))throw Error('Tarih, açıklama ve tutar eşleştirmesini kontrol edin. Her sütunu bir kez seçin.');
 const b=bankState,rows=[],errors=[];
 b.sheets[b.sheet].data.slice(b.head+1).forEach((r,i)=>{
   if(!r.some(x=>String(x??'').trim()))return;
   const at=k=>String(r[map[k]]??'').trim();
   try{
     if(/usd|eur|gbp|[$€£]/i.test(at('amount')+at('plus')+at('minus'))||at('currency')&&!/^(tl|try|₺)$/i.test(at('currency')))throw Error('Yalnız TL');
     let cents;
     if(map.amount>=0){
       cents=bankAmount(r[map.amount]);
       if(map.direction>=0){
         const dir=bankNorm(at('direction'));
         if(['b','borc','debit','cikis','giden','d'].includes(dir))cents=-Math.abs(cents);
         else if(!['a','alacak','credit','giris','gelen','c'].includes(dir)||cents<0)throw Error('İşlem yönü belirsiz');
       }
     }else{
       const plus=bankAmount(r[map.plus]),minus=bankAmount(r[map.minus]);
       if(plus<0||plus&&minus)throw Error('Giriş ve çıkış çelişiyor');
       cents=plus||-Math.abs(minus);
     }
     const memo=[at('memo'),at('sender')].filter(Boolean).join(' · '),ref=at('ref');
     if(!memo||!cents||memo.length>600||ref.length>160)throw Error('Tutar veya açıklama geçersiz');
     rows.push({date:bankDate(r[map.date]),cents,memo,ref,supplier:at('sender').slice(0,160)||memo.slice(0,120)});
   }catch(e){errors.push((b.head+i+2)+'. satır · '+e.message)}
 });
 if(!rows.length||rows.length>500)throw Error('1–500 geçerli hareket gerekli. '+errors.slice(0,3).join(' / '));
 return {rows,errors};
}
function bankPreview(){
 const b=bankState,{charges,categories,suggestions}=b.preview;
 const fmt=x=>money(Math.abs(x));
 const items=b.rows.map((r,i)=>{
   const s=suggestions[i],debit=r.cents<0;
   const opts=debit?categories.map(x=>[x,x]):charges.filter(c=>!c.waived_at&&Number(c.cents)===r.cents).map(c=>[c.id,bankDebtLabel(c)]);
   const disabled=s.duplicate||!opts.length;
   return `<article class="bank-row" data-row="${i}"><div><small>${day(r.date)} · ${debit?'Çıkış':'Giriş'}</small><strong>${debit?'−':'+'}${fmt(r.cents)}</strong><p>${h(r.memo)}</p>
     <b>${h(s.duplicate?s.reason:debit?'Gider önerisi · Onay bekliyor':!opts.length?'Aynı tutarda açık borç yok':s.reason)}</b></div>
     ${disabled?'':`<div class="p-form"><label>${debit?'Gider kategorisi':'Açık borç'}<select class="bank-choice">${bankOptions([['','Aktarma'],...opts],s.match||s.category||'')}</select></label>
     ${debit?`<label>Alıcı<input maxlength="160" value="${h(r.supplier)}"></label>`:''}</div>
     <label class="bank-check"><input type="checkbox" ${s.match?'checked':''}>Aktar</label>`}</article>`;
 }).join('');
 bankNode('preview').innerHTML=card('Hareketleri incele',`<p>${b.rows.length} hareket · ${suggestions.filter(x=>x.match).length} otomatik eşleşme · ${suggestions.filter(x=>x.duplicate).length} tekrar riski</p>
 ${b.errors.length?`<details><summary>${b.errors.length} satır okunamadı ve aktarılmayacak</summary>${b.errors.map(x=>`<p>${h(x)}</p>`).join('')}</details>`:''}
 <p>Sadece seçilen satırlar kaydedilir. Transfer ve iadeleri gider olarak işaretlemeyin. Kısmi ve toplu ödemeleri ayrıca inceleyin.</p>
 <div class="bank-totals"></div>${items}<button class="p-btn primary" data-bank="commit">Seçilenleri kaydet</button>`);
 bankTotal();
 bankNode('preview').scrollIntoView({block:'start'});
}
function bankTotal(){
 const b=bankState,centralIds=new Set(b.preview.charges.filter(c=>c.charge_type==='central').map(c=>c.id));
 let dues=0,central=0,out=0,count=0;
 document.querySelectorAll('.bank-row').forEach(el=>{
   const r=b.rows[+el.dataset.row],checked=el.querySelector('[type=checkbox]')?.checked;
   r.choice=checked?el.querySelector('select').value:'';
   if(!r.choice)return;
   count++;
   if(r.cents<0){out-=r.cents;r.supplier=el.querySelector('input:not([type=checkbox])').value}
   else if(centralIds.has(r.choice))central+=r.cents;
   else dues+=r.cents;
 });
 const msg=count+' kayıt · Aidat '+money(dues)+' · Merkezi sistem '+money(central)+' · Gider '+money(out);
 document.querySelector('.bank-totals').textContent=msg;
 document.querySelector('[data-bank=commit]').disabled=!count;
 return msg;
}
document.addEventListener('input',e=>{
 // Clear feedback while typing, before a click moves focus and triggers change.
 if(e.target.id==='bank-account'){
   bankState.account=e.target.value;
   bankNode('preview').innerHTML='';
   bankError('');
 }
});
document.addEventListener('change',async e=>{
 if(state.page!=='bank'||e.target.id==='bank-account')return;
 const el=e.target,b=bankState;bankError('');
 if(el.closest('.bank-row')){
   const row=el.closest('.bank-row'),check=row.querySelector('[type=checkbox]');
   if(el.matches('select'))check.checked=!!el.value;
   if(check.checked&&!row.querySelector('select').value){check.checked=false;toast('Önce borç veya gider seçin.')}
   bankTotal();return;
 }
 bankNode('preview').innerHTML='';
 try{
   if(el.id==='bank-file'){
     bankNode('fields').innerHTML='';el.disabled=true;
     try{b.sheets=await bankRead(el.files[0]);b.sheet=0;bankHeader()}finally{el.disabled=false;el.value=''}
   }else if(el.id==='bank-sheet'){b.sheet=+el.value;bankHeader()}
   else if(el.id==='bank-head')b.head=+el.value;
   else return;
   if(bankNode('fields'))bankFieldsView();
 }catch(err){bankError(err.message)}
});
document.addEventListener('click',async e=>{
 const btn=e.target.closest('[data-bank]');if(!btn||!admin)return;
 const b=bankState;
 btn.disabled=true;bankError('');
 try{
   await queue;if(failed)throw Error('Önce sayfayı yenileyin.');
   if(btn.dataset.bank==='history'){
     const res=await api('bankHistory');b.history=res.entries;
     if(btn.isConnected)btn.parentElement.innerHTML=list(b.history,x=>`<strong>${h(x.unit?bankDebtLabel(x):x.category)}</strong><p>${h(x.account)} · ${day(x.date)} · ${money(x.cents)}</p>`);
   }else if(btn.dataset.bank==='preview'){
     if(!b.account.trim())throw Error('Üstteki hesap adını doldurun.');
     bankNode('preview').innerHTML='';
     const {rows,errors}=bankExtract(),account=b.account;
     const res=await api('bankPreview',{account,rows});
     if(!btn.isConnected||account!==b.account)return;
     Object.assign(b,{rows,errors,preview:res});bankPreview();
   }else if(btn.dataset.bank==='commit'){
     const summary=bankTotal();btn.disabled=true;
     if(!confirm(summary+'\nSeçilen hareketler kaydedilsin mi?'))return;
     const res=await api('bankCommit',{account:b.account,rows:b.rows});
     sessionStorage.setItem('bank-result',res.paid+' tahsilat ve '+res.expenses+' masraf kaydedildi.');
     location.reload();
   }
 }catch(err){bankError(err.message);bankNode('error')?.scrollIntoView({block:'center'})}
 finally{btn.disabled=false}
});
