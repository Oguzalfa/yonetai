/* Reviewed topic guidance; no legal action, quorum or deadline is calculated here. */
(function(root){
  'use strict';
  var kmk='https://www.mevzuat.gov.tr/MevzuatMetin/1.5.634.htm';
  var amendment='https://resmigazete.gov.tr/eskiler/2026/05/20260522-1.htm';
  var rules=[
    {id:'management_plan',title:'Yönetim planı',body:'Yönetim planı bağlayıcıdır. Normal apartman ve toplu yapı için plan değişikliği hükümleri farklıdır.',article:'KMK m.27–28, m.70',sourceUrl:kmk,regimes:['single_building','block','collective_structure']},
    {id:'shared_life',title:'Ortak yaşam kuralları',body:'Malikler ve sürekli kullanıcılar komşuların haklarına ve yönetim planına uymalıdır.',article:'KMK m.18',sourceUrl:kmk,regimes:['all']},
    {id:'expenses',title:'Ortak giderlerin paylaşımı',body:'Gider türü, geçerli anlaşma ve arsa payı incelenir; her gider otomatik olarak eşit bölünmez.',article:'KMK m.20',sourceUrl:kmk,regimes:['all']},
    {id:'meeting',title:'Toplantı ve çağrı',body:'Olağan toplantıda plan takvimi incelenir. Olağanüstü çağrının en az 15 günlük süresi ve usulü ayrıca izlenir.',article:'KMK m.29',sourceUrl:kmk,regimes:['single_building','block','collective_structure']},
    {id:'votes',title:'Oy ve çoğunluk',body:'İlk toplantıda sayı ve arsa payı çoğunluğu aranır. İkinci toplantıda özel çoğunluklar ve temsil sınırları korunur.',article:'KMK m.29–31',sourceUrl:kmk,regimes:['single_building','block','collective_structure']},
    {id:'manager',title:'Yönetici seçimi',body:'Sekiz bağımsız bölümden itibaren yönetici zorunludur. Seçimde maliklerin sayı ve arsa payı çoğunluğu gerekir.',article:'KMK m.34–35',sourceUrl:kmk,regimes:['single_building']},
    {id:'budget',title:'İşletme projesi',body:'Projeyi kurul onaylar. Onaylı proje yoksa geçici proje ve en geç üç aylık kurul süreci izlenir. Mevcut proje varsa geçici proje için getirilen artış sınırı, bütün aidatlar için genel tavan değildir.',article:'KMK m.37 · 7579 m.4',sourceUrl:amendment,regimes:['all']},
    {id:'book',title:'Karar ve defter',body:'Kararlar noter tasdikli deftere işlenir; katılan malikler imzalar, karşıoy gerekçesi kaydedilir. Belgeler ve yıl sonu noter kapanışı ayrıca izlenir.',article:'KMK m.32, m.36',sourceUrl:kmk,regimes:['all']},
    {id:'audit',title:'Hesapların denetlenmesi',body:'Plan zaman belirtmiyorsa hesaplar üç ayda bir denetlenir. Kanuni denetçi malikler arasından seçilir.',article:'KMK m.41',sourceUrl:kmk,regimes:['all']}
  ];
  rules.forEach(function(rule){Object.freeze(rule.regimes);Object.freeze(rule);});
  root.YonetirOwnersGuideData=Object.freeze({checkedOn:'2026-12-24',version:'2026-12-24.1',contentKind:'guidance',rules:Object.freeze(rules)});
})(typeof window!=='undefined'?window:globalThis);
