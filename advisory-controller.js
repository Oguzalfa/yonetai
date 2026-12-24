/* Coordinates the upper-tier service preview; never sends or executes external work. */
(function(root){
  'use strict';
  function create(host){
    var domain=root.YonetirAdvisory;
    var ui=root.YonetirAdvisoryUI.create(host.helpers);
    var key='yonetir-advisory-v1',error='',stale=false,selectedId=null,loadedRaw=null;
    var store=read();
    var roles=['admin','advisor','lawyer'];
    function context(){var plan=host.plan();return {tenantId:'demo-yonetir',buildingId:'cinar-park',role:host.state().role,actorName:host.actor(),planCode:plan.planCode,planVersion:plan.planVersion};}
    function read(){
      try{
        var raw=localStorage.getItem(key),data=raw===null?domain.createSeed():JSON.parse(raw);
        domain.validateStore(data);
        loadedRaw=raw;error='';stale=false;return data;
      }catch(problem){error='Danışmanlık kayıtları açılamadı. Önceki veriler korundu. '+problem.message;return null;}
    }
    function page(){
      if(!roles.includes(host.state().role))return '';
      if(!store||error)return host.helpers.title('YÖNETİM DANIŞMANLIĞI','Kayıtlar açılamadı','Mevcut dosyalar değiştirilmedi.')+'<div class="gov-form-error" role="alert">'+host.helpers.esc(error)+'</div><button type="button" class="btn" data-action="svcReload">Yeniden kontrol et</button>';
      try{return ui.page(store,context(),{selectedId:selectedId});}
      catch(problem){return '<div class="gov-form-error" role="alert">'+host.helpers.esc(problem.message)+'</div>';}
    }
    function modal(kind,id){
      if(!store||!roles.includes(host.state().role))return '';
      try{
        var active=host.state().modal;
        var prepared=kind==='newcase'&&active&&active.type==='svc:newcase'?active.prefill:undefined;
        return ui.modal(kind,store,context(),id,prepared);
      }catch(problem){host.toast(problem.message);return '';}
    }
    function startDraft(source){
      if(!['admin','advisor'].includes(host.state().role)){host.toast('Dosya taslağını yalnız yönetici veya danışman açabilir.');return false;}
      if(stale&&!host.state().modal)store=read();
      if(!store||error){host.toast('Önce danışmanlık kayıt deposunu kontrol edin.');return false;}
      try{
        var ctx=context();
        if(!root.YonetirPlans.hasFeature(ctx.planCode,'advisory.case_management',ctx.planVersion)){host.toast('Bu işlem için Premium danışmanlık kapsamı gerekir. Önceki dosyalar incelemeye açıktır.');return false;}
        var prepared=Object.freeze(domain.prepareDraft(source));
        host.openModal('svc:newcase',{prefill:prepared});
        return true;
      }catch(problem){host.toast(problem.message);return false;}
    }
    function action(name,id){
      if(!roles.includes(host.state().role))return;
      if(stale&&!host.state().modal)store=read();
      if(name==='svcReload'){store=read();host.render();return;}
      if(!store||error){host.toast('Önce danışmanlık kayıt deposunu kontrol edin.');return;}
      if(name==='svcSelect'){
        try{if(!domain.select(store,context()).cases.some(function(item){return item.id===id;}))return;}
        catch(problem){host.toast(problem.message);return;}
        selectedId=id;host.go('advisory');return;
      }
      var kinds={svcNewCase:'newcase',svcReview:'review',svcReminder:'reminder',svcCost:'cost',svcApprove:'approve',svcLegal:'legal',svcExternal:'external',svcPayment:'payment',svcClose:'close',svcNote:'note'};
      var kind=kinds[name];if(!kind)return;
      var ctx=context();
      if(!root.YonetirPlans.hasFeature(ctx.planCode,'advisory.case_management',ctx.planVersion)){host.toast('Bu işlem için Premium danışmanlık kapsamı gerekir. Önceki dosyalar incelemeye açıktır.');return;}
      var role=host.state().role;
      if(['review','reminder'].includes(kind)&&role!=='advisor')return;
      if(['legal','external'].includes(kind)&&role!=='lawyer')return;
      if(['approve','payment'].includes(kind)&&role!=='admin')return;
      if(['cost','note','close'].includes(kind)&&!['advisor','lawyer'].includes(role))return;
      if(kind==='newcase'&&!['admin','advisor'].includes(role))return;
      if(id)selectedId=id;
      host.openModal('svc:'+kind,{id:id});
    }
    function submit(formId,values){
      if(!store||error||!roles.includes(host.state().role))return;
      var commands={'form-svc-newcase':'case.create','form-svc-review':'case.review','form-svc-reminder':'case.reminder','form-svc-cost':'case.cost_proposal','form-svc-approve':'case.legal_request','form-svc-legal':'case.legal_review','form-svc-external':'case.external_record','form-svc-payment':'case.payment','form-svc-close':'case.close','form-svc-note':'case.note'};
      var type=commands[formId];if(!type)return;
      try{
        var raw=localStorage.getItem(key);
        if(stale||raw!==loadedRaw){stale=true;throw new Error('Dosya kayıtları değişti. Formu kapatıp yeniden açın.');}
        if(raw!==null)domain.validateStore(JSON.parse(raw));
        var command=Object.assign({},values,{type:type});
        if(type==='case.create'){
          var active=host.state().modal;
          if(!active||active.type!=='svc:newcase')throw new Error('Dosya oluşturma formunu yeniden açın.');
          // Source metadata comes from the active modal, not editable or forged form fields.
          delete command.sourceSnapshot;
          if(active.prefill!==undefined)command.sourceSnapshot=domain.prepareDraft(active.prefill);
        }
        if(type==='case.legal_request')command.approveLegalScope=values.approveLegalScope==='true';
        if(type==='case.note'&&typeof command.nextAction==='string'&&!command.nextAction.trim())delete command.nextAction;
        var next=domain.apply(store,context(),command);
        var serialized=JSON.stringify(next);
        localStorage.setItem(key,serialized);
        loadedRaw=serialized;
        if(type==='case.create'){
          var created=next.cases.find(function(item){return !store.cases.some(function(old){return old.id===item.id;});});
          if(created)selectedId=created.id;
        }
        store=next;host.state().modal=null;host.go('advisory');host.toast('Örnek süreç kaydı saklandı.');
      }catch(problem){
        var region=document.querySelector('[data-svc-error]');
        var message=['QuotaExceededError','SecurityError'].includes(problem.name)?'Tarayıcı kaydı saklayamadı. İşlem kaydedilmedi; formdaki bilgiler korunuyor.':problem.message;
        if(region){region.hidden=false;region.textContent=message;region.setAttribute('tabindex','-1');region.focus();}else host.toast(message);
      }
    }
    function refreshIfStale(){if(stale)store=read();}
    function search(query){
      if(!store)return '<div class="empty">Danışmanlık kayıtları açılamadı.</div>';
      if(!roles.includes(host.state().role))return '<div class="empty">Bu çalışma alanı için uygun demo rolü gerekli.</div>';
      var term=String(query||'').trim().toLocaleLowerCase('tr-TR');
      if(!term)return '<div class="empty">Dosya başlığı veya bölüm numarası yazın.</div>';
      var rows;
      try{rows=domain.select(store,context()).cases.filter(function(item){return (item.title+' '+item.unit).toLocaleLowerCase('tr-TR').includes(term);});}
      catch(problem){return '<div class="gov-form-error" role="alert">Paket seçimi veya kayıt kapsamı doğrulanamadı. '+host.helpers.esc(problem.message)+'</div>';}
      return rows.length?'<div class="records-list search-results">'+rows.map(function(item){return '<button type="button" class="record-row result-row" data-action="svcSelect" data-id="'+host.helpers.esc(item.id)+'"><span class="record-icon">'+host.helpers.icon('file',18)+'</span><span class="record-main"><strong>'+host.helpers.esc(item.title)+'</strong><small>'+host.helpers.esc(item.unit)+'</small></span></button>';}).join('')+'</div>':'<div class="empty">Eşleşen danışmanlık dosyası yok.</div>';
    }
    window.addEventListener('storage',function(event){
      if(event.key!==key&&event.key!==null)return;
      if(host.state().modal?.type.startsWith('svc:')){stale=true;return;}
      store=read();if(host.state().page==='advisory')host.render();
    });
    return {page:page,modal:modal,action:action,submit:submit,refreshIfStale:refreshIfStale,search:search,startDraft:startDraft};
  }
  root.YonetirAdvisoryController={create:create};
})(window);
