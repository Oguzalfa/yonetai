/* Local-only building workspace. Resident views consume an aggregate snapshot. */
window.createYStudio=function(host){
  'use strict';
  const {state,esc,icon,go,render,toast,dailyFinanceUI,governanceContext,governanceDomain,residentUnit,dateTR,decisionVotingController}=host;
  let tab='score',step=0,question='',snapshot,raw;
  const tabs={score:'Bina puanı',ask:'Yönetir AI',memory:'Bina hafızası',offers:'Teklifler',share:'Şeffaflık',handover:'Devir teslim',flow:'Nakit akışı'};
  const signs={score:'activity',ask:'message',memory:'file',offers:'receipt',share:'chart',handover:'checklist',flow:'wallet'};
  const types=['Yönetici dönemi','Tadilat','Garanti','Servis ve bakım','Sözleşme','Karar','Devir belgesi','Demirbaş'];
  const checks=['Karar ve işletme defterleri','Banka ekstreleri ve kasa sayımı','Borç ve alacak listeleri','Sözleşmeler ve faturalar','Anahtarlar ve demirbaşlar','Dijital erişimlerin devri'];
  const key='yonetir:demo-yonetir:cinar-park:studio:v1',publicKey=key+':published';
  const h=v=>esc(v), money=v=>dailyFinanceUI.money(v), fmt=v=>(v/100).toFixed(2).replace('.',',');
  const month=(p,i)=>new Date(Date.UTC(+p.slice(0,4),+p.slice(5)-1+i,1)).toISOString().slice(0,7);
  const label=p=>new Date(p+'-15').toLocaleString('tr-TR',{month:'long',year:'numeric'});
  const sum=(xs,fn)=>xs.reduce((a,x)=>a+fn(x),0);
  const pct=(a,b)=>b?Math.round(a*100/b):null;
  const fold=t=>t.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu,'').replace(/ı/g,'i');
  const button=(t,a,v='',c='')=>`<button class="ys-btn ${c}" type="button" data-ys="${a}" data-value="${h(v)}">${h(t)}</button>`;
  const route=(text,to)=>`<button class="ys-btn" type="button" data-go="${to}">${h(text)} ${icon('arrow',15)}</button>`;
  const field=(n,t,v='',type='text',extra='')=>`<label>${t}<input type="${type}" name="${n}" value="${h(v)}" maxlength="180" ${extra}></label>`;
  const cash=(n,t,v)=>field(n,t,v,'text','required inputmode="decimal"');
  const submit=t=>`<button class="ys-btn solid" type="submit">${t}</button>`;
  const card=(title,inside,caption='')=>`<section class="ys-card"><h2>${title}</h2>${caption?`<p>${caption}</p>`:''}${inside}</section>`;
  const item=(a,b,c='')=>`<div class="ys-line"><div><strong>${h(a)}</strong><small>${h(c)}</small></div><b>${h(b)}</b></div>`;
  const print=()=>button('Yazdır / PDF','print');
  function read(){
    raw=localStorage.getItem(key);
    snapshot=raw?JSON.parse(raw):{memory:[],offers:[],handover:{},flow:{}};
  }
  function save(next){
    if(state.role!=='admin'||localStorage.getItem(key)!==raw)throw Error('Kayıt değişti. Sayfayı yenileyin.');
    localStorage.setItem(key,JSON.stringify(next));
    read();
  }
  function data(){
    const ctx=governanceContext(),period=ctx.period;
    const {governanceStore,governanceStorageError,governanceStale}=host.records();
    if(!governanceStore||governanceStorageError||governanceStale)throw Error('Masraf kayıtlarını yenileyin.');
    const rows=governanceDomain.select(governanceStore,ctx);
    const summary=governanceDomain.summary(governanceStore,ctx);
    const last=governanceDomain.select(governanceStore,{...ctx,period:month(period,-1)}).expenses;
    const plans=YonetirAnnualPlan.read(localStorage).store.works.filter(w=>w.tenantId===ctx.tenantId&&w.buildingId===ctx.buildingId&&w.status!=='cancelled');
    const paid=u=>/^(Ödendi|İşlendi)/.test(u.status);
    const billed=sum(state.units,u=>Math.round(u.amount*100)),collected=sum(state.units.filter(paid),u=>Math.round(u.amount*100));
    return {...rows,summary,period,plans,billed,collected,rate:pct(collected,billed),last};
  }
  function scores(d){
    const s=d.summary,plans=d.plans.filter(w=>w.date.slice(0,7)<=d.period);
    const rows=[
      ['Tahsilat',d.rate,'Kasım 2026 · '+money(d.collected)+' tahsilat','dues'],
      ['Mali kontrol',pct(s.expenseCount-s.mismatchCount-s.missingEvidence,s.expenseCount),'Tutarı belge özetiyle eşleşen masraflar','expenses'],
      ['Belge düzeni',pct(s.expenseCount-s.missingEvidence,s.expenseCount),'Belge özeti bulunan masraflar','expenses'],
      ['Planlı bakım',pct(plans.filter(w=>w.status==='completed').length,plans.length),'Dönem sonuna kadarki işlerin tamamlanma oranı','annual'],
      ['Karar kayıtları',pct(d.meetings.length-s.missingBookReferences,d.meetings.length),'Defter referansı girilmiş toplantılar','governance']
    ];
    const active=rows.filter(r=>r[1]!==null);
    return {rows,total:active.length?Math.round(sum(active,r=>r[1])/active.length):'—',count:active.length};
  }
  function link(){
    const admin=state.role==='admin';
    let score='↗';
    if(admin)try{score=scores(data()).total;}catch{}
    return `<button type="button" data-go="studio" class="ys-launch"><span class="ys-badge">${score}${admin?'<small>/100</small>':''}</span><span><strong>${admin?'Yönetim Merkezi':'Aidatım nereye gidiyor?'}</strong><small>${admin?'Bina puanı, teklifler ve nakit akışı':'Ortak giderlerin dağılımını gör'}</small></span>${icon('arrow',20)}</button>`;
  }
  function health(d){
    const s=scores(d);
    return `<div class="ys-grid"><div><section class="ys-hero"><div class="ys-ring" style="--p:${Number(s.total)||0}%"><strong>${s.total}</strong><small>/ 100</small></div><div><small>BİNA SAĞLIK PUANI</small><h2>${s.count} ölçüt değerlendirildi</h2><p>Verisi olan ölçütlerin eşit ağırlıklı ortalaması. Resmî denetim sonucu değildir.</p></div></section>
      ${card('Öncelikli işler',s.rows.filter(x=>x[1]!==null&&x[1]<100).sort((a,b)=>a[1]-b[1]).map(x=>route(({dues:'Açık aidatları incele',expenses:'Masrafı ve belgeyi kontrol et',annual:'Planlı işleri gözden geçir',governance:'Defter referansı ekle'})[x[3]],x[3])).filter((v,i,a)=>a.indexOf(v)===i).join('')||'<p>Verisi olan başlıklarda eksik görünmüyor.</p>')}
      </div>${card('Puanın ayrıntıları',s.rows.map(([name,n,note,to])=>`<button class="ys-stat" data-go="${to}">${item(name,n===null?'Veri yok':n+'/100',note)}${n===null?'':`<progress value="${n}" max="100"></progress>`}</button>`).join(''))}</div>`;
  }
  function categories(d){
    const cats={'Temizlik':/temiz|hijyen/,'Enerji':/elektrik|dogal ?gaz/,'Asansör':/asansor/,'Personel':/maas|personel/,'Bakım':/bakim|onarim|tadilat/,'Su':/\bsu\b/};
    const totals={};
    for(const e of d.expenses){
      const name=Object.keys(cats).find(k=>cats[k].test(fold(e.title)))||'Diğer';
      totals[name]=(totals[name]||0)+e.amountCents;
    }
    return {period:d.period,rows:Object.entries(totals).sort((a,b)=>b[1]-a[1])};
  }
  function share(d){
    const pub=JSON.parse(localStorage.getItem(publicKey)||'null');
    const sample={period:'2026-12',rows:[['Asansör',850000],['Enerji',1275000],['Temizlik',320000]]};
    const report=d?categories(d):pub||sample;
    const base=d?200000:Math.round((residentUnit()?.amount||0)*100);
    const total=sum(report.rows,r=>r[1]);
    let acc=0;
    const rows=report.rows.map(([name,n])=>{
      const before=Math.round(acc/total*base);acc+=n;
      return item(name,money(Math.round(acc/total*base)-before),'%'+(n/total*100).toLocaleString('tr',{maximumFractionDigits:1})+' · Bina toplamı '+money(n))+`<progress max="${total}" value="${n}"></progress>`;
    }).join('');
    return `<div class="ys-grid"><div>${card(d?'Sakin ekranı önizlemesi':'Aidatım nereye gidiyor?',`<div class="ys-big">${money(base)}</div><p>${d?'Örnek aidat':'Kasım 2026 aidatınız'} · ${label(report.period)} gider oranlarıyla örnek hesap. Gerçek ödeme dağılımını veya borcu göstermez.</p>${!pub&&!d?'<p>Yönetim henüz paylaşım yapmadı. Örnek dağılım gösteriliyor.</p>':''}`)}
      ${d?card('Sakinlerle paylaş',`<p>Gider başlıklarından otomatik gruplandı. Yalnızca dönem ve kategori toplamları bu tarayıcıdaki sakin ekranına aktarılır. Son paylaşımın yerini alır.</p>${total?button('Dağılımı paylaş','publish','','solid'):''}${pub?button(label(pub.period)+' paylaşımını kaldır','unpublish'):''}`):route('Aidat ve ödemeler','dues')}</div>
      ${card('Giderlere göre dağılım',rows||'<p>Bu dönemde gider yok.</p>',label(report.period)+' · '+money(total))}</div>`;
  }
  const fileInput=`<label>Belge ekle · PDF, JPG, PNG veya WebP<input type="file" name="file" accept="application/pdf,image/jpeg,image/png,image/webp"></label><small>10 MB sınırı. Dosyalar yalnızca bu tarayıcıda saklanır. Örnek belgeler kullanın.</small>`;
  const download=r=>r.file?`<button class="ys-btn" type="button" data-scan-download="${h(r.file)}">Belgeyi indir</button>`:'';
  const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Istanbul'});
  function memory(){
    const entries=snapshot.memory.slice().sort((a,b)=>b.date.localeCompare(a.date));
    return `<div class="ys-grid">${card('Hafızaya ekle',`<form data-studio="memory"><label>Kayıt türü<select name="kind">${types.map(t=>`<option>${t}</option>`).join('')}</select></label>
      ${field('title','Başlık','','text','required') }${field('date','Tarih',today(),'date','required') }${field('expiry','Bitiş veya kontrol tarihi','','date')}
      <label>Açıklama<textarea name="note" maxlength="1800" placeholder="Firma, işlem, garanti veya teslim bilgileri"></textarea></label>${fileInput}${submit('Arşive kaydet')}</form>`)}
      ${card('Bina geçmişi',`<label>Kayıt ara<input type="search" data-archive placeholder="Örn. asansör veya garanti"></label><p data-none ${entries.length?'hidden':''}>Kayıt bulunamadı.</p>`+entries.map(r=>`<article data-entry><small>${h(r.kind)} · ${dateTR(r.date)}</small><h3>${h(r.title)}</h3><p>${h(r.note)}</p>${r.expiry?`<b>${r.expiry<today()?'Tarih geçti':'Kontrol'} · ${dateTR(r.expiry)}</b>`:''}<div>${download(r)}${button('Kaldır','remove',r.id)}</div></article>`).join(''),entries.length+' arşiv kaydı')}</div>`;
  }
  function offers(){
    const groups=new Map();
    for(const r of snapshot.offers){
      const k=fold(r.project.trim());
      if(!groups.has(k))groups.set(k,[]);
      groups.get(k).push(r);
    }
    const list=[...groups.values()].map(rows=>{
      rows.sort((a,b)=>a.price-b.price);
      return card(h(rows[0].project),rows.map((r,i)=>`<article>${item(r.title,money(r.price),!i?(rows.length>1?'En düşük tutar':'Tek teklif'):'Fark '+money(r.price-rows[0].price))}
      <p>${h(r.scope)}</p><small>Garanti · ${h(r.warranty||'Belirtilmedi')}<br>Ödeme · ${h(r.terms||'Belirtilmedi')}</small>
      ${download(r)}${button('Kaldır','remove',r.id)}</article>`).join('')+print(),rows.length+' teklif · KDV dahil tutara göre sıralı');
    }).join('');
    return `<div class="ys-grid"><div class="ys-no-print">${card('Teklif ekle',`<form data-studio="offers">
      ${field('project','İş adı',snapshot.offers.at(-1)?.project||'','text','required placeholder="Örn. Dış cephe boyası"')}
      ${fileInput}<div>${button('Belgeyi oku','extract')}</div><small data-read role="status"></small><textarea hidden data-text readonly aria-label="Teklif metni"></textarea>
      ${field('title','Firma','','text','required') }${cash('price','KDV dahil toplam (TL)','')}
      <label>İş kapsamı ve malzeme<textarea required name="scope" maxlength="1200"></textarea></label>
      ${field('warranty','Garanti süresi') }${field('terms','Ödeme koşulları') }${submit('Teklifi karşılaştırmaya ekle')}</form>`,'Aynı iş adıyla teklifleri tek tek ekleyin. Okunan alanları kaydetmeden önce doğrulayın.')}</div>
      <div class="ys-report">${list||card('Teklif karşılaştırması','<p>İlk teklifi eklediğinizde fiyat, malzeme, garanti ve ödeme koşulları burada yer alır. Her işi kendi grubunda karşılaştırın.</p>')}</div></div>`;
  }
  function handover(){
    const r=snapshot.handover;
    const count=checks.filter((_,i)=>r['ok'+i]).length;
    const nav=`<small>ADIM ${step+1} / 3 · ${['Taraflar ve hesaplar','Teslim listesi','Tutanak'][step]}</small><progress value="${step+1}" max="3"></progress>`;
    const back=button('Geri','back');
    if(step===0)return card('Devir bilgileri',nav+`<form data-studio="handover"><div class="ys-grid">
      ${field('from','Devreden yönetici',r.from,'text','required') }${field('to','Devralan yönetici',r.to,'text','required') }
      ${field('date','Devir tarihi',r.date||today(),'date','required') }${cash('cash','Kasa (TL)',r.cash??'0') }${cash('bank','Banka (TL)',r.bank??'0') }
      ${cash('debt','Borç (TL)',r.debt??'0') }${cash('owed','Alacak (TL)',r.owed??'0') }</div>${submit('Kaydet ve devam et')}</form>`);
    if(step===1)return card('Teslim edilenleri işaretleyin',nav+`<form data-studio="handover">
      ${checks.map((x,i)=>`<label class="ys-check"><input type="checkbox" name="ok${i}" ${r['ok'+i]?'checked':''}>${x}</label>`).join('')}
      <label>Eksikler ve açıklamalar<textarea name="note" maxlength="2000">${h(r.note)}</textarea></label>
      <div>${back}${submit('Tutanağı hazırla')}</div></form>`);
    return card('Çınar Park Sitesi · Devir teslim tutanağı',`<div class="ys-no-print">${nav}</div><p>${dateTR(r.date)} · Taslak · ${checks.length-count} eksik kalem</p>
      ${item('Devreden',r.from)}${item('Devralan',r.to)}
      ${['Kasa','Banka','Borç','Alacak'].map((x,i)=>item(x,money(amount(r[['cash','bank','debt','owed'][i]])))).join('')}
      ${checks.map((x,i)=>item(x,r['ok'+i]?'Teslim edildi':'Eksik')).join('')}<p>${h(r.note)}</p>
      <div class="ys-sign">Devreden · imza __________________<br>Devralan · imza __________________</div>
      ${back}${print()}${button('Hafızaya kaydet','record')}`);
  }
  function amount(t){
    const v=/^0([.,]00?)?$/.test(t)?0:governanceDomain.parseMoney(t);
    if(v>1e13)throw Error('Tutar hesap sınırını aşıyor.');
    return v;
  }
  function flow(d){
    const r=snapshot.flow, start=r.start||month(d.period,1), rate=Number(r.rate??d.rate??0);
    const income=r.income??fmt(d.billed),cost=r.cost??fmt(d.summary.totalExpenseCents);
    const expected=Math.round(amount(income)*rate/100);
    let balance=amount(r.open||'0'),alert='',unknown=0;
    const months=Array.from({length:6},(_,i)=>{
      const p=month(start,i);
      const works=d.plans.filter(w=>w.date.startsWith(p)&&w.status!=='completed');
      unknown+=works.filter(w=>w.budgetCents==null).length;
      const extra=sum(works,w=>w.budgetCents||0);
      balance+=expected-amount(cost)-extra;
      if(!Number.isSafeInteger(balance))throw Error('Bütçe hesap sınırını aşıyor.');
      if(balance<0&&!alert)alert=label(p)+' · '+money(-balance)+' tahmini açık';
      return `<article class="${balance<0?'ys-negative':''}">${item(label(p),money(balance),'Planlı işler '+money(extra))}<small>${works.map(w=>h(w.title)+(w.budgetCents==null?' (bütçesiz)':'')).join(' · ')}</small></article>`;
    }).join('');
    return `<div class="ys-grid">${card('Senaryoyu düzenle',`<form data-studio="flow">
      ${field('start','İlk ay',start,'month','required min="2000-01" max="2101-01"') }${cash('open','Başlangıç bakiyesi (TL)',r.open??'0')}
      ${cash('income','Aylık aidat tahakkuku (TL)',income)}${field('rate','Tahsilat oranı (%)',rate,'number','required min="0" max="100" step="0.1"')}
      ${cash('cost','Düzenli aylık gider (TL)',cost)}${submit('Tahmini güncelle')}</form>`,
      'İlk değerler Kasım 2026 aidatları ve seçili ayın tüm giderlerinden gelir. Tek seferlik ve planla çakışan giderleri çıkarın. Kaydedilen varsayımlar siz değiştirene kadar sabit kalır.')}
      ${card('6 aylık tahmini bakiye',`<div class="ys-notice">${alert||'Bu senaryoda açık görünmüyor.'}</div><p>Beklenen aylık tahsilat ${money(expected)}. Bütçesi girilmemiş ${unknown} iş hesaba katılmadı.</p>${months}${route('İş planına git','annual')}${print()}`)}</div>`;
  }
  const examples=['Bu ay neden daha fazla harcadık?','Aidatı gecikenler kimler?','Denetimde hangi belgeler eksik?','Asansör bakımı için karar taslağı hazırla','Yarınki toplantı için imza listesi','Gelecek ay para yetecek mi?','Elektrik faturasını geçen ayla karşılaştır'];
  // Local nearest-example classifier for short paraphrases. Never executes a write.
  const samples=[
    ['harcama','giderler neden yükseldi','aylık maliyetleri incele','bu ay ne kadar harcadık','faturaları karşılaştır','bina masrafları'],
    ['gecik','kimin borcu var','aidatını ödemeyen daireler','kim ödeme yapmadı','tahsilat durumu'],
    ['denet','eksik evrakları göster','hangi belgeler yok','defterde eksik ne var','denetçi raporu'],
    ['karar','kurula sunulacak öneri hazırla','karar taslağı','oylama aç','gündeme ekle'],
    ['imza','toplantıya katılacakların listesi','imza çizelgesi','hazirun listesi','yoklama kağıdı'],
    ['nakit','kasada para yeter mi','gelecek ay bütçe açığı','altı aylık tahmin','para yetecek mi']
  ];
  function classify(input){
    const features=t=>new Set(fold(t).match(/[a-z0-9]+/g)?.flatMap(w=>w.length<3?[]:Array.from({length:w.length-2},(_,i)=>w.slice(i,i+3)))||[]);
    const x=features(input);
    let best='',score=0.48;
    for(const [intent,...entries] of samples){
      for(const text of entries){
        const y=features(text),hits=[...x].filter(g=>y.has(g)).length;
        const similarity=hits/Math.sqrt(x.size*y.size);
        if(hits>=5&&similarity>score){score=similarity;best=intent;}
      }
    }
    return best;
  }
  function reply(d,q){
    const t=fold(q)+' '+classify(q);
    if(/imza|hazirun|katilim list/.test(t))return `<h3>Çınar Park Sitesi · Katılım çizelgesi</h3><p>${/yarin/.test(t)?dateTR(new Date(Date.parse(today())+86400000).toISOString().slice(0,10)):'Tarih __________'} · Malik ve temsil bilgileri kontrol edilerek doldurulacak taslak.</p><table><thead><tr><th>Bölüm</th><th>Malik / vekil</th><th>Arsa payı</th><th>İmza</th></tr></thead><tbody>${state.units.map(u=>`<tr><td>${h(u.unit)}</td><td></td><td></td><td></td></tr>`).join('')}</tbody></table>${print()}${route('Toplantı evrakları','paperwork')}`;
    if(/karar|oylama|gundem/.test(t)){
      const subject=q.replace(/\s+(için|konusunda|hakkında|karar|oylama|gündem)\s+.*/iu,'').trim();
      return `<h3>Karar önerisi · Taslak</h3><p data-proposal>${h(subject)} konusunun görüşülmesi, kapsam ve maliyetin değerlendirilmesi, uygun bulunursa harcama üst sınırının, yetkili kişinin ve uygulama takviminin kurulca belirlenmesi önerilir.</p><p>Üst sınır __________ TL · Yetkili __________ · Tarih __________</p>${button('Oylama taslağını aç','draft') }${print()}`;
    }
    if(/eksik|denet|evrak|belge/.test(t))return d.expenses.filter(e=>!e.evidence||e.evidence.amountCents!==e.amountCents).map(e=>item(e.title,e.evidence?'Tutar farkı':'Özet eksik',money(e.amountCents))).join('')+item('Defter referansı eksik',d.summary.missingBookReferences)+route('Masrafları aç','expenses');
    if(/yete|acik|nakit|gelecek|kasa/.test(t))return '<p>Altı aylık tahmini incelemek için başlangıç bakiyesini kontrol edin.</p>'+button('Nakit tahminine git','tab','flow');
    if(/aidat|gecik|odemeyen|borc|tahsil/.test(t)){
      const late=state.units.filter(u=>u.status==='Gecikti');
      return '<p>Yalnızca Kasım 2026 dönemi var. Art arda kaç ay ödenmediği belirlenemiyor.</p>'+item('Geciken aidatlar',money(sum(late,u=>u.amount*100)))+late.map(u=>item(u.unit,money(u.amount*100))).join('')+route('Aidat takibi','dues');
    }
    if(/teklif|firma fiyat/.test(t))return button('Teklifleri karşılaştır','tab','offers');
    if(/fatura/.test(t)&&/karsilastir|kiyas|fark/.test(t)){
      const docs=d.expenses.filter(e=>e.evidence);
      const selected=docs.filter(e=>t.includes(fold(e.evidence.reference))||fold(e.title).split(' ').some(w=>w.length>4&&t.includes(w)));
      return (selected.length?selected:docs).map(e=>{
        const last=d.last.filter(x=>x.evidence&&fold(x.supplier)===fold(e.supplier));
        return item(e.title,money(e.evidence.amountCents),e.evidence.reference+' · '+(last.length===1?'Önceki ay '+money(last[0].evidence.amountCents)+' · Fark '+money(e.evidence.amountCents-last[0].evidence.amountCents):last.length?'Aynı firmadan birden fazla önceki belge var.':'Önceki ay aynı firmaya ait belge yok.'));
      }).join('')+(!docs.length?'<p>Bu dönemde belge özeti bulunamadı.</p>':'')+route('Masraflar','expenses');
    }
    if(/masraf|harca|gider|fatura|artti|artis|kiyas|karsilastir/.test(t)){
      const sets=new Map();
      for(const [arr,i] of [[d.expenses,0],[d.last,1]])for(const e of arr){
        const k=fold(e.supplier);
        if(!sets.has(k))sets.set(k,[0,0,e.supplier]);
        sets.get(k)[i]+=e.amountCents;
      }
      const matches=[...sets.values()].filter(r=>fold(r[2]).split(/\s+/).some(w=>w.length>3&&t.includes(w)));
      const rows=matches.length?matches:[...sets.values()];
      return item(label(d.period),money(d.summary.totalExpenseCents),'Tüm masraflar')+
        (!d.last.length||!d.expenses.length?'<p>İki ayda da kayıt olmadan değişim hesaplanamaz.</p>':'<p>Önceki aya göre tedarikçi toplamlarındaki değişim. Tekil fatura veya birim fiyat farkı değildir.</p>')+
        rows.sort((a,b)=>(b[0]-b[1])-(a[0]-a[1])).map(([a,b,k])=>item(k,money(a),d.last.length&&d.expenses.length?'Değişim '+money(a-b):'Seçili ay')).join('')+route('Masraflar','expenses');
    }
    return '<p>Bu soruyu kayıtlarla yanıtlayamadım. Aşağıdaki örneklerden birini seçin.</p>';
  }
  function assistant(d){
    return `<div class="ys-grid"><div>${card('Yönetir AI',`<form data-studio="ask"><textarea aria-label="Sorunuz" required name="ask" maxlength="300" placeholder="Binanın giderleri hakkında bir soru yazın…">${h(question)}</textarea>${submit('Sor')}</form>`,'Cihazda çalışan örnek ve kural tabanlı asistan · Yalnızca desteklenen konuları ve kayıtları kullanır.')}
      ${card('Hızlı sorular',examples.map(x=>button(x,'ask',x)).join(''))}</div><div class="ys-report">${card('Çınar Park Sitesi',question?reply(d,question):'<p>Aidatları, giderleri veya eksik belgeleri sorun. Toplantı için yazdırılabilir bir taslak da hazırlayabilirsiniz.</p>',label(d.period))}</div></div>`;
  }
  function page(){
    try{
      const admin=state.role==='admin';
      if(!admin&&state.role!=='resident')return '';
      if(admin)read();
      const content=admin?({score:health,share,ask:assistant,offers,memory,handover,flow})[tab](data()):share(null);
      return `<div class="ys"><div class="ys-title"><div><small>ÇINAR PARK SİTESİ · DEMO</small><h1>${admin?'Yönetim Merkezi':'Ortak giderler'}</h1></div>
        ${admin?`<label>Masraf dönemi<input id="governance-period" type="month" value="${h(state.governancePeriod)}" min="2000-01" max="2100-12"></label>`:''}</div>
        ${admin?`<nav aria-label="Yönetim araçları">${Object.entries(tabs).map(([k,name])=>`<button type="button" data-ys="tab" data-value="${k}" aria-pressed="${k===tab}">${icon(signs[k],18)}${name}</button>`).join('')}</nav>`:''}
        <div data-ys-error role="alert" hidden></div><div class="ys-content">${content}</div></div>`;
    }catch(e){return '<div class="ys"><p>Kayıtlar açılamadı. '+h(e.message)+'</p></div>';}
  }
  function fail(e){
    const box=document.querySelector('[data-ys-error]');
    if(box){box.hidden=false;box.textContent=e.message;box.scrollIntoView({block:'center'});}
  }
  function refresh(msg){
    render();
    document.querySelector('.ys-content')?.scrollIntoView({block:'nearest'});
    if(msg)toast(msg);
  }
  function guard(){return state.page==='studio'&&state.role==='admin';}
  function validate(values){
    if(Object.values(values).some(v=>typeof v==='string'&&v.length&&!v.trim()))throw Error('Boşluklardan oluşan alanları düzeltin.');
  }
  document.addEventListener('submit',async e=>{
    const f=e.target;
    if(!f.matches('[data-studio]'))return;
    e.preventDefault();
    if(!guard()||f.dataset.busy)return;
    const type=f.dataset.studio;
    const v=Object.fromEntries(new FormData(f)),file=v.file;
    delete v.file;
    let fileId;
    try{
      validate(v);
      if(type==='ask'){question=v.ask;refresh();document.querySelector('.ys-report').scrollIntoView({block:'start'});return;}
      if(type==='flow'){
        ['open','cost','income'].forEach(k=>amount(v[k]));
        save({...snapshot,flow:v});
      }
      if(type==='handover'){
        if(!step){
          ['cash','bank','debt','owed'].forEach(k=>amount(v[k]));
          if(fold(v.from.trim())===fold(v.to.trim()))throw Error('İki farklı yönetici girin.');
        }
        const previous={...snapshot.handover};
        if(step)checks.forEach((_,i)=>delete previous['ok'+i]);
        save({...snapshot,handover:{...previous,...v}});
        step++;
      }
      if(type==='memory'||type==='offers'){
        if(type==='offers')v.price=governanceDomain.parseMoney(v.price);
        if(v.expiry&&v.expiry<v.date)throw Error('Kontrol tarihi kayıt tarihinden önce olamaz.');
        if(file?.size){
          if(file.size>10000000||!['image/jpeg','image/png','image/webp','application/pdf'].includes(file.type))throw Error('PDF, JPG, PNG veya WebP seçin. Üst sınır 10 MB.');
          fileId=crypto.randomUUID();
          f.dataset.busy='yes';
          const old=raw;
          f.querySelectorAll('input,button,select,textarea').forEach(x=>x.disabled=true);
          await YonetirScan.store(fileId,file);
          if(!f.isConnected||old!==raw||!guard())throw Error('Form değişti. Yeniden deneyin.');
        }
        save({...snapshot,[type]:[...snapshot[type],{...v,id:crypto.randomUUID(),file:fileId}]});
        fileId=null;
      }
      refresh('Bu tarayıcıya kaydedildi.');
    }catch(err){
      if(fileId)YonetirScan.remove(fileId).catch(()=>{});
      fail(err);
    }finally{delete f.dataset.busy;f.querySelectorAll('input,button,select,textarea').forEach(x=>x.disabled=false);}
  });
  document.addEventListener('input',e=>{
    if(e.target.matches('[data-archive]')){
      const rows=[...document.querySelectorAll('.ys [data-entry]')];
      rows.forEach(el=>el.hidden=!fold(el.textContent).includes(fold(e.target.value)));
      document.querySelector('.ys [data-none]').hidden=rows.some(x=>!x.hidden);
    }
  });
  document.addEventListener('click',async e=>{
    const b=e.target.closest('[data-ys]');
    if(!b||!guard())return;
    const {ys:a,value:v}=b.dataset;
    try{
      if(a==='tab'){tab=v;refresh();window.scrollTo(0,0);}
      if(a==='ask'){question=v;refresh();document.querySelector('.ys-report').scrollIntoView({block:'start'});}
      if(a==='draft'){
        const text=document.querySelector('[data-proposal]').textContent;
        if(decisionVotingController.startDraft({title:question.slice(0,120),description:text,assistantId:question}))go('decisions');
      }
      if(a==='back'){step=Math.max(0,step-1);refresh();}
      if(a==='print')window.print();
      if(a==='publish'){localStorage.setItem(publicKey,JSON.stringify(categories(data())));refresh('Sakin ekranındaki dağılım güncellendi.');}
      if(a==='unpublish'){localStorage.removeItem(publicKey);refresh('Paylaşım kaldırıldı.');}
      if(a==='record'){
        const r=snapshot.handover;
        const note=[r.from+' → '+r.to,'Kasa '+r.cash+' TL · Banka '+r.bank+' TL · Borç '+r.debt+' TL · Alacak '+r.owed+' TL',...checks.map((x,i)=>x+' — '+(r['ok'+i]?'Teslim edildi':'Eksik')),r.note].join('\n');
        const record={kind:'Devir belgesi',date:r.date,title:'Devir teslim taslağı',id:crypto.randomUUID(),note};
        save({...snapshot,memory:[...snapshot.memory,record]});step=0;tab='memory';refresh('Taslak arşivlendi.');
      }
      if(a==='remove'&&['offers','memory'].includes(tab)){
        const r=snapshot[tab].find(x=>x.id===v);
        if(!r||!confirm('Bu kayıt ve varsa ekli dosyası kaldırılsın mı?'))return;
        save({...snapshot,[tab]:snapshot[tab].filter(x=>x.id!==v)});
        if(r.file)await YonetirScan.remove(r.file);
        refresh();
      }
      if(a==='extract'){
        const f=b.form,file=f.elements.file.files[0],msg=f.querySelector('[data-read]');
        if(!file)throw Error('Önce teklif belgesini seçin.');
        b.disabled=true;msg.textContent='Belge okunuyor…';
        try{
          const text=await YonetirScan.extract(file,s=>msg.textContent=s);
          if(!f.isConnected||file!==f.elements.file.files[0])return;
          const out=f.querySelector('[data-text]');
          out.hidden=false;out.value=text.slice(0,30000);
          const parsed=YonetirScan.parse(text.replace(/^(?:teklif (?:bedeli|tutarı)|kdv dahil toplam)/gim,'GENEL TOPLAM'));
          const company=text.match(/^(?:firma|tedarikçi)\s*[:\-]\s*(.+)/im);
          if(company)parsed.supplier=company[1];
          const line=re=>text.split('\n').find(x=>re.test(fold(x)))?.trim();
          const values={title:parsed.supplier,price:parsed.amount,scope:line(/malzeme|kapsam/),warranty:line(/garanti/),terms:line(/odeme|taksit/)};
          for(const k in values)if(values[k]&&!f.elements[k].value)f.elements[k].value=values[k].slice(0,180);
          msg.textContent='Okunan bilgileri doğrulayın. Eksik alanları tamamlayın.';
        }catch(err){msg.textContent='Belge okunamadı. En fazla 3 sayfa veya elle giriş kullanın.';}
        finally{b.disabled=false;}
      }
    }catch(err){fail(err);}
  });
  return {page,link,score(){try{return state.role==='admin'?scores(data()).total:'—';}catch{return '—';}},reset(){step=0;question='';tab='score';snapshot=null;raw=null;}};
};
