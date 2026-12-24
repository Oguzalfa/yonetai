(function(){
  'use strict';
  function parse(text){
    const lines=text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
    const fold=s=>s.toLocaleUpperCase('tr').replace(/İ/g,'I').normalize('NFD').replace(/\p{M}/gu,'');
    let rank=0;
    const result={};
    for(const raw of lines){
      const line=fold(raw);
      const ref=line.match(/(?:FIS|FATURA|BELGE|MAKBUZ)\s*(?:NO(?:SU)?|NUMARASI|#)\s*[:.#-]*\s*([A-Z0-9][A-Z0-9/-]{1,39})/);
      if(ref)result.reference=ref[1];
      const date=line.match(/\b(\d{2})[./-](\d{2})[./-](20\d\d)\b/);
      if(date&&(!result.date||/FATURA TARIHI|DUZENLEME TARIHI/.test(line))&&!/VADE|SON ODEME/.test(line)){
        const value=[date[3],date[2],date[1]].join('-');
        if(!isNaN(Date.parse(value))&&new Date(value).toISOString().startsWith(value))result.date=value;
      }
      if(!result.supplier&&/[A-Z]{3}/.test(line)&&!/^(E[- ]?)?(ARSIV|FATURA|BELGE|FIS|MAKBUZ|TARIH|SAAT|TOP|KDV|VKN|TCKN|SAYIN|TEL|VERGI|WWW|ODE|ARA TOP)/.test(line)){
        result.supplier=raw.replace(/^(satıcı|firma|tedarikçi)\s*:\s*/iu,'').slice(0,160);
      }
      const amount=line.match(/(?:\d{1,3}(?:[. ]\d{3})+|\d+)[,.]\d{2}(?!\d)/g)?.at(-1);
      if(!amount)continue;
      const money=amount.slice(0,-3).replace(/[. ]/g,'')+','+amount.slice(-2);
      if(/KDV/.test(line)&&!/DAHIL|HARIC/.test(line)){
        if(!result.tax||/TOP/.test(line))result.tax=money;
        continue;
      }
      if(/ARA\s*TOP|HARIC|ISKONTO|INDIRIM|MATRAH|MAL HIZMET|DEVIR/.test(line))continue;
      const score=/ODENECEK/.test(line)?4:/GENEL TOPLAM|VERGILER DAHIL|KDV DAHIL/.test(line)?3:/^TOPLAM/.test(line)?2:0;
      if(score>rank){rank=score;result.amount=money;}
    }
    result.title=['Temizlik','Elektrik','Asansör','Doğalgaz','Kırtasiye','Bakım','Onarım','İnternet'].find(s=>fold(text).includes(fold(s)));
    if(result.title)result.title+=' gideri';
    return result;
  }
  if(typeof window==='undefined'){module.exports=parse;return;}
  function panel(kind){
    return '<details data-scan><summary>Fiş / fatura oku</summary>'+
      '<p>Fotoğraf veya PDF seçin. En fazla 10 MB ve 3 sayfa. Belge bu cihazda okunur. Paylaşılan cihazlarda yalnızca örnek belge kullanın.</p>'+
      '<input aria-label="Belge seç" type="file" accept="image/jpeg,image/png,image/webp,application/pdf">'+
      '<p role="status" aria-live="polite"></p><img hidden alt="Belge önizlemesi">'+
      '<label hidden data-save><input type="checkbox"> Dosyayı bu tarayıcıda masrafla sakla</label>'+
      '<label>Okunan metin veya yapıştırdığınız belge metni<textarea rows="3" maxlength="30000" placeholder="Fiş metnini buraya da yapıştırabilirsiniz"></textarea></label>'+
      '<button type="button" class="btn" data-fill>Alanları doldur</button> <button type="button" class="btn" data-clear>Temizle</button>'+
      '<p>Aktarım dolu alanların üzerine yazabilir. Kaydetmeden önce bilgileri belgeyle karşılaştırın.</p></details>'+
      (kind==='expense'?'<label class="field" hidden data-ref>Fiş / fatura no<input name="scanRef" maxlength="100"></label>':'');
  }
  function dbAction(operation,key,value){
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open('yonetir-receipts',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('files');
      req.onerror=()=>reject(req.error);
      req.onsuccess=()=>{
        const db=req.result,tx=db.transaction('files',operation==='get'?'readonly':'readwrite');
        const files=tx.objectStore('files');
        const query=operation==='put'?files.put(value,key):files[operation](key);
        tx.oncomplete=()=>resolve(query.result);
        tx.onabort=()=>reject(tx.error);
        db.close();
      };
    });
  }
  window.YonetirScan={panel,parse,extract,store:(key,file)=>dbAction('put',key,file),remove:key=>dbAction('delete',key)};
  const root=location.origin+'/reader/';
  let loading;
  async function ocr(canvas,job){
    job.status('Türkçe okuma motoru hazırlanıyor…');
    if(!window.Tesseract){
      loading ||= new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.src=root+'tesseract.min.js';
        script.onload=resolve;
        script.onerror=()=>{loading=null;reject(new Error());};
        document.head.append(script);
      });
      await loading;
    }
    if(!job.worker)job.worker=await Tesseract.createWorker('tur',1,{
      workerPath:root+'worker.min.js',corePath:root.slice(0,-1),langPath:root.slice(0,-1),
      gzip:false,workerBlobURL:false,errorHandler:()=>job.fail(),
      logger:m=>{if(m.status==='recognizing text')job.status('Metin okunuyor · %'+Math.round(m.progress*100));}
    });
    if(job.cancelled){job.worker.terminate();return '';}
    return (await job.worker.recognize(canvas)).data.text;
  }
  async function read(file,job){
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    if(file.type!=='application/pdf'){
      const bitmap=await createImageBitmap(file);
      const scale=Math.min(2,2300/Math.max(bitmap.width,bitmap.height));
      canvas.width=bitmap.width*scale;
      canvas.height=bitmap.height*scale;
      ctx.fillStyle='#fff';
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
      bitmap.close();
      job.preview(canvas);
      return ocr(canvas,job);
    }
    const pdf=await import('/reader/pdf.min.mjs');
    pdf.GlobalWorkerOptions.workerSrc=root+'pdf.worker.min.mjs';
    job.pdf=pdf.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,maxImageSize:18000000});
    const doc=await job.pdf.promise;
    if(doc.numPages>3)throw new RangeError();
    let text='';
    for(let i=1;i<=doc.numPages&&!job.cancelled;i++){
      const page=await doc.getPage(i);
      let line='',y;
      for(const item of (await page.getTextContent()).items){
        if(Math.abs(item.transform[5]-y)>4)line+='\n';
        line+=item.str+(item.hasEOL?'\n':' ');
        y=item.transform[5];
      }
      const scanned=!line.trim()||!/\d[,.]\d\d/.test(line);
      if(i===1||scanned){
        const size=page.getViewport({scale:1});
        const viewport=page.getViewport({scale:(scanned?2200:900)/Math.max(size.width,size.height)});
        canvas.width=viewport.width;
        canvas.height=viewport.height;
        await page.render({canvasContext:ctx,viewport}).promise;
        if(i===1)job.preview(canvas);
      }
      text+='\n'+(scanned?await ocr(canvas,job):line);
    }
    return text;
  }
  async function extract(file,status){
    if(file.size>10000000||!['image/jpeg','image/png','image/webp','application/pdf'].includes(file.type))throw Error('10 MB altında PDF, JPG, PNG veya WebP seçin.');
    const job={status,preview:()=>{}};
    const timeout=new Promise((_,reject)=>{job.fail=()=>reject(Error('Belge okunamadı. Elle girin.'));});
    const timer=setTimeout(job.fail,90000);
    try{return await Promise.race([read(file,job),timeout]);}
    finally{clearTimeout(timer); job.cancelled=true; job.worker?.terminate(); job.pdf?.destroy();}
  }
  function undo(panel){
    for(const [field,original,applied] of panel.changes||[]){
      if(field.value===applied)field.value=original;
    }
    panel.changes=[];
  }
  function reset(panel){
    undo(panel);
    panel.job?.fail();
    panel.job=null;
    panel.scanFile=null;
    panel.querySelector('[data-save]').hidden=true;
    panel.querySelector('[type=checkbox]').checked=false;
    panel.querySelector('img').hidden=true;
    panel.querySelector('textarea').value='';
    panel.querySelector('[role=status]').textContent='';
    panel.querySelector('[data-fill]').disabled=false;
  }
  document.addEventListener('change',async event=>{
    const input=event.target,p=input.closest('[data-scan]');
    if(!p)return;
    const file=p.querySelector('[type=file]').files[0];
    if(input.type==='checkbox'){p.scanFile=input.checked?file:null;return;}
    if(input.type!=='file')return;
    reset(p);
    if(!file)return;
    const msg=p.querySelector('[role=status]'),button=p.querySelector('[data-fill]');
    if(file.size>10000000||!['image/jpeg','image/png','image/webp','application/pdf'].includes(file.type)){
      msg.textContent='10 MB altında JPG, PNG, WebP veya PDF seçin.';
      input.value='';
      return;
    }
    button.disabled=true;
    msg.textContent='Belge açılıyor…';
    const job=p.job={
      status:s=>{if(p.job===job&&!job.cancelled)msg.textContent=s;},
      preview:c=>{if(p.job===job&&!job.cancelled){const img=p.querySelector('img');img.src=c.toDataURL('image/jpeg',0.8);img.hidden=false;}}
    };
    const stop=new Promise((_,reject)=>{job.fail=()=>reject(new Error());});
    const timer=setTimeout(job.fail,90000);
    const watch=setInterval(()=>{if(!p.isConnected)job.fail();},500);
    try{
      const text=await Promise.race([read(file,job),stop]);
      if(p.job!==job)return;
      p.querySelector('[data-save]').hidden=false;
      p.querySelector('textarea').value=text.trim().slice(0,30000);
      job.status(text.trim()?'Metin hazır. Kontrol edip alanları doldurun.':'Metin bulunamadı. Elle girebilirsiniz.');
    }catch(err){
      job.status(err instanceof RangeError?'En fazla 3 sayfalık PDF seçin.':'Belge okunamadı. Daha net bir görsel seçin veya metni yapıştırın.');
    }finally{
      clearTimeout(timer);clearInterval(watch);
      job.cancelled=true;
      job.worker?.terminate();
      job.pdf?.destroy();
      if(p.job===job)button.disabled=false;
    }
  });
  document.addEventListener('click',async event=>{
    const el=event.target;
    if(el.dataset.scanDownload){
      try{
        const file=await dbAction('get',el.dataset.scanDownload);
        if(!el.isConnected)return;
        const link=document.createElement('a');
        link.href=URL.createObjectURL(file);
        link.download=file.name;
        link.click();
        setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      }catch{el.textContent='Dosya bu tarayıcıda bulunamadı';}
    }
    const p=el.closest('[data-scan]');
    if(!p)return;
    if(el.matches('[data-clear]')){reset(p);p.querySelector('[type=file]').value='';}
    if(!el.matches('[data-fill]'))return;
    const fields=p.closest('form').elements,r=parse(p.querySelector('textarea').value);
    const msg=p.querySelector('[role=status]');
    if(!Object.keys(r).some(k=>r[k])){msg.textContent='Bilgi bulunamadı. Alanları elle doldurun.';return;}
    undo(p);
    function fill(field,value){
      p.changes.push([field,field.value,value]);
      field.value=value;
    }
    if(fields.scanRef)fields.scanRef.closest('label').hidden=false;
    for(const key of ['date','supplier','amount','title','reference']){
      const field=fields.namedItem(key==='reference'&&fields.scanRef?'scanRef':key);
      if(field&&r[key])fill(field,r[key]);
    }
    const extra=[fields.body&&r.supplier,fields.body&&r.date,r.tax&&'KDV '+r.tax+' TL'].filter(Boolean).join(' · ');
    const note=fields.body||fields.note;
    if(extra&&!note.value.includes(extra))fill(note,[note.value,extra].filter(Boolean).join('\n'));
    msg.textContent=(r.amount?'Toplam '+r.amount+' TL. ':'Toplam bulunamadı. ')+
      (fields.date&&!fields.date.validity.valid?'Tarih seçili dönem dışında. ':'')+'Alanları kontrol edin.';
    (fields.scanRef||fields.reference).scrollIntoView({block:'center'});
  });
})();
