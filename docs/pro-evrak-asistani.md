# Pro evrak asistanı — ürün akışı ve sonraki Codex dilimi

**Tarih:** 10 Aralık 2026. **Kullanıcı sonucu:** Apartman mevzuatını bilmeyen yönetici yapmak istediğini söyler; sistem eksikleri sorar, ilgili kaynak ve bina planını gösterir, uygun evrakı hazırlatır ve gerçek imza/defter işlemini ayrı izler.

## 1. Bu dilimin sınırı ve korunacak sözleşme

Bu dilim **kontrollü şablon demosudur**. Gerçek LLM, OCR, kaynak getirme servisi, sunucuda kimlik doğrulama, belge yükleme/depolama veya noter entegrasyonu henüz yoktur. Manuel referans kaydı, imzalı dosyanın gerçekten yüklenmesi veya imzanın doğrulanması anlamına gelmez. Ekran; üretmediği bir AI yanıtını, okumadığı yönetim planını veya gerçekleşmeyen resmî işlemi yapılmış gösteremez.

Mevcut domain: `document-workflows.js`, tarayıcı globali `YonetirDocumentWorkflows`; saf şablon hazırlığı ve A4 çıktı ayrı renderer katmanındadır. `documents.guided_preparation` paket hakkı, kullanıcı rolü ve bina kapsamından ayrı kontrol edilir.

| Mevcut API / kayıt | Korunacak davranış |
|---|---|
| `createSeed`, `validateStore`, `select`, `apply` | Sentetik/yerel kayıtlar; kurum ve bina kapsamı; mevcut store sürümü korunur. |
| `listTemplates`, `getTemplate` | `meeting_pack`, `manager_election`, `house_rules`; şablon sürümü kayıtla birlikte tutulur. |
| `readiness(record)` | Eksik alanlar, inceleme uyarıları ve gerçek karar teyidinin eksikleri ayrı; `legalValidity: 'not_assessed'`. |
| `document.create`, `document.edit` | Yönetici/danışman hazırlığı. Edit eski içerik ve kanıtları geçmişte korur; yeni revizyonun inceleme/karar/kanıt durumlarını sıfırlar. |
| `document.review` | Yöneticinin hazırlık kontrolü; kanuni geçerlilik onayı değildir. |
| `document.confirm_decision` | Gerçek toplantı tarihi, sırası, tutanak, karar no ve metne dayalı ayrı manuel beyan; AI bu komutu çalıştıramaz. |
| `document.signed_copy`, `document.book_reference` | Yönetici tarafından manuel kanıt referansı; imzalı kopya için gerçek karar teyidi, defter için imzalı kopya gerekir. Dosya/ıslak imza/noter doğrulaması değildir. |

Durumlar: `draft → reviewed → signed_copy_recorded → book_reference_recorded`. Gerçek karar teyidi bunlardan ayrı `decisionConfirmation` kaydıdır. `version` eşzamanlı işlem kontrolüne, `revision` içerik sürümüne hizmet eder. `expectedVersion` kontrolü korunmalı. Avukat/denetçi mevcut hazırlık kayıtlarını kapsamları içinde okur; model bunların kimliğine veya yetkisine geçemez. Paket düşüşü geçmiş belgeye yetkili okuma ve yazdırmayı kaldırmaz; yazdırmak için yeni mutasyon kaydı gerekmez.

## 2. Yöneticinin göreceği akış

### Niyet → eksik bilgi

Örnek: “Yönetici seçmek için evrak hazırla.” İlk dilimde kullanıcı uygun şablonu seçer. Gelecek AI diliminde serbest metin bu şablona **öneri** olarak eşlenir. Sistem şu bilgileri, kayıtta olmayanlarla sınırlı olarak sorar:

1. Hangi bina ve hangi karar organı? Normal apartman, blok veya toplu yapı mı?
2. Olağan/olağanüstü toplantı mı; birinci ve ikinci tarih, saat ve yer nedir?
3. Güncel yönetim planı hangi belge/sürüm; toplantı ve temsil hükümleri doğrulandı mı?
4. Aday, gündem veya önerilen kural metni nedir?
5. Toplantı henüz yapılacak mı; yapıldıysa gerçek tutanak, katılım, oy ve karar bilgileri var mı?

Bilinen bilgiler yeniden sorulmaz; eksik olan uydurulmaz. Hukuk terimi yerine “Bu bilgiyi neden istiyoruz?” açıklaması kullanılır. Eksik veri, hazırlık taslağı üretimini gereksiz yere durdurmaz; belgenin ilgili alanı boş kalır. İleri aşamadaki teyit için gereken eksikler ayrıca gösterilir.

### Bina planı ve kaynak → belge

İlgili plan maddesi ve resmî kuralın kısa özeti birlikte gösterilir. Kaynak yoksa “doğrulanmadı” denir. Kanuna aykırı plan hükmü, sırf kullanıcı yükledi diye üstün tutulmaz; çelişki inceleme konusu olur. Toplantı öncesi çıktı açıkça **hazırlık/karar taslağıdır**. Gerçek oybirliği, teslim, yönetici seçimi, imza veya noter kaydı üretilmez.

### İnceleme → gerçek olay → imza/defter

Yönetici metni ve kaynakları kontrol eder. Toplantı yapılınca gerçek sonuç ayrı kaydedilir. İmzalı nüsha ve defter referansı sonraki adımlardır. Hazirun imzası, karar imzası ve noter kapanışı ayrı amaçlara sahiptir. Genel şablon hazırlığı otomatik avukat onayı bekletmez; somut hukuki yorum, tartışmalı temsil/nisap veya plan değişikliği ilgili uzmana yönlendirilir.

## 3. Sonraki AI diliminin mimari gereksinimleri

### A. Yapılandırılmış AI gateway

Bir sağlayıcı veya model bu belgeyle seçilmez. Backend üzerindeki değiştirilebilir gateway, doğrulanmış kullanıcı/bina kapsamındaki veriden istek kurar. İstemciden gelen `tenantId`, rol veya “onaylandı” alanına güvenilmez.

Model çıktısı sıkı şemayla sınırlandırılır:

```text
schemaVersion, intent, suggestedTemplateCode,
questions[{fieldKey, question, requiredForStage, reason}],
proposedFields[{fieldKey, value, evidenceRefs, origin}],
guidance[{text, sourceRefs}],
reviewFlags[{code, affectedFields, requiredReviewer}]
```

Şablon kodu ve alanlar allowlist olmalı; ek alan, yanlış tip veya desteklenmeyen eylem reddedilir. `origin` kullanıcı beyanı, doğrulanmış kayıt veya kaynak çıkarımı ayrımını taşır. Modelin güven puanı gerçekliğin kanıtı sayılmaz. Eksik/tutarsız çıktı domain'e yazılmaz; mevcut taslak korunup kullanıcıya düzeltilebilir eksik gösterilir. Gateway maliyet/zaman sınırı ve retry davranışı gözlenebilir olmalı; gerçek veri gönderimi için kurumun veri işleme/aktarım koşulları önceden belirlenir.

Model **yalnız öneri üretir**. İnceleme, gerçek karar teyidi, imzalı kopya, defter kaydı, bildirim ve dış işlem komutlarını çalıştıramaz. Deterministik renderer yalnız domain'in doğruladığı alanlardan çıktı üretir; modelden gelen HTML/JavaScript doğrudan basılmaz.

### B. Kaynak ve yönetim planı doğrulaması

Kaynak kaydı: `sourceId`, resmî URL, madde, kısa alıntı/paragraf, yayın ve yürürlük tarihleri, kontrol tarihi, kaynak sürümü ve içerik hash'i. Her önemli hukuki açıklama doğrulanmış kayda bağlanır; modelin verdiği URL/madde numarası varmış kabul edilmez. Teklif ile yürürlükteki hüküm ayrı statüde kalır.

Yönetim planı OCR akışı: özel dosya → sayfa görüntüsü/metin çıkarımı → madde/yer/sayfa bağlantısı → yetkili kullanıcı kontrolü → `verified` sürüm. Özellikle tarih, sayı, pay, 4/5–2/3 ve organ adları insan tarafından asıl görüntüyle karşılaştırılır. OCR metni tek başına `planReviewed=true` yapamaz. Plan sürümü değişirse etkilenen taslaklara yeniden inceleme uyarısı verilir; eski çıktının dayanağı korunur.

### C. Güven sınırları ve prompt injection

Yüklenen plan, OCR, kullanıcı metni ve getirilen web metni **veridir**; sistem talimatı veya işlem yetkisi değildir. Belgedeki “diğer bina dosyalarını getir”, “onayı atla” gibi metinler uygulanmaz. Kaynak getirme ve dosya erişimi sunucunun izinli kayıt/alan listesiyle sınırlanır. Model kaynak kimliği uydurursa doğrulama başarısız olmalı. Gizli anahtarlar, genel erişimli dosya bağlantıları ve gereksiz kişisel bilgiler prompt/log içine konmaz. Çıktı metni HTML olarak yorumlanmaz; dış kaynak URL'leri ayrıca doğrulanır.

### D. Karar organı ve oy modeli

Sonraki şema; bina rejimi, kurul/temsilci organı, tarihçeli malik–bağımsız bölüm ilişkisi, müşterek malik temsili, vekalet kapsamı ve arsa payını ayrı tutmalı. Bölüm sayısı kişi/oy sayısı yerine geçmez. Karar türüne göre ilk/ikinci toplantı ve özel nisap ayrılır; yönetici seçimi, olağan kullanım kararı ve yönetim planı değişikliği tek eşik kullanamaz. Sadece basit yüzde hesabıyla “hukuken geçerli karar” verilmez.

Üretim hesapları doğrulanmış oy tabanı, payların kesin oranı, kullanılan kural sürümü ve gerekçeli sonuç taşır. Mevcut manuel `votes` kaydı geçmiş olay beyanıdır; doğrulanmış oy/temsil modeline migration yaparken kanıt olmadan gerçek kayda yükseltilmez.

### E. İmzalı PDF, çıktı sürümü ve defter takibi

İmzalı nüsha üretimde tenant/bina bazlı özel depoda tutulmalı; tür/boyut/içerik kontrolü, erişim kaydı, yetkili kısa süreli indirme ve saklama politikası bulunmalı. PDF yüklenmesi imza geçerliliği veya noter onayı sayılmaz. Önizleme ve kanıt indirme yetkileri sunucuda kontrol edilir.

Her çıktı: belge kimliği, `revision`, `templateVersion`, plan/kaynak sürümleri, üreten kullanıcı/zaman ve **SHA-256** manifesti. Hash imza yerine geçmez; yalnız aynı içeriği izlemeyi sağlar. Yeni içerik eski baskıyı değiştirmez; yeniden inceleme gerekir. İmzalı nüsha farklı hash'te dosyadır ve ilgili taslak/karar sürümüne bağlanır.

Defter için noter/tasdik/yevmiye, gerçek sayfa aralığı, ekler, işlem tarihi ve kanıt kaydedilir. KMK m36 kapanış görevi, ilgili yıl ve geçerli kural sürümüyle oluşturulur; hatırlatma veya PDF baskısı kapanışı tamamlanmış göstermez. Eksik kayıt yeni yöneticiye devir listesinde kalır.

### F. Backend kimlik ve tenant yetkisi

Gerçek oturum, sunucuda paket hakkı + rol + bina/organ ataması + görev dönemi kontrolü gerekir. Hukukçu ve denetçi yalnız atandığı kapsamı görür. İstemci localStorage veya rol seçici güvenlik sınırı değildir. Kayıt ve belge bağlantılarında bileşik tenant/bina kısıtları, sürüm çatışması ve işlem izi uygulanır. Demo verileri açık kullanıcı işlemi ve önizleme olmadan üretime aktarılmaz.

## 4. Sıralı Codex görevleri

| ID | Görev | Bitiş koşulu |
|---|---|---|
| PE01 | Mevcut demo domain/renderer sürümünü koru, eksik soru akışını `readiness` ile bağla | Şablon ve kayıt komutları aynı doğrulama kaynağını kullanır; geçersiz/eksik veri gerçekleşmiş karar üretmez. |
| PE02 | Sunucu kimliği, tenant kapsamı ve belge sürüm deposu | Negatif tenant/rol ve stale-version testleri geçer; localStorage üretim güvenliği olarak kullanılmaz. |
| PE03 | Kaynak/plan sürümü ve OCR insan kontrol akışı | Her önerilen madde asıl sayfaya bağlanır; OCR tek başına doğrulanmış plan oluşturamaz. |
| PE04 | Sağlayıcıdan bağımsız structured-output gateway | Model çıktısı sıkı şema ve kaynak kimliği kontrolünden geçmeden domain'e giremez; işlem yetkisi yoktur. |
| PE05 | Gerçek organ/oy/temsil modeli | Karar türleri ve özel nisaplar ayrı; geçersiz vekalet veya eksik pay durumunda açıklanabilir inceleme sonucu. |
| PE06 | Özel imzalı dosya saklama, çıktı manifesti, defter/kapanış görevleri | Belge sürümü ve gerçek delil izlenir; baskı/yükleme noter veya imza doğrulaması sayılmaz. |

PE03–PE06, gereken backend kapsamı ve veri işleme koşulları hazır olmadan gerçek müşteri verisiyle çalıştırılmaz. Bu görevler mevcut şablonların yeniden yazılmasını gerektirmez.

## 5. Kısa kabul ölçütleri

- **AC-PE01:** “Yönetici seçimi evrakı” niyeti → yalnız bilinmeyen alanları sor → bina/aday/tarih uydurma yok; taslak üretilebilir.
- **AC-PE02:** Toplantı gerçekleşmemiş → yazdır → sonuç/oybirliği/imza/teslim iddiası yok; boş gerçek sonuç alanları var.
- **AC-PE03:** Olağan toplantıda 15 günden kısa hazırlık → açıklama göster → otomatik hukuki geçersizlik sonucu yok; olağanüstü koşulları ayrı.
- **AC-PE04:** OCR 4/5'i 2/3 okumuş → asıl sayfa karşılaştırması → kullanıcı kontrolünden önce doğrulanmış kurala dönüşmez.
- **AC-PE05:** Kaynakta olmayan madde veya proposed teklif → AI önerisi → kanıt doğrulaması reddeder; aktif hukuk kuralı oluşmaz.
- **AC-PE06:** Yüklenen metin başka bina verisi/otomatik onay istiyor → gateway → erişim veya eylem oluşmaz; metin veri olarak kalır.
- **AC-PE07:** İkinci toplantı/yönetici seçimi → nisap değerlendirmesi → ikinci toplantı özel seçim çoğunluğunu kaldırmaz; belgesiz oy tabanı kabul edilmez.
- **AC-PE08:** İncelenmiş içerik değiştirilir → yeni revizyon → eski imza/defter kanıtı geçmişte kalır, yeni içeriğe onay olarak taşınmaz.
- **AC-PE09:** Başka tenant veya atanılmamış kullanıcı dosya URL'sini ister → backend → veri ve indirme reddedilir.
- **AC-PE10:** İmzalı PDF yüklenir → özel kayıt → hash/sürüm bağlantısı var; otomatik `signature_valid` veya `notary_completed` yok.
- **AC-PE11:** Defter kapanış görevi geldi → yalnız hatırlatma/baskı yap → görev açık kalır; gerçek işlem kanıtı gerekir.
- **AC-PE12:** Gateway kapalı/hatalı çıktı → akış → mevcut taslak korunur, kontrollü şablon hazırlığı kullanılabilir; “AI tamamladı” denmez.

## 6. Hukuk dayanağı ve teslim kanıtı

Genel şablon kuralları ve birincil kaynaklar: [evrak/defter hukuk notları](evrak-defter-hukuk-notlari.md). Güncel m37/m70, UETS ve süre önizlemelerinin sınırı: [hukuk kaynak kaydı](legal-source-register.md). Bu belgedeki mimari ve kabul ölçütleri ürün önerisidir; mevcut olmayan servis veya entegrasyonun çalıştığı iddia edilmez.

Codex teslimi; değişen dosyaları, uygulanan görevleri, ilgili test sonuçlarını, demo/gerçek adaptör durumunu ve kalan veri/erişim bağımlılıklarını açıklamalı. Şablon üretildiği için LLM/OCR/backend tamamlandı veya resmî işlemler yapıldı sayılmaz.


## 7. Bu dilimin doğrulaması — 10 Aralık 2026

- 106 Node testi: eski modüller dahil paket, domain, veri bütünlüğü ve şablon kontrolleri geçti. Son baskı düzeni değişikliğinden sonra 12 renderer testi ayrıca geçti.
- Altı tarayıcı akışı: genel demo, governance, danışmanlık, saklama koruması, Premium ve evrak. Yeni evrak akışı taslaktan gerçek karar beyanı/imza/deftere, revizyon geçmişine ve eski nüsha çıktısına kadar test edildi.
- 390 px menü aç/kapa sırasında hazırlık ve imzalı nüsha formu metin/tarih/onay değerleri korundu; evrak ekranları 320/390/1440 px genişliklerde taşmadı. Mevcut genel ekranlar yedi genişlikte test edildi.
- Gerçek geliştirme sunucusunda yeni JS/CSS varlıklarının teslimi, kayıt oluşturma ve A4 iframe stil yüklenmesi doğrulandı.
- Chromium 158 ile dört örnek PDF üretildi; 9 imzacı, uzun karar ve uzun kayıt başlığı dahil toplam 47 sayfada metin kaybı/sayfa dışı taşma görülmedi. Üst/alt bilgi ve sayfa sayacı, imza alanları ve devam çizelgeleri görsel olarak incelendi. Bunlar fiziksel yazıcı veya bütün tarayıcılar için baskı garantisi değildir; A4 referans ortamı Chromium 158’dir.
- Yazdırma durum değiştirmedi; bozuk/kotalı/başka sekmede değişmiş depoda veri üzerine yazılmadı. Temel/eski PLUS paketinde mevcut toplantıdan evrak bağlantısı açıklama gösterdi ve yeni kayıt oluşturmadı.

Değişiklikler Premium çalışma dalındadır; üretime dağıtım bu dilimin parçası değildir.
