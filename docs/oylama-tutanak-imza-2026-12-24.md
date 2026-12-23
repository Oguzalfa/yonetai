# Oylama, katılım, tutanak ve imza akışı

**Tarih:** 24 Aralık 2026  
**Kullanıcı isteği:** Yönetimin imza veya kurul kararı gerektiren işlemlerini oylamaya sunabilmesi; katılımın, oy oranlarının ve sonuçların tutanaklaşması.

## Ürün davranışı

`decisions` / **Oylama ve Tutanak** çalışma alanı, bir işlem için teklif hazırlığından fiziksel defter referansına kadar kayıt zinciri kurar. Aidat ve masraf takibi, yıllık iş planı, talepler ve kat malikleri rehberi ilk sürümde kalır; sayaç okuma bu kapsama eklenmez.

Yönetici yeni bir öneri hazırlayabilir veya yıllık iş, kayıtlı masraf ve Pro evrak dosyasındaki **Kurul gündemine al** eylemini kullanabilir. Kaynak eylemi yalnız düzenlenebilir öneri alanlarını doldurur. Kullanıcı kaydetmeden oylama dosyası oluşmaz. Kaynak işin durumu, masraf tutarı, ödeme, aidat, mevcut toplantı ve evrak kayıtları değişmez. Yıllık planın iç notları veya imza/vekalet delilleri öneriye kendiliğinden taşınmaz.

Arslan Apartmanı önceki çalışmadaki ayrı kurulum taslağı olarak kalır. Bu akış mevcut Çınar Park örnek çalışma alanına aittir; Arslan adına malik, arsa payı, toplantı veya oy üretilmez.

## Aşamalar ve kayıt türleri

| Aşama | Kullanıcının yaptığı iş | Kaydın anlamı |
| --- | --- | --- |
| Hazırlık | Teklif metni, karar türü, dayanaklar ve malik/temsil listesi | Düzenlenebilir taslak |
| Uygulama oylaması | Yönetici metni ve listeyi sabitler; açıkça atanmış kullanıcı görüşünü girer | Kabul, ret veya çekimser uygulama görüşü |
| Oylamayı kapatma | Yönetici görüş toplamayı kapatır | Yeni uygulama oyu kabul edilmez |
| Gerçek toplantı kaydı | Tarih, toplantı sırası, yer, dayanak, fiilî katılım ve toplantıda kullanılan oylar | Yönetici tarafından gerçek kayıtlarla karşılaştırılarak girilen ayrı veri |
| Tutanak | Sonuç metni, teklif sürümü, katılım ve oylar birlikte sabitlenir | Çıktı alınabilir tutanak kaydı |
| İmzalı nüshalar | Katılan malik/temsilcinin fiziksel imzalı nüsha referansı ve tarihi | Kullanıcı tarafından bildirilen imza kanıtı referansı |
| Karar defteri | Defter, sayfa, karar numarası ve işleme tarihi | Fiziksel defterdeki kaydın referansı |

Uygulama oyları gerçek toplantının oy alanlarını doldurmaz. Her iki grubun toplamları ve oranları ayrı gösterilir. Yazdırma veya PDF kaydetme kayıt aşamasını, oyları veya imza durumunu değiştirmez.

Yayımlanmış teklifin metni ve katılım listesi düzenlenemez. Yeni metin için önceki kayda bağlı yeni taslak açılır; önceki oy, tutanak, imza ve defter izleri eski kayıtta korunur. Yeni taslakta oy veya imza kanıtı bulunmaz.

## Katılım ve oranların tanımı

Her yüzde yanında pay ve payda gösterilir. Sıfır veya bilinmeyen paydada yüzde `null` / “—” olur.

| Gösterge | Pay | Payda |
| --- | --- | --- |
| Uygulama katılımı | Görüşünü kaydeden atanmış hesap | Bu öneride doğrudan oy kullanmaya uygun atanmış hesap |
| Uygulama kabul / ret / çekimser | İlgili görüş sayısı | Kaydedilmiş tüm uygulama görüşleri |
| Malik katılımı | Fiilen katılan/temsil edilen farklı malik | Kaydedilen toplam malik tabanı |
| Arsa payı katılımı | Katılan satırların ortak tabandaki payı | Toplam arsa payı |
| Toplantı oy dağılımı | İlgili kabul, ret veya çekimser yasal oy sayısı | Kaydedilmiş toplantı oylarının toplamı |
| Kabul / katılan oy | Kabul oyu | Toplantıda temsil edilen ve oya uygun oy sayısı |
| Kabul / toplam arsa payı | Kabul lehindeki pay | Toplam arsa payı |
| İmza referansı ilerlemesi | Referansı kaydedilmiş katılım satırı | Fiilen katılan malik/temsil satırları |

Katılmayan, katılımı henüz bilinmeyen, oy hakkı dışında kalan, oyu kaydedilmemiş ve çekimser durumları ayrı değerlerdir. Kaydedilmemiş oy ret veya çekimser olarak doldurulmaz. Kabul oranı hesaplanırken çekimserler görünmez kılınmaz.

Vekâleten katılım ayrıca sayılır. Bir kişi, bağımsız bölüm, malik kaydı, temsilci ve uygulama hesabı aynı kavram değildir. Bu nedenle sakin hesabının olması kendiliğinden malik veya oy yetkisi oluşturmaz. Demo sakininin bir satıra bağlanması yöneticinin açık seçimidir; ad benzerliğinden üyelik eşleştirmesi yapılmaz.

## Mevzuat kontrolü ve hesap sınırı

Ana kaynak [634 sayılı Kat Mülkiyeti Kanunu'nun güncel konsolide metni](https://www.mevzuat.gov.tr/MevzuatMetin/1.5.634.htm), değişiklik kaynağı [22 Mayıs 2026 tarihli Resmî Gazete / 7579](https://resmigazete.gov.tr/eskiler/2026/05/20260522-1.htm) metnidir. Kaynaklar 24 Aralık 2026'da yeniden kontrol edilmiştir.

Bu sürümde otomatik hesap **tek bina, bire bir malik–bağımsız bölüm ilişkisi, eksiksiz ortak pay tabanı, doğrudan katılım, incelenmiş yönetim planı, liste ve konu** ile sınırlıdır. Vekâlet, müşterek malik, birden çok bölüm, özel oy istisnası, toplu yapı veya eksik dayanak varsa istatistikler görülebilir; çoğunluk sonucu incelemeye bırakılır. Verilen onay kutuları gerçek kimlik veya belge doğrulaması değildir.

| Profil | Sayısal önizleme | Kaynak |
| --- | --- | --- |
| İlk toplantı | Katılımın hem sayı hem arsa payında yarıdan fazla olması | KMK m30 |
| Olağan yönetim kararı | Katılan oya uygun tabanın yarısından fazla kabul; ilk toplantı yeter sayısı ayrıca kontrol edilir | KMK m30–31 |
| Yönetici seçimi | Bütün tabanın hem sayı hem arsa payı çoğunluğu | KMK m34 |
| Denetçi seçimi | Bütün tabanın hem sayı hem arsa payı çoğunluğu | KMK m41; denetçinin malik sıfatı ayrıca incelenir |
| Normal yönetim planı değişikliği | Bütün malik tabanının en az 4/5 kabulü | KMK m28 |
| Faydalı yenilik | Özel durumlar dışında sayı ve arsa payı çoğunluğu | KMK m42 |
| Oybirliği gerektiren konu | Bütün doğrulanmış tabanın kabulü; diğer resmî işlem şartları ayrıca incelenir | KMK m44–45 |

İkinci toplantı için ilk toplantı tarihi ve 7–15 günlük aralık ayrıca incelenir; ikinci toplantı özel karar eşiklerini düşürmez. Toplu yapı plan değişikliğinin güncel 2/3 tabanı, normal apartman için 4/5 hesabının yerine uygulanmaz; temsilciler kurulu ilk sürümün otomatik hesabı dışındadır.

KMK m31'de çoklu bölüm için 1/3 oy sınırı, müşterek malik temsili, vekalet ve konuya özgü oy hakkı kuralları bulunur. Bunlar tek “daire başına bir oy” varsayımıyla çözülmez. m19 yazılı rıza, m42 ısıtma/erişilebilirlik istisnaları, m43 gider paylaşımı istisnaları ve m44 ilave tapu/tescil işlemleri genel yenilik profiline otomatik sokulmaz.

Sonuç etiketi **sayısal eşik önizlemesidir**. `canExecute:false` ve bağlayıcılık dışı kaynak bilgisi saklanır. Uygulama kararın hukuki geçerliliğini, imzayı veya yönetimin işlem yetkisini onaylamaz. Yeter sayı sağlanmayan toplantı da gerçek sonucu ile tutanaklaşabilir; eksik oy ve karşıoy gerekçesi görünür kalmalıdır.

## Tutanak ve baskı

A4 çıktı en az şu bilgileri içerir:

1. Öneri ve tutanak kimlikleri, metin sürümü, kayıt tarihi ve kaydı yapan kişi.
2. Oylanan metin, karar türü ve varsa kaynak yıllık iş/masraf/evrak referansı.
3. Gerçek toplantı tarihi, sırası, yeri ve kayıt dayanağı.
4. Malik, bağımsız bölüm, temsil, ortak tabanda arsa payı ve katılım satırları.
5. Uygulama görüşleri ile gerçek toplantı oylarının ayrı toplamları ve açık paydaları.
6. Toplantı yeter sayısı, karar eşiği veya inceleme nedenleri; kaynak sürümü.
7. Sonuç metni ve karşıoy gerekçeleri.
8. Toplantıya katılanlar için boş fiziksel imza alanları; bildirilen imza ve defter referansları.

KMK m32'deki karar defteri, katılanların imzaları ve karşıoy gerekçesi şartı [resmî metinde](https://www.mevzuat.gov.tr/MevzuatMetin/1.5.634.htm) yer alır. PDF üretmek veya imza referansı girmek bu şartların gerçekleştiğini otomatik doğrulamaz. Kullanılan fiziksel defterde çıktı/ek usulü ayrıca değerlendirilir.

## Roller, paket ve görünürlük

| Rol | Yapabildiği işlemler |
| --- | --- |
| Yönetici | Taslak hazırlama, yayımlama, kapatma, gerçek toplantı ve tutanak, imza/defter referansı |
| Danışman | Taslak hazırlama/düzenleme ve kayıt inceleme; yönetici beyanlarını yapamaz |
| Sakin | Yalnız hesabına açıkça bağlı yayımlanmış öneride kendi uygulama görüşü; toplu sonuç ve paylaşılan sonuç metni |
| Avukat / denetçi | İnceleme ve çıktı; kayıt değiştiremez |
| Saha ekibi | Bu çalışma alanına erişmez |

Yazma işlemleri mevcut güncel Pro / Premium `documents.guided_preparation` hakkına bağlıdır. Paket düşüşü eski kayıtları veya çıktı erişimini silmez. Sakin projeksiyonu diğer maliklerin adlarını, kişi bazlı oylarını, vekalet ve imza referanslarını içermez. Tarayıcı demosundaki rol ayrımı gerçek sunucu yetkilendirmesi değildir.

## Teknik uygulama

- `decision-voting.js`: saf kayıt/izin/sürüm/hesap kuralları; `YonetirDecisionVoting` UMD export'u. `createEmpty`, `validateStore`, `read`, `save`, `apply`, `select`, `summarize` API'si.
- `decision-voting-ui.js`: hazırlık, katılım, oy, tutanak ve imza ekranlarının HTML'i.
- `decision-voting-controller.js`: form tamponları, gezinme, rol/paket kontrolleri ve tarayıcı kaydı.
- `decision-voting-print.js`: escaped A4 HTML tutanağı; baskı kayıt durumunu değiştirmez.
- `decision-voting.css`: mevcut Yönetir tasarımına uyumlu dar ve geniş ekran yerleşimi.
- `app.js`: `decisions` route'u, rol menüleri, kaynak köprüleri ve form olayları.
- `annual-plan-ui.js`, `daily-finance-ui.js`, `document-controller.js`, `owners-guide-ui.js`: ilgili kayıt üzerinden teklif hazırlığına giriş.

Yerel depo `yonetir-decision-voting-v1`; başlangıç `{version:1, revision:0, proposals:[]}`. Kaynak kayıtlar ayrı depolarda kalır. Her yazma önce mevcut tarayıcı deposu ile okunan sürümü karşılaştırır. Bozuk JSON/sürüm, kota hatası veya sekme çakışması önceki verileri sıfırlamamalıdır. Başarı mesajı ancak depoya yazma tamamlandığında gösterilir. Form verileri hata ve yeniden çizim sırasında korunur.

`proposal.create/edit/publish/close/clone`, `opinion.cast`, `meeting.record`, `minutes.finalize`, `signature.record` ve `book.record` komutları rol, bina kapsamı, paket ve kayıt sürümünü denetler. Yayımdan sonra kaydedilmiş oyların, toplantının ve imzaların eski metinle bağı korunur.

## Codex için gerçek hizmete geçiş gereksinimleri

Bu geliştirme çalışan tarayıcı prototipidir. Üretim uygulaması aşağıdaki işleri aynı kabul kapsamına almalıdır:

1. **Bina üyeliği ve rol:** Arslan dahil gerçek bina seçimi, üyelik/temsil kayıtları ve tüm sorgularda sunucu tarafında kurum/bina kapsamı. Kullanıcının gönderdiği rol veya bina kimliği yetki kaynağı olamaz.
2. **Katılım tabanı:** Tapu ve yönetim kayıtlarından sürümlü malik/bölüm/pay listesi; co-owned, multiple-unit ve proxy ilişkileri ayrı veri modeli. Gündeme göre oy hakkı ve temsil kontrolü.
3. **İşlem bütünlüğü:** Teklif revizyonu, oy ve geçmiş kayıtlarının ilişkisel veritabanı işlemlerinde yazılması; idempotency ve optimistic concurrency. `(proposal_revision, eligible_voter)` için benzersizlik.
4. **Gizlilik:** Sakin API'si yalnız kendi oyunu ve izin verilen toplu sonucu döndürmeli; yöneticiye özel kişi, vekalet, imza ve iç belge alanları yanıt payload'ında bulunmamalı. Özel dosyalara süreli yetkili erişim.
5. **Tutanak nüshası:** Kayıtlı öneri/revizyon/katılım/oy snapshot'ından tekrar üretilebilir PDF; değişiklik yeni nüsha olarak saklanmalı. Baskı veya indirme olayları karar/imza durumunu yükseltmemeli.
6. **İmza ve tebligat:** Gerçek imzalı nüsha yükleme, içerik türü/boyut kontrolü, erişim ve saklama politikası. Elektronik imza veya resmî bildirim entegrasyonu ayrı doğrulanmış servis ve hukuk kapsamıdır; uygulama görüş oyu yerine kullanılamaz.
7. **İşin uygulanması:** Oylamadan iş emri/harcama aktarımı ayrı yönetici incelemesi ve yetki dayanağı gerektirir. Sayısal çoğunluk tek başına ödeme veya tahakkuk başlatmamalı; mevcut yetkili rutin bakım işlemlerinin tamamına gereksiz kurul zorunluluğu konulmamalı.
8. **Değişen mevzuat:** Kaynak/effective date/checked date sürümleri korunmalı; yeni karar tipi veya geçmiş/farklı rejim için kontrolsüz varsayılan çoğunluk uygulanmamalı.
9. **Kabul testleri:** Farklı bina erişimi, yetkisiz oy, yinelenen oy, aynı metne karşı kullanılan oy, kapalı oylama, ret/çekimser/kayıtsız ayrımı, çoğunluk sınır değerleri, vekalet istisnaları, PDF snapshot'ı ve eksik imza senaryoları.

Gerçek SMS, WhatsApp, banka, elektronik imza veya resmî bildirim gönderimi bu geliştirmede yapılmaz.

## Tamamlanan doğrulama

- `node --test tests/*.test.mjs`: **153/153 test başarılı**. Yeni kayıt katmanı için 19, tutanak çıktısı için 7 odaklı test içerir.
- `tests/decision-voting-smoke.py`: kaynak köprüleri ve taslak tamponları, yönetici–sakin uçtan uca akışı, uygulama ve toplantı oylarının ayrılığı, yüzde/payda hesapları, tutanak snapshot'ı, baskıda değişmezlik, ret veren dahil imza kayıtları ve defter önkoşulları başarılı.
- Aynı entegre testte rol/paket sınırları, sakin DOM mahremiyeti, kota hatası, bozuk depo, gerçek iki sekme çakışması ve 320/390/1440 px görünüm kontrolleri başarılı.
- `tests/smoke.py`, `tests/first-release-smoke.py`, `tests/document-smoke.py`: mevcut giriş, aidat, masraf, yıllık plan, talep, rol, mobil gezinme ve Pro evrak akışları başarılı.
- Gerçek `node scripts/dev.mjs` sunucusunda beş yeni JS/CSS dosyası HTTP 200 ve yerel dosyayla aynı içerikte sunuldu. Yönetici ve sakin ekranları JavaScript veya yerel HTTP hatası olmadan açıldı.
- Uygulamanın gerçek çıktı iframe'inden A4 PDF üretildi. Tutanak kimliği/sürümü her bölümde, katılım tablosu ayrı sayfada; fiziksel imza alanları boş ve imza/defter durumu değişmeden kaldı. Örnek çıktı beş sayfadır; örnek malik ve oy bilgileri gerçek Arslan Apartmanı kayıtları değildir.

Kontroller demo işlevlerini doğrular; gerçek kimlik, elektronik imza veya hukuki geçerlilik doğrulaması yerine geçmez.
