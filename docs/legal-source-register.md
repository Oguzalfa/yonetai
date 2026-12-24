# Yönetir hukuk kuralı ve kaynak kaydı

Kontrol tarihi: **10 Aralık 2026**. Modül sürümü: **2026-12-10.1**.

**24 Aralık 2026 rehber kontrolü:** Yeni Kat malikleri ve kurallar ekranı için [mevzuat.gov.tr konsolide KMK](https://www.mevzuat.gov.tr/MevzuatMetin/1.5.634.htm), [resmî PDF](https://www.mevzuat.gov.tr/mevzuatmetin/1.5.634.pdf) ve [7579 sayılı Kanun'un Resmî Gazete metni](https://resmigazete.gov.tr/eskiler/2026/05/20260522-1.htm) bu kez doğrudan okunabildi. Bu doğrulama yeni rehber içeriğine aittir; aşağıdaki saf hesap modülünün sürümü ve kontrol tarihi değiştirilmedi. [Yeni rehber kapsamı](kat-malikleri-arslan-kurulum-2026-12-24.md)

Bu kayıt `legal-rules.js` içindeki saf önizlemeleri açıklar. Hesap; belge incelemesi, geçerli kurul kararı, kimlik/yetki doğrulaması, avukat görüşü veya resmî işlem değildir. Fonksiyonlar hiçbir kayıt değiştirmez, bildirim göndermez, projeyi kesinleştirmez ve icra/dava açmaz. Bütün önizlemeler `requiresReview: true`, `canExecute: false` döndürür. Gerçek işlem için sunucu yetkileri ve doğrulanmış delil akışı ayrıca gereklidir.

## Kaynaklar ve doğrulama sınırı

| Kod | Birincil kaynak | Kullanılan alan | Erişim / kontrol |
|---|---|---|---|
| M01 | [Adalet/UYAP — 634 sayılı KMK](https://mevzuat.adalet.gov.tr/mevzuat/103807) | m28, m37, m70; diğer kapsam için m20–41 | 10.12.2026: ilgili maddeler resmî arama indeksinde doğrulandı; sayfanın doğrudan görünümü boş dönebildi. |
| M02 | [TBMM — 7579 kabul metni](https://cdn.tbmm.gov.tr/KKBSPublicFile/D28/Y4/KanunMetni/4a0770ce-a99c-4076-869a-2a82df999e29.htm) | m3–5: KMK m35(d), m37, m70 değişiklikleri | Tam metin okundu. Kabul: 07.05.2026. Yürürlük aşağıdaki yayımlanma kaydıyla doğrulandı. |
| M03 | [ÇŞİDB — değişiklik duyurusu](https://meslekihizmetler.csb.gov.tr/haberler/site-aidatlarina-yonelik-duzenleme-resmi-gazete-de-yayimlandi-305297) | 22.05.2026 / RG 33261; geçici proje YDO sınırı ile kurul onaylı bütçe ayrımı | Tam açıklama okundu. |
| M07 | [Adalet/UYAP — 2004 sayılı İİK](https://mevzuat.adalet.gov.tr/mevzuat/102993?query=Madde+62) | m19, m62, m66–68 | İlgili resmî madde metinleri arama indeksinde doğrulandı. |
| M08 | [Adalet — Elektronik Tebligat Yönetmeliği](https://e-tebligat.uyap.gov.tr/) | m9–10; UETS ulaşma/okuma/tebliğ ayrımı | Ana teknik şartnamenin 10.12.2026 birincil kaynak kontrolü. |
| M09 | [PTT — E-Tebligat SSS](https://www.ptt.gov.tr/e-tebligat-sss) | 7201 m7/a: ulaşmayı izleyen beşinci gün sonu | Ana teknik şartnamenin 10.12.2026 birincil kaynak kontrolü. |
| M18 | [TBMM — 2/4129 teklif bilgisi](https://www.tbmm.gov.tr/Yasama/KanunTeklifi/aa74ecf3-d4b7-4e50-8e76-01a241649a51) | İki dönem yöneticilik vb. öneriler | 04.12.2026 teklif; kontrol sırasında **KOMİSYONDA**. Yürürlükte kanun değildir. |

Resmî Gazete HTML ve mevzuat.gov.tr konsolide PDF açılışları bazı araçlarda erişim hatası verdi; bütünü okunmuş gibi kabul edilmedi. Yürürlük, yayın, kaynak kontrolü ve yazılım sürümü birbirinden ayrı alanlardır. Kontrol tarihinden sonraki mevzuat için yeniden doğrulama gerekir. Örneklerdeki YDO oranları **sentetik test değerleridir**, güncel resmî oran değildir.

## Uygulanan kurallar

### KMK m37 — 22 Mayıs 2026 sürümü

İşletme projesinde kurul onayı esastır. Onaylı proje bulunmadığında geçici proje ve en geç üç aylık kurul süreci izlenir. Yedi günlük sessizlik otomatik kesinleşme yaratmaz. Modül hiçbir tarihte sessizlikten onay üretmez; 22 Mayıs 2026 öncesi dosyayı tarihî incelemeye ayırır.

Üç aylık önizlemede **başlangıç olayı kullanıcı tarafından belgeli olarak sağlanır**. Modül bunu proje oluşturma veya bildirim tarihi varsayımıyla seçmez. `anchorOn` ve `anchorReference` birlikte gerekir. Takvim ayı hesabında son ayda aynı gün yoksa son gün kullanılır. Bu sonuç, hukuki başlangıç ve süre yorumunun doğrulanmasının yerine geçmez. Süre dolması yalnız `assembly_review_overdue` durumudur.

Geçici bütçe kontrolü mevcut yürürlükteki proje bedeli, önceki takvim yılına ilişkin YDO oranı ve kaynak referansı ile yapılır. `ydoYear` yayımlanma/giriş yılı değil, **oranın ilişkin olduğu yıl**dır: 2026 projesi için 2025. Önceki proje yoksa ilk projenin hukuki değerlendirmesine yönlendirilir, tavan uydurulmaz. Oran baz puan tamsayısıdır; `%25,00 = 2500`. Para kuruş tamsayısıdır. Hesapta BigInt kullanılır; tavanın kesirli kuruşu aşağı yuvarlanır, böylece aşım hakkı yaratılmaz.

Geçici sınırı aşan tutar `assembly_approval_required` olur; yalnız yöneticinin ekran onayıyla geçici tahakkuk yetkisi doğmaz. Kurul onaylı asıl bütçede bu geçici tavan genel artış tavanı olarak uygulanmaz; karar referansı yine gerekir. Girilen karar referansı gerçek kararın geçerli olduğunun yazılım tarafından doğrulandığı anlamına gelmez.

### KMK m28 / m70 — iki ayrı rejim

Normal anagayrimenkulün yönetim planı değişikliğinde m28 için 4/5; 22 Mayıs 2026'dan itibaren toplu yapı m70 için 2/3 sayısal eşiği gösterilir. Toplu yapı hesabının oy tabanı, temsilcilerin sayısı veya toplantıya katılanların sayısı değildir; ilgili m70 kapsamındaki temsil edilen bağımsız bölümlerin tamsayısı esasının hukuken doğrulanması gerekir. Normal rejimde malik/oy tabanı da yetkili kişi tarafından doğrulanmalıdır.

Modül doğru rejimi, seçimi, vekâleti, çağrı usulünü veya oy hakkını kendisi belirlemez. `totalEligibleVotes` önceden doğrulanmış yasal tabanı temsil eder. `meetsArithmeticThreshold` yalnız sayısal sonuçtur; `decisionValidity: 'not_assessed'` ve `canApproveDecision: false` her zaman korunur. Diğer karar türleri/yönetici seçimi bu oranlara bağlanmaz.

### UETS ve icra süreleri

UETS önizlemesi, muhatabın UETS adresine ulaşılan **Türkiye takvim gününe** beş takvim günü ekler ve gün sonunu belirtir. Okuma günü sonucu değiştirmez; hafta sonu veya tatil nedeniyle bu beş günlük olay otomatik ötelenmez. ISO tarih-saat yerine tarihin sağlanması, kaynak sistem saat diliminin dışarıda doğru dönüştürülmesini gerektirir. `evidenceReference` gerçek UETS deliline ilişkilendirilmelidir; referans metninin varlığı belge doğrulaması sayılmaz. SMS/KEP teslimi bu alanı doldurmak için yeterli değildir.

`calculateDeadline` şu üç yol için yalnız **ham takvim tarihi** verir:

| route | Zorunlu triggerKind | Ham süre |
|---|---|---|
| `general_execution_objection` | `payment_order_service` | 7 takvim günü |
| `objection_cancellation` | `objection_service_to_creditor` | 12 takvim ayı |
| `objection_removal` | `objection_service_to_creditor` | 6 takvim ayı |

Yanlış olay türü reddedilir. İİK m19 tatil/son gün düzenlemesi, özel süreler, durma/uzama, arabuluculuk etkisi ve m68 belge şartları bu küçük demo modülünde otomatik çözülmez. `rawDueOn` ve `dueOn` aday tarihlerdir; `confirmedDueOn` her zaman `null`, `requiresLawyerConfirmation` her zaman `true`, `calendarAdjustmentsApplied` her zaman `false` kalır. UI bunları kesin hukuk son tarihi olarak etiketleyemez. Operasyonel D+7 hatırlatma takvimi bu fonksiyona geçirilmez.

## API sözleşmesi

Tarayıcı: `window.YonetirLegalRules`. Node: `require('./legal-rules.js')`. Başka modül, ağ, storage veya ortam saatine bağımlılığı yoktur.

- `validateDate(value)` → tam `YYYY-MM-DD`; 1000–9999 aralığı, gerçek takvim günü. Tarih-saat, boşluk, sayı türü ve taşan gün reddedilir.
- `addCalendarDays(date, count)`, `addCalendarMonths(date, count)` → deterministik tarih. Geçersiz/taşan aralık `Error` döndürür.
- `getRuleCatalog()` → kopyalanmış kaynak/kural kaydı.
- `getRuleStatus(ruleId, asOf)` → açık kontrol tarihiyle durum. Öneri hiçbir tarihte aktif olmaz. Kontrol tarihinden sonraki yürürlük iddiası `revalidation_required` olur. Tam tarihçesi kodlanmamış mevcut kurallarda eski tarih için `historical_review_required` döner.
- `reviewOperatingProject({projectOn, anchorOn?, anchorReference?, asOf, state, approvalReference?, approvalOn?})` → kurul incelemesi.
- `assessProvisionalBudget({projectOn, kind, previousBudgetCents?, proposedBudgetCents, ydoBasisPoints?, ydoYear?, ydoSourceReference?, approvalReference?})` → geçici/asıl bütçe ayrımı.
- `assessManagementPlanThreshold({asOf, regime, totalEligibleVotes, affirmativeVotes})` → yalnız sayısal nisap.
- `calculateUetsServiceDate({arrivalOn, evidenceReference?, readOn?})` → delil varsa beşinci gün sonu aday tarihi.
- `calculateDeadline({route, triggerKind, triggerOn, evidenceReference?})` → delil varsa yola özgü ham son tarih.

Ortak sonuç: `{status, code, message, dueOn, requiresReview, canExecute, ruleId, sourceIds, ruleVersion, checkedOn}`. Eksik kanıt kullanıcıya gösterilebilir durum üretir; bozuk tip/tarih/olay sırası `Error.code` ile reddedilir. Eksik alanı sıfır/bugün/mevcut oranla doldurmak UI'nin görevi değildir.

## Doğrulama

`node --test tests/legal-rules.test.mjs`

Testler: kesin yürürlük günü, tarih taşması ve artık yıl, ay sonu, sessizlikten kesinleşmeme, onay delili, YDO kaynak/yıl/kuruş sınırı, 4/5–2/3 ayrımı, önerinin aktif olmaması, UETS hafta sonu/okunma ayrımı, 6 ay/1 yıl başlangıç farkı ve UMD/CommonJS eşliği. Testlerin çalışması canlı hukuki entegrasyon veya belge geçerliliği kanıtı değildir.


## 24 Aralık 2026 — aidat gecikmesi ve bina kuralları kontrolü

Bu ek, yeni `arrears-workflows.js` ve `building-rules.js` dilimini kapsar; eski bütün hukuk politikalarının yeniden onaylandığı anlamına gelmez.

| Kaynak | Kontrol edilen hüküm | Ürün karşılığı |
|---|---|---|
| [KMK 634](https://www.mevzuat.gov.tr/MevzuatMetin/1.5.634.htm) | m.20, m.18/19/28/35/36; güncel m.37 ve m.70 ayrımı | Aylık %5 gecikme tazminatı; bina dayanağı ve sürüm kaydı; tek oy eşiği uygulanmaz. |
| [5711 RG 28.11.2007 / 26714](https://www.resmigazete.gov.tr/eskiler/2007/11/20071128-1.htm) | m.9, m.25 | %5 kaynak politikasının destek başlangıcı 28.11.2007. |
| [TBK 6098](https://www.mevzuat.gov.tr/MevzuatMetin/1.5.6098.pdf) | m.100–102, m.117, m.121 | Kısmi ödemenin anaparaya ayrılan kısmı açık; başlangıç ve ihtar şekli otomatik varsayılmaz. |
| [3095](https://www.mevzuat.gov.tr/MevzuatMetin/1.5.3095.pdf) | 7589/10 sonrası m.1; m.3 | 31.07.2026 sonrası eski sabit %24 kullanılmaz. Genel kanuni faiz ayrı, bu dilimde hesaplanmıyor. |
| [7201](https://www.mevzuat.gov.tr/MevzuatMetin/1.3.7201.pdf) | m.1, m.7/a | Uygulama görünürlüğü resmî tebligat olarak kaydedilmez. |
| [KVKK 2026/348, RG 31.03.2026 / 33210](https://www.resmigazete.gov.tr/eskiler/2026/03/20260331-7.pdf) | PDF son iki sayfa, borç listelerinin ortak alanda ifşası | Yalnız ilgili kullanıcıların eriştiği borç/bildirim kanalları. |

KMK m.20 günlük hesap için açık `/30` böleni içermez. `simple_daily_30`, başlangıç dahil/kesim hariç aralık ve tek son yuvarlama, **açık önizleme varsayımlarıdır**. Hesap çıktısı inceleme gerektirir; gerçek borç kaydı oluşturmaz. Başlangıç için resmî UYAP indeksindeki 26.02.2018 ve 28.05.2012 karar özetleri incelenmiş; doğrudan tam karar sayfası okunamadığından otomatik içtihat kuralı oluşturulmamıştır.

Ayrıntılar: [Aidat gecikmesi, ihtar ve kurallar teknik teslimi](aidat-gecikme-ihtar-kurallar-2026-12-24.md).
