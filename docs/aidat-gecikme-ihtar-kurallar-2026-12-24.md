# Yönetir — aidat gecikmesi, ihtar hazırlığı ve apartman kuralları

**Tarih:** 24 Aralık 2026 · **Hedef dal:** `work/yonetir-premium250-20261210`

Bu dilim kullanıcının aidat gecikme hesabı, ihtar ve apartman kuralları talebini mevcut demoya bağlar. Aidat, masraf, yıllık iş planı ve talepler ilk sürümün merkezinde kalır. Sayaç okuma açılmaz. Arslan Apartmanı ayrı kurulum taslağıdır; sadece adı bilinen binaya daire, yönetim planı, borç veya karar uydurulmaz. Çalışan senaryo Çınar Park örnek kapsamındadır.

## 1. Bu dalda çalışan davranışlar

| Alan | Gerçekleştirilen davranış | Sınır |
|---|---|---|
| Aidat listesinden hesap | Ödenmemiş aidatta “Gecikme hesabı”; bağımsız bölüm, anapara ve kayıtlı nominal vade forma gelir. | Hukuki başlangıç tarihi otomatik doldurulmaz. |
| Hesap çalışma alanı | Dönem, anapara, başlangıç belgesi, yönetim yetkisi, kısmi ödeme ayrıştırmaları; tutar ve gün dökümü. | Muhasebeye borç yazmaz. |
| İçerik incelemesi | Danışman/avukat varsayımları ve dayanakları inceleyip not kaydeder. | Hukuken kesin alacak veya geçerli tebligat onayı sayılmaz. |
| Yazdırma | A4 hesap dökümü, ödeme/ihbar hazırlık metni, düzenleyen ve inceleyen imza alanları. | “Taslak / gönderilmedi” görünür; yazdırma durumu değiştirmez. |
| Danışmanlık köprüsü | Hesap kimliği/sürümü ve ayrı tutarlar yeni, henüz kaydedilmemiş dosya formuna taşınır. | Yalnız kalan anapara dosyanın anaparası olur; tazminat ona eklenmez. |
| Bina kuralları | Kategori, metin ve yönetim planı/kurul kararı/belge dayanağı ile taslak; yöneticinin açık yayın işlemi. | AI önerisi veya boş şablon, yürürlükte kural sayılmaz. |
| Kural sürümleri | Yeni taslak hazırlanırken önceki yayın sakinlerde görünmeye devam eder; yayın/geri çekme geçmişi korunur. | Bir metin değişikliği önceki yayını sessizce değiştirmez. |
| Bildirim dosyası | Yayımlanmış kural, ilgili daire, olay özeti, iç delil ve inceleme notları; ayrı uyarı taslağı. | “İhlal kesinleşti” veya para cezası üretilmez. |
| Sakin açıklaması | İlgili daire kendi özetini ve kendisiyle paylaşılan uyarıyı görüp açıklama verebilir. | Diğer daire dosyaları, yönetim iç notları ve yayımlanmamış uyarı gizlidir. |
| Uyarı çıktısı | A4 uyarı taslağı ve imza alanları; yönetici ayrıca ilgili dairenin uygulama ekranında paylaşabilir. | Uygulamada görünür olmak SMS/e-posta/noter gönderimi veya resmî tebliğ değildir. |

Yeni kurallar deposu boş başlar. Örnek ekran görüntülerinde kullanılan kurallar ve dayanak referansları test verisidir; uygulamada önceden onaylanmış olarak dağıtılmaz.

## 2. Mevzuat doğrulaması ve hesap politikası

### KMK m.20

Resmî birleştirilmiş metin, ortak gider veya avans payını tamamen ödemeyen malikin geciktiği günler için **aylık yüzde beş gecikme tazminatı** yükümlülüğünü düzenler. Ürün bu kalemi “normal faiz” veya “ceza faizi” adıyla diğer kalemlerle birleştirmez.

- Kaynak: [634 sayılı Kat Mülkiyeti Kanunu](https://www.mevzuat.gov.tr/MevzuatMetin/1.5.634.htm), m.20.
- Oranın %5’e değişimi: [5711, m.9 ve m.25](https://www.resmigazete.gov.tr/eskiler/2007/11/20071128-1.htm), 28 Kasım 2007 / 26714.
- Politika: `KMK20_MONTHLY_5_2026_12_24`, sürüm `2026-12-24.1`.
- Desteklenen tek oranlı başlangıç: `2007-11-28`; kaynak kontrol tarihi `2026-12-24`.
- Daha eski/karma dönem ve kaynak kontrol tarihinden sonraki kesimler inceleme engeli üretir. Gelecek tarihler için eski kaynakla otomatik onay verilmez.

Kanun metni “gecikilen günler” ve aylık oranı söyler; **30’a bölmeyi açıkça emreden günlük hesap formülü içermez**. Bu nedenle demodaki `simple_daily_30` bir önizleme tercihidir. Form ve çıktı, başlangıcın dahil ve kesim gününün hariç olduğunu açıklar. Anaparaya ayrılan ödeme kendi gününden itibaren anaparayı azaltır. Kuruş hesapları tamsayı, çarpımlar `BigInt`; toplam bir kez yarım-yukarı yuvarlanır. Segmentlerin kuruş payları toplamla uzlaşır.

Örnek test: 4.750 TL anapara; 1 Aralık dahil / 24 Aralık hariç; 10 Aralık’ta anaparaya ayrıldığı varsayılan 1.000 TL. İlk 9 gün 71,25 TL, sonraki 14 gün 87,50 TL; gecikme önizlemesi **158,75 TL**, kalan anapara **3.750 TL**, inceleme toplamı **3.908,75 TL**. Bu, hukuken kesin talep örneği değildir.

### Başlangıç tarihi ve ödeme mahsupları

Vade, kararın öğrenilmesi/bildirimi ve hesap başlangıcı ayrı alanlardır. Başlangıç vade öncesi olamaz; `vade + 1` otomatik genellemesi yapılmaz. Resmî UYAP arama indeksinde [26.02.2018](https://mevzuat.adalet.gov.tr/ictihat/412309800) ve [28.05.2012](https://mevzuat.adalet.gov.tr/ictihat/797431100) tarihli kayıtlarda öğrenme, toplantı katılımı ve bildirim araştırması görülmüştür. Doğrudan sayfalar okunabilir tam karar metni döndürmedi; bu indeks bulgusu otomatik bir içtihat algoritması için yeterli kabul edilmez.

[TBK m.100–102](https://www.mevzuat.gov.tr/MevzuatMetin/1.5.6098.pdf) kısmi ödeme ve birden fazla borca mahsup esaslarını düzenler. Her banka hareketi doğrudan anaparadan indirilmez. Demoda “anaparaya ayrılan tutar” alınır; mahsup varsayımı açık teyit edilmeden hesap incelenemez. Bileşikleştirme yapılmaz; TBK m.121 ve [3095 m.3](https://www.mevzuat.gov.tr/MevzuatMetin/1.5.3095.pdf) ayrıca incelenmiştir.

### Genel kanuni faiz ayrı iş olarak kalır

3095 m.1’in 7589/10 ile değişen ve 31 Temmuz 2026’da yürürlüğe giren metni, ilgili TCMB reeskont oranının %80’i ve dönemsel değişim koşulunu esas alır. **Eski sabit yıllık %24 ürüne güncel varsayılan olarak konmaz.** Bu dilim güncel genel faiz oranını hesaplamaz ve KMK tazminatının üstüne başka faiz eklemez. Genel faiz, birlikte talep veya farklı borç türü için ayrı kaynak sürümü ve hukuk incelemesi gerekir.

### İhtar, tebligat ve kayıt ayrımı

[TBK m.117](https://www.mevzuat.gov.tr/MevzuatMetin/1.5.6098.pdf) ile [7201 m.1 ve m.7/a](https://www.mevzuat.gov.tr/MevzuatMetin/1.3.7201.pdf) birlikte değerlendirilir. Her aidat dosyasına zorunlu noter ara adımı veya sabit “7 gün” ihtar süresi atanmaz. Noter/UETS ve icra belgelerinin asıl referansları, mevcut avukat incelemesi ve dış işlem kaydı akışında ayrı tutulur.

Ödeme hatırlatması, taslak, dış kanaldan gönderim, teslim bilgisi, uygulamada okuma ve hukuken tebliğ farklı olaylardır. Bu dilim yalnız taslak ve uygulama içi görünürlüğü üretir; resmî teslim kanıtı oluşturmaz.

### Bina kuralları ve kişisel veriler

KMK m.18, m.19, m.28, m.33, m.35 ve m.36; bina özelindeki yönetim planı ve kararlar için temel kaynaklardır. Bir kullanıcının şikâyeti tek başına ihlali kanıtlamaz. Kural metni için dayanak ve yayın kontrolü; olay için açıklama ve inceleme süreci tutulur. Evrensel evcil hayvan yasağı, otomatik sessizlik saati, para cezası, kapıdan giriş engeli veya tahliye oluşturulmaz. Yönetim planı değişikliğinde m.28/m.70 ayrımı mevcut oylama ve evrak sisteminde korunur; tüm işler için tek oy eşiği kullanılmaz.

[18.02.2026 tarihli 2026/348 sayılı KVKK İlke Kararı](https://www.resmigazete.gov.tr/eskiler/2026/03/20260331-7.pdf), Resmî Gazete 31 Mart 2026 / 33210’da yayımlanmıştır. Ortak alanlara borç listesi asılmasına son verilmesini, mevcut listelerin kaldırılmasını ve yalnız ilgililerin erişebileceği kapalı yöntemleri ister. Bu nedenle halka açık borç panosu, ortak QR ile borçlu listesi ve topluca baskı yapmak yeni akışın parçası değildir. Daire numarasıyla kişiyi belirlenebilir kılmak anonimlik sağlamaz. Hukuki dayanağı bulunan sınırlı malik paylaşımı ile herkese açık ifşa aynı kabul edilmez.

## 3. Teknik sözleşmeler

### Hesap domain’i

Dosyalar: `arrears-workflows.js`, `arrears-ui.js`, `arrears.css`.

```js
YonetirArrears.getPolicy()
YonetirArrears.calculate(input)
YonetirArrears.createStore()
YonetirArrears.validateStore(store)
YonetirArrears.select(store, context)
YonetirArrears.apply(store, context, command)
```

`input` alanları: başlık, bağımsız bölüm, `principalCents`, `dueOn`, `startOn`, `asOf`, politika/yöntem, yöntem teyidi, üç dayanak referansı, tarihli/anaparaya ayrılmış ödeme satırları ve mahsup teyidi. Hesap, `blockers`, parçalı dönemler, kalan anapara, tazminat önizlemesi ve inceleme toplamını döndürür.

Kayıt `{id, tenantId, buildingId, version, input, calculation, status, review, history}` taşır. `calculation.save` önceki sürümü korur ve yeni incelemeyi sıfırlar. `calculation.review` güncel taslağı ve tamamlanmış dayanakları gerektirir. `expectedRevision` ve `expectedVersion` çakışmayı reddeder. İncelenmiş kayıtta bile `canExecute:false`, `ledgerMutation:false`, `ordinaryInterestIncluded:false`, `legalValidity:'not_assessed'` kalır.

### Kural ve olay domain’i

Dosyalar: `building-rules.js`, `building-rules-ui.js`, `building-rules.css`.

Saf `createStore/validateStore/apply/select` işlemleri, kural yayın snapshot’ı, iç olay kayıtları, ilgili daireye paylaşılan uyarı snapshot’ı ve sakinin açıklamalarını korur. Bildirim önce tarafsız bir olay kaydıdır; kişi hakkında kesin hukuki niteleme üretmez. Daha sonra kural güncellenmesi, eski olayın dayandığı yayımlanmış sürümü değiştirmez.

Depolar `yonetir-arrears-v1` ve `yonetir-building-rules-v1` anahtarlarında tutulur. Bozuk veri otomatik boş depoyla değiştirilmez. Kaydetmeden önce okunan ham veri karşılaştırılır; başka sekmedeki değişiklik üzerine yazılmaz. Depolama hatasında önceki kayıt korunur ve formdaki bilgiler kalır. Bunlar demo tutarlılık tedbirleridir; sunucu yetkilendirmesi veya kalıcı çok kullanıcı veri tabanı yerine geçmez.

### Danışmanlık köprüsü

`advisoryController.startDraft(source)` mevcut profesyonel dosya akışını kullanır. Kaynak `{topic,title,unit,amountCents?,sourceKind?,sourceId,sourceVersion,sourceSummary}` doğrulanır ve yeni dosya modalında gösterilir. Modal açılması veya iptal edilmesi kayıt yazmaz. Kullanıcı kaydettiğinde değişmez `sourceSnapshot` dosyada saklanır. Kaynak metni HTML olarak çalıştırılmaz.

Kural olayından aktarım yalnız ilgili olay özeti, kural referansı ve kapsamı taşır; iç delil, inceleme notu ve sakin özel açıklaması otomatik özet içine eklenmez. Hukuk dosyasına gerçekten gerekli belgelerin erişimi sonraki sunucu kapsamındaki seçili paylaşım işi olacaktır.

## 4. Rol ve paket matrisi

| İşlem | Yönetici | Danışman | Avukat | Denetçi | Sakin / saha |
|---|---|---|---|---|---|
| Hesap taslağı | Oluştur/düzenle | Oluştur/düzenle | Oku | Oku | Erişemez |
| Hesap incelemesi | Oku | İncele | İncele | Oku | Erişemez |
| Kural taslağı | Oluştur/düzenle | Oluştur/düzenle | Oku | Oku | Yayımlanan genel kuralları oku |
| Kural yayını | Açık yayın/geri çekme | Hazırla | Oku | Oku | Yok |
| Olay dosyası | Oluştur/yönet | Oluştur/incele | İncele | Oku | Sakin: yalnız kendi dosyası; saha: olay erişimi yok |
| Uyarı taslağı | Hazırla | Hazırla | Hazırla | Oku | Sakin: yalnız paylaşılan metin |
| Uygulamada uyarı paylaşımı | Açık işlem | Yok | Yok | Yok | İlgili sakin açıklama verebilir |
| Danışmanlık yeni dosya köprüsü | Aç | Aç | Mevcut dosyayı incele | Yok | Yok |

Hesaplar mevcut `collections.operational_followup`, kural yönetimi mevcut `advisory.case_management` kapsamını kullanır. Paket kataloğu ve 250 TL fiyatı değiştirilmez; yeni gereksiz plan sürümü oluşturulmaz. Temel pakete geçiş geçmiş kayıtları silmez. Hukuk masrafları, avukat ücreti ve noter/gönderi giderleri mevcut ayrı öneri ve onay akışında kalır.

## 5. Codex için sonraki üretim dilimleri

### A. Kalıcı kayıt ve gerçek yetki — ilk bağımlılık

Postgres’te tenant/building/unit membership, malik/kiracı ilişkisinin başlangıç-bitiş tarihleri ve yetki kayıtları kurulsun. Her sorgu ve mutasyon sunucuda tenant, bina, rol ve ilgili bağımsız bölüm üyeliğiyle sınırlandırılsın. Tarayıcıdan gelen `role`, `canManageRules`, `actorName` veya `planCode` yetki kaynağı olmasın. Kaynak metin ve şablon sürümleri değişmez kayıtlara bağlansın. Belgeler özel depoda, kısa ömürlü kapsamlı erişimle saklansın.

Kabul ölçütü: B binasının yöneticisi A binası kimliğiyle veri okuyamaz/yazamaz; bir sakin başka daire URL’si veya API kimliğiyle olay/borç göremez. Yetki düşürülmesi sonraki istekte etkilidir. Değişiklikler transaction + sürüm koşulu + kalıcı audit olayı olarak atomik yazılır.

### B. Tahakkuka işleme ve muhasebe — bu dilimde tamamlanmadı

`Charge`, `Payment`, `Allocation`, `CompensationCalculation`, `Approval`, `LedgerPosting`, `Reversal` ayrı kavramlar olmalı. Anapara, KMK gecikme tazminatı, genel faiz ve harç/masraf farklı muhasebe kalemlerinde durmalı. Borca işleme yalnız güncel kaynak, belge teyidi, uzman incelemesi ve yetkili yönetici onayından sonra açık işlemle yapılmalı.

Kabul ölçütü: Aynı hesap/sürüm iki kez işlenemez; idempotency key ve benzersiz kayıt kısıtı vardır. Sonradan ödeme, mahsup veya başlangıç düzeltilince eski kayıt silinmez; gerekçeli ters kayıt ve yeni hesap oluşturulur. Gönderim/işleme worker’ı tekrar çalıştığında çifte borç üretmez. Kısmi ödeme dağılımı TBK mahsup tercihi ve belge referansıyla doğrulanır. Onaysız hesap sakinin kesin borcuna yansımaz.

### C. Hatırlatma ve gönderim

Önce doğrulanmış muhatap, iletişim tercihi ve uygun hukuki dayanak; sonra metin önizlemesi, yetkili onayı ve gönderim kuyruğu. `draft`, `approved`, `queued`, `providerAccepted`, `delivered`, `failed` olayları ayrı tutulmalı. Uygulamada `viewed`, resmî kanalda hukuki tebliğ kanıtı ayrı model olmalı. Tutar veya muhatap değişirse gönderim onayı geçersizleşmeli.

Kabul ölçütü: Ödeme gelince henüz gönderilmemiş eski tutarlı hatırlatma durur. Sağlayıcı timeout’u yeniden gönderimde kopya yaratmaz. Gönderim maliyeti ve kanal kullanıcıya görünür. Dış sisteme gönderim yetkisi iş emrinden gelir; genel AI yanıtı kendiliğinden mesaj göndermez.

### D. Hukuk ve imzalı evrak

Danışmanın uzlaşma/iletişim adımları, yetkili avukat kimliği, vekâlet/yetki ve masraf onayı mevcut dosya mantığının sunucu uygulamasına taşınmalı. Noter/UETS/uyap-adapter erişimi gerçek yetki ve sözleşme olmadan varmış gibi gösterilmemeli. Dava öncesi arabuluculuk gereği dosya türüne göre kontrol edilmeli; her icra adımının ortak ön koşulu olarak genellenmemeli. Avukatlık Kanunu m.35 ve 6325 m.18/B bu dilimden sonra tam dosya gereksinimleriyle ayrıca doğrulanmalı.

Kabul ölçütü: Taslak → onaylı metin → imzalı nüsha → dış işlem referansı → teslim/tebligat delili ayrıdır. Fiziksel karar defterine alınacak gerçek kurul kararında ilgili toplantı, oy/arsa payı, imza ve defter sayfası mevcut oylama modülüne bağlanır. Her ödeme hatırlatması veya komşu bildirimi kendiliğinden kurul kararı sayılmaz.

### E. Mevzuat sürümleri ve AI

Kaynak URL’si, madde, yürürlük aralığı, doğrulayan kişi, kontrol tarihi, hüküm metni ve hukuk politikası ayrı sürümlensin. AI yalnız bina özelindeki erişebildiği belgelerden kaynak göstererek öneri hazırlasın. Yetersiz dayanakta eksik alanı söylesin. Kural yayını, tahakkuk, noter gönderimi ve dava başvurusu araçlarını serbestçe çağırmasın. Kaynak yenilendiğinde geçmiş hesabı sessizce yeniden yazmasın; etkilenen dosyalara yeni inceleme görevi oluşturulsun.

Kabul ölçütü: Kaynağı olmayan oran veya yasak nihai belgeye çıkamaz; istem manipülasyonu içeren yüklenmiş belge yetkiyi yükseltemez. Üretim onayı her zaman ilgili rol ve sürümle denetlenir. AI maliyeti, gecikme, iptal, başarısız üretim ve kullanıcı düzeltmesi ölçülür; gerçek kişisel veriler gereksiz sağlayıcı loglarına yazılmaz.

## 6. Doğrulama ve kalan sınırlar

Domain testleri parasal hassasiyet, tarih/mahsup sırası, rol/paket engelleri, eski sürüm korunması, yanlış kapsam ve bozuk depo reddini kapsar. Tarayıcı testleri aidattan başlama, form koruma, danışmana kaydedilmemiş aktarım, yayın ve ilgili sakin açıklamasını dener. Yazdırma öncesi/sonrası depo aynı kalmalıdır. 320/390/1440 px görünümde taşma olmamalı; mobil form alanları 16 px ile iOS odak yakınlaştırmasına karşı okunabilir olmalı.

Bu dal statik demo olarak kalır: gerçek hesaplar arası sunucu verisi, banka mutabakatı, günlük otomatik tahakkuk, noter/UETS, canlı AI, e-imza, imzalı belge doğrulaması ve üretim yayını bu teslimde tamamlanmış sayılmaz. Çalışma dalının Vercel otomatik dağıtımı kapalıdır.


### Bu değişiklikte tamamlanan kontroller

- `node --test tests/arrears-workflows.test.mjs tests/building-rules.test.mjs tests/advisory.test.mjs`: **76 başarılı, 0 başarısız**.
- `python tests/arrears-ui_smoke.py --chromium-executable /tmp/chromium`: hedef hesap, rol, paket, baskı, kaynak verinin korunması, kota ve sekme çakışması akışları geçti. Ek 4750.1 / 0.29 TL eski kayıt dönüşümü regresyonları da geçti.
- `python tests/building-rules_smoke.py --chromium-executable /tmp/chromium`: yayın, eski sürüm, daire mahremiyeti, açıklama, paylaşım, baskı ve kapatma geçti.
- `python tests/smoke.py --chromium-executable /tmp/chromium` ve `python tests/advisory-smoke.py --chromium-executable /tmp/chromium`: mevcut ana akışlar ve hukuk dosyası akışı geçti.
- Node geliştirme sunucusundan gerçek HTTP ile ekranlar açıldı; yeni JS/CSS ve font varlıklarında başarısız yanıt veya tarayıcı JavaScript hatası görülmedi. Ekran görüntüleri sentetik verilerle üretildi.
