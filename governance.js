/* Yönetir governance preview: local demo rules, not server authorization. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(typeof globalThis.crypto === 'object' ? globalThis.crypto : require('node:crypto'));
  } else {
    root.YonetirGovernance = factory(root.crypto);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (cryptoApi) {
  'use strict';

  var VERSION = 1;
  var COLLECTIONS = ['meetings', 'expenses', 'findings', 'events'];
  var ADMIN_COMMANDS = ['meeting.create', 'meeting.reference', 'expense.create', 'expense.evidence', 'finding.respond'];
  var AUDITOR_COMMANDS = ['finding.create', 'finding.resolve'];

  function fail(message) { throw new Error(message); }
  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function isObject(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }

  function text(value, label, max, optional) {
    if (optional && (value === undefined || value === null || value === '')) return '';
    if (typeof value !== 'string' || !value.trim()) fail(label + ' gerekli.');
    var clean = value.trim();
    if (clean.length > max) fail(label + ' en fazla ' + max + ' karakter olabilir.');
    if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(clean)) fail(label + ' geçersiz karakter içeriyor.');
    return clean;
  }

  function checkContext(context) {
    if (!isObject(context)) fail('İşlem kapsamı gerekli.');
    if (context.role !== 'admin' && context.role !== 'auditor') fail('Bu demo kaydına yalnızca yönetici veya denetçi erişebilir.');
    var ctx = {
      tenantId: text(context.tenantId, 'Kurum kimliği', 120),
      buildingId: text(context.buildingId, 'Bina kimliği', 120),
      period: text(context.period, 'Dönem', 7),
      role: context.role,
      actorName: text(context.actorName, 'İşlemi yapan kişi', 120),
    };
    if (!/^(?:[1-9]\d{3})-(?:0[1-9]|1[0-2])$/.test(ctx.period)) fail('Dönem YYYY-AA biçiminde olmalı.');
    return ctx;
  }

  function checkStore(store) {
    if (!isObject(store) || store.version !== VERSION) fail('Yönetim kayıt sürümü desteklenmiyor.');
    if (!Number.isSafeInteger(store.revision) || store.revision < 0) fail('Yönetim kayıt revizyonu geçersiz.');
    var allIds = new Set();
    var records = { meeting: new Map(), expense: new Map(), finding: new Map(), event: new Map() };
    COLLECTIONS.forEach(function (key) {
      if (!Array.isArray(store[key])) fail('Yönetim kayıtları eksik: ' + key + '.');
      store[key].forEach(function (record) {
        if (!isObject(record)) fail('Yönetim kaydı nesne olmalı.');
        ['id', 'tenantId', 'buildingId', 'period'].forEach(function (field) {
          var clean = text(record[field], 'Kayıt kimlik ve kapsam bilgisi', field === 'period' ? 7 : 180);
          if (clean !== record[field]) fail('Kayıt kimlik ve kapsam bilgisi boşluk içeremez.');
        });
        if (!/^(?:[1-9]\d{3})-(?:0[1-9]|1[0-2])$/.test(record.period)) fail('Kayıt dönemi YYYY-AA biçiminde olmalı.');
        if (allIds.has(record.id)) fail('Yönetim kayıt kimlikleri benzersiz olmalı.');
        allIds.add(record.id);
        records[key.slice(0, -1)].set(record.id, record);
        checkTimestamp(record.createdAt, 'Kayıt zamanı');
        if (key !== 'events') {
          checkVersion(record.version, 'Kayıt');
          checkTimestamp(record.updatedAt, 'Güncelleme zamanı');
          text(record.createdBy, 'Kaydı oluşturan kişi', 120);
          text(record.updatedBy, 'Kaydı güncelleyen kişi', 120);
          text(record.title, 'Kayıt başlığı', 160);
        }
      });
    });

    function relation(type, idValue, from) {
      if (typeof idValue !== 'string' || !Object.hasOwn(records, type) || !records[type].has(idValue) || !inScope(records[type].get(idValue), from)) {
        fail('İlişkili kayıt bu kurum, bina ve dönemde bulunamadı.');
      }
      return records[type].get(idValue);
    }

    store.meetings.forEach(function (meeting) {
      date(meeting.date, meeting);
      text(meeting.agenda, 'Gündem ve karar özeti', 4000);
      checkReference(meeting.bookReference, 'bookReference');
      checkHistory(meeting, 'bookReference');
    });

    var totalsByScope = new Map();
    var usedReferences = new Map();
    store.expenses.forEach(function (expense) {
      date(expense.date, expense);
      text(expense.supplier, 'Tedarikçi', 160);
      checkStoredNote(expense.note, 'Gider notu', 2000);
      checkCents(expense.amountCents);
      if (expense.meetingId !== null) relation('meeting', expense.meetingId, expense);
      checkReference(expense.evidence, 'evidence');
      checkHistory(expense, 'evidence');
      var scopeKey = JSON.stringify([expense.tenantId, expense.buildingId, expense.period]);
      var totals = totalsByScope.get(scopeKey) || { expense: 0, evidence: 0, difference: 0 };
      totals.expense = addCents(totals.expense, expense.amountCents);
      if (expense.evidence) {
        totals.evidence = addCents(totals.evidence, expense.evidence.amountCents);
        totals.difference = addCents(totals.difference, Math.abs(expense.amountCents - expense.evidence.amountCents));
        var referenceKey = JSON.stringify([expense.tenantId, expense.buildingId, normalizeReference(expense.evidence.reference)]);
        if (usedReferences.has(referenceKey)) fail('Aynı binada yinelenen belge referansı bulundu.');
        usedReferences.set(referenceKey, expense.id);
      }
      totalsByScope.set(scopeKey, totals);
    });

    store.findings.forEach(function (finding) {
      relation('expense', finding.expenseId, finding);
      text(finding.description, 'Bulgu açıklaması', 4000);
      if (finding.priority !== 'normal' && finding.priority !== 'high') fail('Bulgu önceliği geçersiz.');
      if (['open', 'answered', 'resolved'].indexOf(finding.status) < 0) fail('Bulgu durumu geçersiz.');
      if (!Array.isArray(finding.responses)) fail('Bulgu yanıt geçmişi eksik.');
      finding.responses.forEach(checkFindingMessage);
      if (finding.response !== null) checkFindingMessage(finding.response);
      if (finding.resolution !== null) checkFindingMessage(finding.resolution);
      var lastResponse = finding.responses.slice(-1)[0];
      if (finding.status === 'open') {
        if (finding.response !== null || finding.resolution !== null || finding.responses.length) fail('Açık bulgunun yanıt durumu tutarsız.');
      } else {
        if (!finding.response || !lastResponse || ['message', 'actorName', 'createdAt'].some(function (field) {
          return finding.response[field] !== lastResponse[field];
        })) fail('Bulgunun son yanıtı ve geçmişi tutarsız.');
        if ((finding.status === 'resolved') !== (finding.resolution !== null)) fail('Bulgunun kapanış durumu tutarsız.');
      }
    });

    var lastEventByScope = new Map();
    store.events.forEach(function (event) {
      if (ADMIN_COMMANDS.concat(AUDITOR_COMMANDS).indexOf(event.type) < 0) fail('İşlem geçmişi türü geçersiz.');
      if (event.entityType !== event.type.split('.')[0]) fail('İşlem geçmişi kayıt türü uyuşmuyor.');
      var target = relation(event.entityType, event.entityId, event);
      checkVersion(event.entityVersion, 'İşlem geçmişi');
      if (event.entityVersion > target.version) fail('İşlem geçmişi sürümü kayıt sürümünü aşıyor.');
      var expectedRole = ADMIN_COMMANDS.indexOf(event.type) >= 0 ? 'admin' : 'auditor';
      if (event.actorRole !== expectedRole) fail('İşlem geçmişi rolü geçersiz.');
      text(event.actorName, 'İşlemi yapan kişi', 120);
      text(event.summary, 'İşlem özeti', 1000);
      if (!isObject(event.source) || ['meeting', 'expense', 'finding'].indexOf(event.source.type) < 0) fail('İşlem geçmişinin kaynak kaydı eksik veya geçersiz.');
      relation(event.source.type, event.source.id, event);
      var scopeKey = JSON.stringify([event.tenantId, event.buildingId, event.period]);
      if (event.previousEventId !== (lastEventByScope.get(scopeKey) || null)) fail('İşlem geçmişi bağlantısı tutarsız.');
      lastEventByScope.set(scopeKey, event.id);
    });
    return true;
  }

  function checkVersion(value, label) {
    if (!Number.isSafeInteger(value) || value < 1) fail(label + ' sürümü geçersiz.');
  }

  function checkTimestamp(value, label) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) ||
        !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value) fail(label + ' geçerli bir ISO zamanı olmalı.');
  }

  function checkStoredNote(value, label, max) {
    if (typeof value !== 'string') fail(label + ' metin olmalı.');
    text(value, label, max, true);
  }

  function checkReference(value, kind) {
    if (value === null) return;
    if (!isObject(value)) fail('Defter referansı veya belge özeti geçersiz.');
    checkVersion(value.version, 'Referans');
    checkTimestamp(value.recordedAt, 'Referans zamanı');
    text(value.recordedBy, 'Referansı kaydeden kişi', 120);
    if (kind === 'bookReference') {
      text(value.bookNumber, 'Defter numarası', 80);
      text(value.pageNumber, 'Sayfa numarası', 40);
      text(value.decisionNumber, 'Karar numarası', 80);
      checkStoredNote(value.note, 'Referans notu', 2000);
    } else {
      text(value.reference, 'Belge referansı', 120);
      text(value.title, 'Belge başlığı', 160);
      text(value.body, 'Belge özeti', 4000);
      checkCents(value.amountCents);
    }
  }

  function checkHistory(record, kind) {
    if (!Array.isArray(record.history)) fail('Kayıt değişiklik geçmişi eksik.');
    if (record[kind] && record[kind].version > record.version) fail('Referans sürümü kayıt sürümünü aşıyor.');
    var previousVersion = 0;
    record.history.forEach(function (entry) {
      if (!isObject(entry)) fail('Geçmiş kaydı geçersiz.');
      checkVersion(entry.version, 'Geçmiş kayıt');
      if (entry.version <= previousVersion || entry.version >= record.version) fail('Kayıt geçmişi sürüm sırası geçersiz.');
      previousVersion = entry.version;
      checkTimestamp(entry.changedAt, 'Geçmiş kayıt zamanı');
      text(entry.changedBy, 'Geçmiş kaydı değiştiren kişi', 120);
      checkReference(entry[kind], kind);
      if (entry[kind] && entry[kind].version > entry.version) fail('Geçmiş referans sürümü kayıt sürümünü aşıyor.');
    });
  }

  function checkFindingMessage(value) {
    if (!isObject(value)) fail('Bulgu yanıtı veya kapanış notu geçersiz.');
    text(value.message, 'Bulgu yanıtı veya kapanış notu', 4000);
    text(value.actorName, 'Bulgu yanıtını kaydeden kişi', 120);
    checkTimestamp(value.createdAt, 'Bulgu yanıt zamanı');
  }

  function inScope(record, ctx) {
    return record.tenantId === ctx.tenantId && record.buildingId === ctx.buildingId && record.period === ctx.period;
  }

  function scopedRecord(records, id, ctx, label) {
    var value = text(id, label + ' kimliği', 180);
    var record = records.find(function (item) { return item.id === value && inScope(item, ctx); });
    if (!record) fail(label + ' bu kurum, bina ve dönemde bulunamadı.');
    if (!Number.isSafeInteger(record.version) || record.version < 1) fail(label + ' sürümü geçersiz.');
    return record;
  }

  function date(value, ctx) {
    var clean = text(value, 'Tarih', 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) fail('Tarih YYYY-AA-GG biçiminde olmalı.');
    var parts = clean.split('-').map(Number);
    var check = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    if (check.getUTCFullYear() !== parts[0] || check.getUTCMonth() !== parts[1] - 1 || check.getUTCDate() !== parts[2]) {
      fail('Geçerli bir takvim tarihi girin.');
    }
    if (clean.slice(0, 7) !== ctx.period) fail('Kayıt tarihi seçili dönem içinde olmalı.');
    return clean;
  }

  /**
   * Positive TL text -> integer kuruş. Whitespace is allowed only at the ends.
   * 1234,56 / 1234.56; 1.234,56 / 1,234.56; 1.234 / 1,234 are accepted.
   * A single separator followed by exactly three digits means thousands.
   * Grouped integers require groups of three; fractions have one or two digits.
   * Currency marks, signs, exponents, internal spaces and numeric inputs are rejected.
   */
  function parseMoney(value) {
    if (typeof value !== 'string') fail('Tutarı metin olarak, TL cinsinden girin.');
    var clean = value.trim();
    if (!clean || clean.length > 32 || !/^\d+(?:[.,]\d+)*$/.test(clean)) fail('Geçerli bir TL tutarı girin.');
    var integer = clean;
    var fraction = '';
    var dots = (clean.match(/\./g) || []).length;
    var commas = (clean.match(/,/g) || []).length;
    if (dots && commas) {
      var decimal = clean.lastIndexOf('.') > clean.lastIndexOf(',') ? '.' : ',';
      var grouping = decimal === '.' ? ',' : '.';
      var decimalParts = clean.split(decimal);
      if (decimalParts.length !== 2 || !/^\d{1,2}$/.test(decimalParts[1])) fail('Tutar en fazla iki ondalık hane içerebilir.');
      var groupedPattern = grouping === '.' ? /^\d{1,3}(?:\.\d{3})+$/ : /^\d{1,3}(?:,\d{3})+$/;
      if (!groupedPattern.test(decimalParts[0])) fail('Tutarın binlik ayırıcıları geçersiz.');
      integer = decimalParts[0].split(grouping).join('');
      fraction = decimalParts[1];
    } else if (dots || commas) {
      var separator = dots ? '.' : ',';
      var chunks = clean.split(separator);
      if (chunks.length === 2 && /^\d{1,2}$/.test(chunks[1])) {
        integer = chunks[0];
        fraction = chunks[1];
      } else {
        if (!/^\d{1,3}$/.test(chunks[0]) || !chunks.slice(1).every(function (part) { return /^\d{3}$/.test(part); })) {
          fail('Tutarın binlik ayırıcıları veya ondalık haneleri geçersiz.');
        }
        integer = chunks.join('');
      }
    }
    // Construct integer kuruş as decimal digits, avoiding floating point rounding.
    var cents = Number(integer + (fraction || '00').padEnd(2, '0'));
    if (!Number.isSafeInteger(cents) || cents <= 0) fail('Tutar sıfırdan büyük ve güvenli para sınırı içinde olmalı.');
    return cents;
  }

  function checkCents(cents) {
    if (!Number.isSafeInteger(cents) || cents <= 0) fail('Kayıttaki kuruş tutarı geçersiz.');
    return cents;
  }

  function addCents(first, second) {
    var result = first + second;
    if (!Number.isSafeInteger(result)) fail('Dönem toplamı güvenli para sınırını aşıyor.');
    return result;
  }

  function select(store, context) {
    checkStore(store);
    var ctx = checkContext(context);
    var selected = {};
    COLLECTIONS.forEach(function (key) {
      selected[key] = clone(store[key].filter(function (record) { return inScope(record, ctx); }));
    });
    return selected;
  }

  function summary(store, context) {
    var records = select(store, context);
    var result = {
      expenseCount: records.expenses.length,
      totalExpenseCents: 0,
      totalEvidenceCents: 0,
      missingEvidence: 0,
      mismatchCount: 0,
      differenceCents: 0,
      missingBookReferences: records.meetings.filter(function (meeting) { return !meeting.bookReference; }).length,
      openFindings: records.findings.filter(function (finding) { return finding.status !== 'resolved'; }).length,
      answeredFindings: records.findings.filter(function (finding) { return finding.status === 'answered'; }).length,
      resolvedFindings: records.findings.filter(function (finding) { return finding.status === 'resolved'; }).length,
    };
    records.expenses.forEach(function (expense) {
      result.totalExpenseCents = addCents(result.totalExpenseCents, checkCents(expense.amountCents));
      if (!expense.evidence) {
        result.missingEvidence++;
        return;
      }
      result.totalEvidenceCents = addCents(result.totalEvidenceCents, checkCents(expense.evidence.amountCents));
      var difference = Math.abs(expense.amountCents - expense.evidence.amountCents);
      if (difference) {
        result.mismatchCount++;
        result.differenceCents = addCents(result.differenceCents, difference);
      }
    });
    return result;
  }

  function id(prefix) {
    if (!cryptoApi || typeof cryptoApi.randomUUID !== 'function') fail('Bu tarayıcı güvenli kayıt kimliği oluşturamıyor.');
    return prefix + '-' + cryptoApi.randomUUID();
  }

  function baseRecord(recordId, ctx, now) {
    return {
      id: recordId, tenantId: ctx.tenantId, buildingId: ctx.buildingId, period: ctx.period,
      version: 1, createdAt: now, createdBy: ctx.actorName, updatedAt: now, updatedBy: ctx.actorName,
    };
  }

  function updateRecord(record, ctx, now) {
    if (!Number.isSafeInteger(record.version + 1)) fail('Kayıt sürümü sınırı aşıldı.');
    record.version++;
    record.updatedAt = now;
    record.updatedBy = ctx.actorName;
  }

  function appendEvent(store, ctx, commandType, entityType, record, now, message, source, eventId) {
    var prior = store.events.filter(function (event) { return inScope(event, ctx); }).slice(-1)[0];
    store.events.push({
      id: eventId || id('event'), tenantId: ctx.tenantId, buildingId: ctx.buildingId, period: ctx.period,
      type: commandType, entityType: entityType, entityId: record.id, entityVersion: record.version,
      actorName: ctx.actorName, actorRole: ctx.role, createdAt: now, summary: message,
      previousEventId: prior ? prior.id : null, source: source || { type: entityType, id: record.id },
    });
  }

  function normalizeReference(value) {
    return value.normalize('NFKC').toLocaleLowerCase('tr-TR');
  }

  function apply(store, context, command) {
    checkStore(store);
    var ctx = checkContext(context);
    if (!isObject(command)) fail('Geçerli bir işlem gerekli.');
    var type = text(command.type, 'İşlem türü', 80);
    if (ADMIN_COMMANDS.indexOf(type) < 0 && AUDITOR_COMMANDS.indexOf(type) < 0) fail('İşlem türü desteklenmiyor.');
    var allowed = ctx.role === 'admin' ? ADMIN_COMMANDS : AUDITOR_COMMANDS;
    if (allowed.indexOf(type) < 0) fail('Bu demo rolü seçilen işlemi yapamaz.');
    if (!Number.isSafeInteger(store.revision + 1)) fail('Yönetim kayıt revizyonu sınırı aşıldı.');
    var next = clone(store);
    var now = new Date().toISOString();
    var record;
    var source;

    if (type === 'meeting.create') {
      var meetingFields = {
        title: text(command.title, 'Toplantı başlığı', 160),
        date: date(command.date, ctx),
        agenda: text(command.agenda, 'Gündem ve karar özeti', 4000),
        bookReference: null,
        history: [],
      };
      record = Object.assign(baseRecord(id('meeting'), ctx, now), meetingFields);
      next.meetings.push(record);
      appendEvent(next, ctx, type, 'meeting', record, now, 'Toplantı ve karar özeti oluşturuldu.');
    } else if (type === 'meeting.reference') {
      record = scopedRecord(next.meetings, command.meetingId, ctx, 'Toplantı');
      var reference = {
        bookNumber: text(command.bookNumber, 'Defter numarası', 80),
        pageNumber: text(command.pageNumber, 'Sayfa numarası', 40),
        decisionNumber: text(command.decisionNumber, 'Karar numarası', 80),
        note: text(command.note, 'Referans notu', 2000, true),
        version: record.bookReference ? record.bookReference.version + 1 : 1,
        recordedAt: now, recordedBy: ctx.actorName,
      };
      if (!Number.isSafeInteger(reference.version)) fail('Defter referansı sürümü geçersiz.');
      record.history.push({ version: record.version, changedAt: now, changedBy: ctx.actorName, bookReference: clone(record.bookReference) });
      record.bookReference = reference;
      updateRecord(record, ctx, now);
      appendEvent(next, ctx, type, 'meeting', record, now, 'Fiziksel karar defteri referansı kaydedildi.');
    } else if (type === 'expense.create') {
      var meetingId = text(command.meetingId, 'Toplantı kimliği', 180, true) || null;
      if (meetingId) scopedRecord(next.meetings, meetingId, ctx, 'Toplantı');
      var expenseFields = {
        title: text(command.title, 'Gider başlığı', 160),
        date: date(command.date, ctx),
        supplier: text(command.supplier, 'Tedarikçi', 160),
        amountCents: parseMoney(command.amount),
        meetingId: meetingId,
        note: text(command.note, 'Gider notu', 2000, true),
        evidence: null,
        history: [],
      };
      record = Object.assign(baseRecord(id('expense'), ctx, now), expenseFields);
      next.expenses.push(record);
      source = meetingId ? { type: 'meeting', id: meetingId } : null;
      appendEvent(next, ctx, type, 'expense', record, now, 'Gider kaydı oluşturuldu.', source);
    } else if (type === 'expense.evidence') {
      record = scopedRecord(next.expenses, command.expenseId, ctx, 'Gider');
      var evidence = {
        reference: text(command.reference, 'Belge referansı', 120),
        title: text(command.title, 'Belge başlığı', 160),
        amountCents: parseMoney(command.amount),
        body: text(command.body, 'Belge özeti', 4000),
        version: record.evidence ? record.evidence.version + 1 : 1,
        recordedAt: now, recordedBy: ctx.actorName,
      };
      if (!Number.isSafeInteger(evidence.version)) fail('Belge özeti sürümü geçersiz.');
      var referenceKey = normalizeReference(evidence.reference);
      var duplicate = next.expenses.some(function (expense) {
        return expense.id !== record.id && expense.tenantId === ctx.tenantId && expense.buildingId === ctx.buildingId &&
          expense.evidence && normalizeReference(expense.evidence.reference) === referenceKey;
      });
      if (duplicate) fail('Bu belge referansı aynı binada başka bir gider için kullanılıyor.');
      record.history.push({ version: record.version, changedAt: now, changedBy: ctx.actorName, evidence: clone(record.evidence) });
      record.evidence = evidence;
      updateRecord(record, ctx, now);
      appendEvent(next, ctx, type, 'expense', record, now, 'Gidere ait belge özeti kaydedildi.');
    } else if (type === 'finding.create') {
      var expense = scopedRecord(next.expenses, command.expenseId, ctx, 'Gider');
      if (command.priority !== 'normal' && command.priority !== 'high') fail('Bulgu önceliği normal veya high olmalı.');
      var findingFields = {
        expenseId: expense.id,
        title: text(command.title, 'Bulgu başlığı', 160),
        description: text(command.description, 'Bulgu açıklaması', 4000),
        priority: command.priority,
        status: 'open', response: null, resolution: null, responses: [],
      };
      record = Object.assign(baseRecord(id('finding'), ctx, now), findingFields);
      next.findings.push(record);
      appendEvent(next, ctx, type, 'finding', record, now, 'Denetçi bulgusu açıldı.', { type: 'expense', id: expense.id });
    } else if (type === 'finding.respond') {
      record = scopedRecord(next.findings, command.findingId, ctx, 'Bulgu');
      scopedRecord(next.expenses, record.expenseId, ctx, 'Bulguyla ilişkili gider');
      if (record.status !== 'open' && record.status !== 'answered') fail('Kapatılmış bulguya yanıt eklenemez.');
      var response = { message: text(command.message, 'Yönetici yanıtı', 4000), actorName: ctx.actorName, createdAt: now };
      record.response = response;
      record.responses.push(clone(response));
      record.status = 'answered';
      updateRecord(record, ctx, now);
      appendEvent(next, ctx, type, 'finding', record, now, 'Yönetici bulguya yanıt verdi.', { type: 'expense', id: record.expenseId });
    } else if (type === 'finding.resolve') {
      record = scopedRecord(next.findings, command.findingId, ctx, 'Bulgu');
      scopedRecord(next.expenses, record.expenseId, ctx, 'Bulguyla ilişkili gider');
      if (record.status !== 'answered' || !record.response) fail('Bulgu, yönetici yanıtından sonra denetçi tarafından kapatılabilir.');
      record.resolution = { message: text(command.message, 'Denetçi kapanış notu', 4000), actorName: ctx.actorName, createdAt: now };
      record.status = 'resolved';
      updateRecord(record, ctx, now);
      appendEvent(next, ctx, type, 'finding', record, now, 'Denetçi bulguyu kapattı.', { type: 'expense', id: record.expenseId });
    }
    // Keep both individual records and complete period totals within exact integer range.
    summary(next, ctx);
    next.revision++;
    return next;
  }

  function createSeed() {
    var ctx = { tenantId: 'demo-yonetir', buildingId: 'cinar-park', period: '2026-12', role: 'admin', actorName: 'Murat Kaya' };
    var seed = { version: VERSION, revision: 0, meetings: [], expenses: [], findings: [], events: [] };
    var meetingAt = '2026-12-02T09:00:00.000Z';
    var meeting = Object.assign(baseRecord('meeting-demo-aralik', ctx, meetingAt), {
      title: 'Aralık bakım ve işletme toplantısı', date: '2026-12-02',
      agenda: 'Asansör bakımı, ortak alan elektrik gideri ve temizlik malzemesi alımı değerlendirildi. Bu metin sentetik karar özetidir.',
      bookReference: null, history: [],
    });
    seed.meetings.push(meeting);
    appendEvent(seed, ctx, 'meeting.create', 'meeting', meeting, meetingAt, 'Örnek toplantı ve karar özeti oluşturuldu.', null, 'event-demo-001');
    var examples = [
      { id: 'expense-demo-asansor', title: 'Asansör periyodik bakımı', date: '2026-12-03', supplier: 'Örnek Asansör Servisi', amountCents: 850000, note: 'Belge özeti henüz eklenmedi.', evidence: null },
      { id: 'expense-demo-elektrik', title: 'Ortak alan elektrik gideri', date: '2026-12-04', supplier: 'Örnek Elektrik Tedarikçisi', amountCents: 1275000, note: 'Gider ile belge tutarı kontrol edilmeli.', evidence: { reference: 'DEMO-ELK-2026-12', title: 'Aralık ortak alan elektrik belgesi', amountCents: 1250000, body: 'Sentetik belge özeti: ortak alan tüketimi için 12.500,00 TL. Gerçek fatura veya dosya değildir.' } },
      { id: 'expense-demo-temizlik', title: 'Temizlik malzemeleri', date: '2026-12-05', supplier: 'Örnek Temizlik Tedarikçisi', amountCents: 320000, note: 'Gider ve belge tutarı uyumlu.', evidence: { reference: 'DEMO-TEM-2026-12', title: 'Temizlik malzemesi alım belgesi', amountCents: 320000, body: 'Sentetik belge özeti: ortak alan temizlik malzemeleri için 3.200,00 TL. Gerçek fatura veya dosya değildir.' } },
    ];
    var eventNumber = 2;
    examples.forEach(function (example) {
      var now = example.date + 'T09:00:00.000Z';
      var expense = Object.assign(baseRecord(example.id, ctx, now), {
        title: example.title, date: example.date, supplier: example.supplier, amountCents: example.amountCents,
        meetingId: meeting.id, note: example.note, evidence: null, history: [],
      });
      seed.expenses.push(expense);
      appendEvent(seed, ctx, 'expense.create', 'expense', expense, now, 'Örnek gider kaydı oluşturuldu.', { type: 'meeting', id: meeting.id }, 'event-demo-' + String(eventNumber++).padStart(3, '0'));
      if (example.evidence) {
        var evidenceAt = example.date + 'T10:00:00.000Z';
        expense.history.push({ version: 1, changedAt: evidenceAt, changedBy: ctx.actorName, evidence: null });
        expense.evidence = Object.assign({}, example.evidence, { version: 1, recordedAt: evidenceAt, recordedBy: ctx.actorName });
        updateRecord(expense, ctx, evidenceAt);
        appendEvent(seed, ctx, 'expense.evidence', 'expense', expense, evidenceAt, 'Örnek belge özeti eklendi.', null, 'event-demo-' + String(eventNumber++).padStart(3, '0'));
      }
    });
    return seed;
  }

  return Object.freeze({ createSeed: createSeed, parseMoney: parseMoney, select: select, summary: summary, apply: apply, validateStore: checkStore });
});
