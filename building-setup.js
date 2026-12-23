/* A separate local building setup draft. It never changes the active demo building. */
(function (root, factory) {
  'use strict';
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.YonetirBuildingSetup = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  var VERSION = 1;
  var STORAGE_KEY = 'yonetir-building-setup-v1';
  var DRAFT_ID = 'arslan-apartmani-setup';
  var INITIAL_NAME = 'Arslan Apartmanı';
  var FIELD_NAMES = ['name', 'address', 'independentUnitCount', 'managementPlanReference', 'authorityReference', 'regime'];
  var REGIMES = Object.freeze(['unconfirmed', 'single_building', 'block', 'collective_structure']);
  var LABELS = {
    name: 'Apartman / bina adı', address: 'Adres', independentUnitCount: 'Bağımsız bölüm sayısı',
    managementPlanReference: 'Yönetim planı referansı', authorityReference: 'Yönetim yetkisi referansı', regime: 'Yapı kapsamı',
  };
  var REGIME_LABELS = {unconfirmed:'Henüz belirlenmedi', single_building:'Tek bina', block:'Blok', collective_structure:'Toplu yapı'};

  function fail(code, message) { var problem = new Error(message); problem.code = code; throw problem; }
  function object(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }
  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function keys(value, allowed, label) {
    if (!object(value) || Object.keys(value).some(function (key) {return allowed.indexOf(key) < 0;})) fail('INVALID_FIELDS', label + ' alanları geçersiz.');
  }
  function text(value, label, limit, optional) {
    if (value === undefined && optional) return '';
    if (typeof value !== 'string') fail('INVALID_TEXT', label + ' metin olmalı.');
    var result = value.trim();
    if ((!optional && !result) || result.length > limit || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(result)) fail('INVALID_TEXT', label + ' boş veya desteklenen uzunluk dışında.');
    return result;
  }
  function positiveInteger(value, label) {
    if (!Number.isSafeInteger(value) || value < 1) fail('INVALID_VERSION', label + ' geçersiz.');
    return value;
  }
  function timestamp(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value) fail('INVALID_DATE', 'Kayıt zamanı geçersiz.');
    return value;
  }
  function normalizeFields(input) {
    keys(input, FIELD_NAMES, 'Kurulum taslağı');
    var count = input.independentUnitCount;
    if (count === '' || count === null || count === undefined) count = null;
    else if (typeof count === 'string' && /^\d+$/.test(count.trim())) count = Number(count.trim());
    if (count !== null && (!Number.isSafeInteger(count) || count < 1 || count > 100000)) fail('INVALID_UNIT_COUNT', 'Bağımsız bölüm sayısını 1–100.000 arasında tam sayı olarak girin; bilinmiyorsa boş bırakın.');
    var regime = input.regime === undefined ? 'unconfirmed' : input.regime;
    if (REGIMES.indexOf(regime) < 0) fail('INVALID_REGIME', 'Yapı kapsamı için listedeki seçeneklerden birini kullanın.');
    return {
      name: text(input.name, LABELS.name, 160, true),
      address: text(input.address, LABELS.address, 500, true),
      independentUnitCount: count,
      managementPlanReference: text(input.managementPlanReference, LABELS.managementPlanReference, 500, true),
      authorityReference: text(input.authorityReference, LABELS.authorityReference, 500, true),
      regime: regime,
    };
  }
  function createStore() { return {version:VERSION, revision:0, drafts:[]}; }
  function validateStore(store) {
    keys(store, ['version', 'revision', 'drafts'], 'Kurulum deposu');
    if (store.version !== VERSION || !Number.isSafeInteger(store.revision) || store.revision < 0 || !Array.isArray(store.drafts)) fail('INVALID_STORE', 'Kurulum taslak deposunun sürümü veya içeriği geçersiz.');
    var ids = new Set();
    store.drafts.forEach(function (draft) {
      keys(draft, ['id', 'version', 'status', 'source', 'createdAt', 'updatedAt'].concat(FIELD_NAMES), 'Kurulum kaydı');
      text(draft.id, 'Taslak kimliği', 180);
      if (ids.has(draft.id)) fail('DUPLICATE_DRAFT', 'Taslak kimliği tekrar ediyor.');
      ids.add(draft.id);
      positiveInteger(draft.version, 'Taslak sürümü');
      if (draft.status !== 'draft') fail('INVALID_STATUS', 'Kurulum kaydı yalnız taslak olabilir.');
      var fields = {};
      FIELD_NAMES.forEach(function (name) {fields[name] = draft[name];});
      var normalized = normalizeFields(fields);
      if (FIELD_NAMES.some(function (name) {return draft[name] !== normalized[name];})) fail('INVALID_STORED_FIELDS', 'Kayıtlı kurulum alanları beklenen türde değil.');
      keys(draft.source, ['kind', 'name'], 'Başlangıç kaynağı');
      if (draft.source.kind !== 'user_provided_name') fail('INVALID_SOURCE', 'Başlangıç kaynağı yalnız kullanıcıdan alınan bina adı olabilir.');
      text(draft.source.name, 'Başlangıçta belirtilen bina adı', 160);
      timestamp(draft.createdAt); timestamp(draft.updatedAt);
      if (draft.updatedAt < draft.createdAt || draft.version > store.revision) fail('INVALID_HISTORY', 'Taslak sürümü veya kayıt zamanı tutarsız.');
    });
    if (store.drafts.length && store.revision === 0) fail('INVALID_STORE', 'Taslak bulunan deponun sürümü sıfır olamaz.');
    return true;
  }
  function ensureDraft(store, now) {
    validateStore(store);
    if (store.drafts.some(function (draft) {return draft.id === DRAFT_ID;})) return clone(store);
    timestamp(now);
    if (store.revision === Number.MAX_SAFE_INTEGER) fail('REVISION_LIMIT', 'Kurulum kayıt sürümü sınırına ulaşıldı.');
    var next = clone(store);
    next.revision += 1;
    next.drafts.push(Object.assign({id:DRAFT_ID, version:1, status:'draft'}, normalizeFields({name:INITIAL_NAME}), {
      source:{kind:'user_provided_name', name:INITIAL_NAME}, createdAt:now, updatedAt:now,
    }));
    validateStore(next);
    return next;
  }
  function apply(store, context, command, now) {
    validateStore(store);
    if (!context || context.role !== 'admin') fail('ROLE_FORBIDDEN', 'Bina kurulum taslağını yalnız yönetici düzenleyebilir.');
    keys(command, ['id', 'expectedRevision', 'expectedVersion', 'fields'], 'Kurulum işlemi');
    if (command.expectedRevision !== store.revision) fail('STALE_STORE', 'Kurulum taslağı başka sekmede değişti. Formunuz korundu; güncel kaydı yükleyin.');
    var current = store.drafts.find(function (draft) {return draft.id === command.id;});
    if (!current || command.id !== DRAFT_ID) fail('DRAFT_NOT_FOUND', 'Bu kurulum taslağı bulunamadı.');
    if (command.expectedVersion !== current.version) fail('STALE_DRAFT', 'Taslağın daha yeni bir sürümü var. Formunuz korundu; güncel kaydı yükleyin.');
    timestamp(now);
    if (now < current.updatedAt) fail('CLOCK_ROLLBACK', 'Kayıt zamanı önceki sürümden geri olamaz.');
    if (store.revision === Number.MAX_SAFE_INTEGER || current.version === Number.MAX_SAFE_INTEGER) fail('REVISION_LIMIT', 'Kurulum kayıt sürümü sınırına ulaşıldı.');
    var fields = normalizeFields(command.fields), next = clone(store);
    var draft = next.drafts.find(function (item) {return item.id === command.id;});
    Object.assign(draft, fields, {version:current.version + 1, updatedAt:now});
    next.revision += 1;
    validateStore(next);
    return next;
  }

  function create(host) {
    var h = host.helpers.esc, icon = host.helpers.icon;
    var store = null, loadedRaw = null, loaded = false, loadFailed = false, error = '', stale = false, editor = null;
    function admin() {return host.state().role === 'admin';}
    function now() {return typeof host.now === 'function' ? host.now() : new Date().toISOString();}
    function storage() {var value = host.storage || root.localStorage;if (!value || typeof value.getItem !== 'function' || typeof value.setItem !== 'function') fail('STORAGE_UNAVAILABLE', 'Tarayıcı depolaması kullanılamıyor.');return value;}
    function draft() {return store && store.drafts.find(function (item) {return item.id === DRAFT_ID;});}
    function displayError(problem) {
      return ['QuotaExceededError', 'SecurityError'].includes(problem.name) ? 'Tarayıcı taslağı saklayamadı. Önceki kayıt ve formdaki bilgiler korundu.' : problem.message;
    }
    function readAndInitialize() {
      if (!admin()) return false;
      try {
        var target = storage(), raw = target.getItem(STORAGE_KEY), current = raw === null ? createStore() : JSON.parse(raw);
        validateStore(current);
        var next = ensureDraft(current, now()), nextRaw = raw;
        if (!current.drafts.some(function (item) {return item.id === DRAFT_ID;})) {
          if (target.getItem(STORAGE_KEY) !== raw) fail('STALE_STORE', 'Kurulum deposu değişti. Güncel kaydı yeniden yükleyin.');
          nextRaw = JSON.stringify(next);
          target.setItem(STORAGE_KEY, nextRaw);
        }
        store = next; loadedRaw = nextRaw; loaded = true; loadFailed = false; stale = false; error = '';
        return true;
      } catch (problem) {loaded = true;loadFailed = true;error = displayError(problem);return false;}
    }
    function inputValues(record) {
      var values = {};
      FIELD_NAMES.forEach(function (name) {values[name] = name === 'independentUnitCount' ? (record[name] === null ? '' : String(record[name])) : record[name];});
      return values;
    }
    function edit(record) {return {values:inputValues(record), base:inputValues(record), expectedVersion:record.version, expectedRevision:store.revision, conflicts:[]};}
    function capture(values) {
      if (!editor) return;
      FIELD_NAMES.forEach(function (name) {if (Object.hasOwn(values, name)) editor.values[name] = values[name];});
    }
    function captureOpenForm() {
      var form = root.document && root.document.getElementById('form-building-setup');
      if (form && typeof root.FormData === 'function') capture(Object.fromEntries(new root.FormData(form)));
    }
    function rebaseEditor() {
      if (!editor || !draft()) return;
      var current = inputValues(draft()), merged = Object.assign({}, current), conflicts = [];
      var priorConflicts = editor.conflicts.map(function (conflict) {return conflict.name;});
      FIELD_NAMES.forEach(function (name) {
        if (editor.values[name] !== editor.base[name]) {
          if ((current[name] !== editor.base[name] || priorConflicts.indexOf(name) >= 0) && current[name] !== editor.values[name]) conflicts.push({name:name, current:current[name]});
          merged[name] = editor.values[name];
        }
      });
      editor = {values:merged, base:current, expectedVersion:draft().version, expectedRevision:store.revision, conflicts:conflicts};
    }
    function card() {
      if (!admin()) return '';
      if (!loaded) readAndInitialize();
      var current = draft();
      var message = error || (stale ? 'Kurulum kaydı başka sekmede değişti. Güncel kaydı yükleyin.' : '');
      return '<section class="building-setup-card" data-building-setup><div class="building-setup-intro"><span class="building-setup-icon">'+icon('building',21)+'</span><div><span class="building-setup-kicker">Yeni bina kurulumu</span><h2>'+h(current ? current.name || 'Bina adı bekleniyor' : INITIAL_NAME)+'</h2></div><span class="building-setup-status">'+(current?'Kurulum taslağı':'Kaydedilmedi')+'</span></div><p>Bina adresini, bağımsız bölüm sayısını ve yönetim planı bilgilerini tamamlayın.</p>'+(current?'<div class="building-setup-facts"><span>Adres: <b>'+h(current.address || 'Henüz girilmedi')+'</b></span><span>Bağımsız bölüm: <b>'+h(current.independentUnitCount === null ? 'Henüz bilinmiyor' : String(current.independentUnitCount))+'</b></span><span>Yapı kapsamı: <b>'+h(REGIME_LABELS[current.regime])+'</b></span></div>':'')+(message?'<div class="building-setup-error" role="alert" data-setup-error>'+h(message)+'</div>':'')+'<div class="building-setup-actions">'+(current&&!error?'<button type="button" class="btn" data-action="setupEdit" data-id="'+DRAFT_ID+'">Bilgileri tamamla '+icon('arrow',15)+'</button>':'')+(message?'<button type="button" class="btn" data-action="setupReload">Güncel kaydı yükle</button>':'')+'</div><small>Kurulum taslağı · Bina henüz kullanıma açılmadı.</small></section>';
    }
    function field(label, name, type) {
      var value = h(editor.values[name]), extra = name === 'independentUnitCount' ? 'inputmode="numeric" maxlength="6" placeholder="Bilinmiyorsa boş bırakın"' : 'maxlength="'+(name === 'name' ? '160' : '500')+'"';
      return '<label class="field">'+label+(type === 'textarea'?'<textarea name="'+name+'" rows="2" '+extra+'>'+value+'</textarea>':'<input name="'+name+'" value="'+value+'" '+extra+'>')+'</label>';
    }
    function modal(kind, id) {
      if (!admin() || kind !== 'edit' || id !== DRAFT_ID || !editor) return '';
      var issue = error || (stale ? 'Kurulum taslağı başka sekmede değişti. Formunuz korundu; kaydetmeden önce güncel kaydı yükleyin.' : '');
      var conflicts = editor.conflicts.length ? '<div class="building-setup-conflict"><strong>Aynı alanlar iki sekmede değişti</strong><p>Formunuzdaki değişiklikler korundu. Güncel kayıttaki değerler:</p><ul>'+editor.conflicts.map(function (conflict) {return '<li>'+h(LABELS[conflict.name])+': '+h(conflict.name === 'regime' ? REGIME_LABELS[conflict.current] : conflict.current || 'Boş')+'</li>';}).join('')+'</ul><label><input type="checkbox" name="acceptConflicts" value="true"> Bu alanlarda formumdaki değerleri kullanarak yeni sürüm kaydet.</label></div>' : '';
      return '<div class="modal-scrim" data-action="modalBackdrop"><section class="modal building-setup-modal" role="dialog" aria-modal="true" aria-label="Bina kurulum taslağı"><div class="modal-head"><h3>Bina kurulum taslağı</h3><button type="button" class="close-icon" data-action="closeModal" aria-label="Kapat">'+icon('close',18)+'</button></div><div class="modal-body"><p class="building-setup-description">Bildiğiniz alanları doldurun; eksik bilgileri sonra tamamlayabilirsiniz. Bilgiler kurulum taslağına kaydedilir.</p><form id="form-building-setup" novalidate>'+field(LABELS.name,'name')+field(LABELS.address,'address','textarea')+'<div class="building-setup-form-grid">'+field(LABELS.independentUnitCount,'independentUnitCount')+'<label class="field">Yapı kapsamı<select name="regime">'+REGIMES.map(function (value) {return '<option value="'+value+'"'+(editor.values.regime === value ? ' selected' : '')+'>'+h(REGIME_LABELS[value])+'</option>';}).join('')+'</select></label></div>'+field(LABELS.managementPlanReference,'managementPlanReference')+field(LABELS.authorityReference,'authorityReference')+'<p class="building-setup-help">Belge referanslarını ve yapı kapsamını mevcut kayıtlarınıza göre girin. Belgelerin kontrolü ayrı bir kurulum adımıdır.</p>'+conflicts+'<div class="building-setup-error" role="alert" data-setup-error'+(issue?'':' hidden')+'>'+h(issue)+'</div>'+(stale?'<button type="button" class="btn" data-action="setupReload">Formu koruyarak güncel kaydı yükle</button>':'')+'</form></div><div class="modal-actions"><button type="button" class="btn" data-action="closeModal">Kapat</button><button type="submit" form="form-building-setup" class="btn primary">Kurulum taslağını kaydet '+icon('check',15)+'</button></div></section></div>';
    }
    function action(name, id) {
      if (!admin()) return;
      if (name === 'setupReload') {
        captureOpenForm();
        if (readAndInitialize()) rebaseEditor();
        host.render();return;
      }
      if (name !== 'setupEdit' || (id !== undefined && id !== DRAFT_ID)) return;
      if (!loaded && !readAndInitialize()) {host.render();return;}
      if (!draft() || error) {host.render();return;}
      if (!editor) editor = edit(draft());
      host.openModal('setup:edit',{id:DRAFT_ID});
    }
    function submit(formId, values) {
      if (!admin() || formId !== 'form-building-setup' || !editor || !draft()) return;
      capture(values);
      try {
        if (loadFailed) fail('STORAGE_RELOAD_REQUIRED', 'Kayıt hatası giderilmeden işlem yapılamaz. Formunuz korundu; güncel kaydı yükleyin.');
        var target = storage();
        if (stale || target.getItem(STORAGE_KEY) !== loadedRaw) {stale=true;fail('STALE_STORE', 'Kurulum taslağı başka sekmede değişti. Formunuz korundu; güncel kaydı yükleyin.');}
        if (editor.conflicts.length && values.acceptConflicts !== 'true') fail('CONFLICT_REVIEW_REQUIRED', 'Çakışan alanların güncel değerlerini karşılaştırın ve kullanacağınız form değerlerini açıkça seçin.');
        var next = apply(store, {role:host.state().role}, {id:DRAFT_ID, expectedRevision:editor.expectedRevision, expectedVersion:editor.expectedVersion, fields:editor.values}, now());
        var raw = JSON.stringify(next);
        target.setItem(STORAGE_KEY, raw);
        store=next;loadedRaw=raw;error='';stale=false;editor=null;
        host.state().modal=null;host.render();host.toast('Kurulum taslağı bu tarayıcıya kaydedildi. Bina henüz aktif değil.');
      } catch (problem) {error=displayError(problem);host.render();}
    }
    function refreshIfStale() {
      if (!admin() || !stale || editor) return;
      readAndInitialize();
    }
    if (typeof root.addEventListener === 'function') root.addEventListener('storage', function (event) {
      if (event.key !== STORAGE_KEY && event.key !== null) return;
      if (!admin()) {loaded=false;return;}
      captureOpenForm();stale=true;
      if (!editor) readAndInitialize();
      host.render();
    });
    return {card:card, modal:modal, action:action, submit:submit, refreshIfStale:refreshIfStale};
  }

  return {VERSION:VERSION, STORAGE_KEY:STORAGE_KEY, DRAFT_ID:DRAFT_ID, REGIMES:REGIMES, createStore:createStore, normalizeFields:normalizeFields, validateStore:validateStore, ensureDraft:ensureDraft, apply:apply, create:create};
});
