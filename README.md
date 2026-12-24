# PIST Yönetir — Site ve Apartman Yönetimi

PIST Yönetir; yönetici, danışman, avukat, denetçi, site sakini ve saha ekibi için hazırlanan **mobil öncelikli, etkileşimli ürün ön izlemesidir**. Onaylı marka lacivert `#12306B` ve beyazdır. Profesyonel görünümü, doğru içerik hiyerarşisini, tutarlı ikon dilini ve gerçekçi akışları önceliklendirir.

**24 Aralık 2026 — ilk sürüm:** Ana akış **aidat takibi, masraf takibi, yıllık iş planı ve talepler** olarak düzenlendi. Sayaç okuma ilk sürümden çıkarıldı. Pro ve diğer demo modülleri ikincil menülerdedir. [İlk sürüm kapsamı, uygulama ve sonraki Codex işleri](docs/ilk-surum-kapsami-2026-12-24.md)

**Kat malikleri ve kurallar:** Kaynaklı yönetim rehberi ana menüye eklendi. Toplantı, yönetici seçimi ve bina kuralları mevcut Pro evrak akışına açılır. Kullanıcının verdiği **Arslan Apartmanı** adıyla ayrı bir kurulum taslağı tutulur; bu taslak aktif bina kapsamını veya Çınar Park örnek kayıtlarını değiştirmez. [Rehber, kurulum ve kaynak kontrolü](docs/kat-malikleri-arslan-kurulum-2026-12-24.md)

**Oylama ve tutanak:** Yıllık iş, masraf veya evrak dosyası kurul gündemine taşınabilir. Teklif metni ve malik listesi yayımlanınca sabitlenir; uygulama görüşleri, gerçek toplantı katılımı/oyları, A4 tutanak, katılanların imza referansları ve karar defteri bilgileri ayrı izlenir. Sakin yalnız açıkça bağlanan kendi kaydında görüş kullanır. [Akış, hesap sınırı ve Codex gereksinimleri](docs/oylama-tutanak-imza-2026-12-24.md)

**Yönetim süreçleri yol haritası:** Resmî rakip sayfaları ve güncel mevzuata dayanan bina dosyası, işlem öncesi hazırlık kontrolü, bütçe/harcama dayanakları, yükümlülük takvimi, denetçi ve devir teslim önerileri hazırlandı. Bunlar sonraki geliştirme gereksinimleridir; tamamlanmış özellik değildir. [Farklılaşma, Pro hizmeti ve Codex iş sırası](docs/yasal-yonetim-farklilasma-codex-2026-12-24.md)

10 Aralık 2026 Premium geliştirme dilimi: **PLUS / Yönetir Premium 250 TL**, atanmış danışman, ödeme takibi, bildirim koordinasyonu, avukata dosya aktarımı, hukuk takibi ve aylık mali kontrol haklarını içerir. **Temel 100 TL** gerekli kayıt/denetçi erişimini korur; **Kurumsal** özel kapsam olarak sürer. Fiyatlar bağımsız bölüm başına aylıktır; KDV niteliği ve oranı belirtilmeden teklif incelemeye hazır hale gelmez. [Premium 250 uygulama teslimi](docs/premium-250-ilk-dilim.md)

**Pro evrak ve defter asistanı:** `2026-12-10.2` kapsam sürümü, fiyatı değiştirmeden Premium/Kurumsal paketlere rehberli evrak hazırlığını ekler. Toplantı, yönetici seçimi ve kullanım kuralları için A4 çağrı/gündem, teslim çizelgesi, hazirun ve ayrı karar/karşıoy-imza alanları hazırlanır. Mevcut toplantıdan başlanabilir. Gerçek toplantı sonucu, imzalı nüsha referansı ve karar defteri referansı ayrı manuel adımlardır. Bu dilimde kontrollü şablonlar çalışır; canlı AI, yönetim planı OCR ve imzalı dosya yükleme henüz bağlı değildir. [Ürün akışı ve sonraki Codex görevleri](docs/pro-evrak-asistani.md) · [Mevzuat ve defter kuralları](docs/evrak-defter-hukuk-notlari.md)

**Aidat gecikmesi, ihtar ve apartman kuralları:** Ödenmemiş aidattan kaynaklı hesap taslağı, aylık %5 KMK gecikme tazminatı önizlemesi, kısmi ödeme ayrıştırması, danışman/avukat hesap incelemesi ve imza alanlı A4 çıktı eklendi. Kural taslağı ve yönetici yayını; ilgili daireye özel olay/uyarı, sakinin açıklaması ve danışmanlık dosyasına kaydedilmemiş aktarım çalışır. Muhasebe tahakkuku veya resmî gönderim yapmaz. [Uygulanan akışlar, güncel kaynaklar ve üretim için Codex işleri](docs/aidat-gecikme-ihtar-kurallar-2026-12-24.md)

## Canlı uygulama

[https://yonetai.vercel.app](https://yonetai.vercel.app) — GitHub `Oguzalfa/yonetai` üzerinden Vercel production.

Premium dilimi `work/yonetir-premium250-20261210` dalında, `work/yonetir-governance-20261210` çalışmasının üzerine hazırlanmıştır; üretim sürümü olarak yayımlanmamıştır. `vercel.json` bu iki çalışma dalı için otomatik Git dağıtımını kapatır. Canlı uygulamanın bu daldaki değişikliklerle aynı olduğu varsayılmaz.

## Demo girişi

Giriş ekranının **Yönetim** sekmesinde Murat Kaya (yönetici), Deniz Acar (danışman), Av. Ece Demir (avukat), Selin Arslan (denetçi) ve Teknik Ekip hesapları bulunur. **Sakin** sekmesindeki Elif Kaya, Çınar Park Sitesi B-08 dairesini açar. İsimler ve kayıtlar senaryo amaçlıdır. Üst çubuktaki demo hesap menüsünden hesap değiştirebilir veya çıkış yapabilirsiniz.

Oturum aynı sekmede sayfa yenilendiğinde korunur. Demo kayıtları tarayıcıda saklanır ve çıkıştan sonra da kalır. Roller, ortak işlem akışlarını denemek için örnek ekranlar sunar. [Kullanıcı akışları ve örnek senaryolar](docs/kullanici-akislari.md)

## Modüller

**Yönetici:** yönetim özeti, aidat takibi, dönemli masraf takibi, yıllık iş planı ve talepler ana akıştır. Daireler, duyurular ve belge arşivi destek bölümleridir. Finans özeti, örnek banka eşleştirme, ziyaretçi/taşınma/rezervasyon, anket ve hizmetler ikincil menüdedir.

**Sakin:** kendi aidatı ve ödeme ön izlemesi, kendi talepleri, yayımlanmış yıllık iş planı, duyurular ve belge özetleri. Ziyaretçi, rezervasyon, taşınma, anket ve hizmetler ikincil menüdedir. Plan bütçesi, sorumlusu ve yönetim iç notu bu görünümde yer almaz.

**Saha:** atanan talepler, görev ilerletme/tamamlama, yayımlanmış plan işleri, duyurular ve yardım. Sayaç kontrol listesi ilk sürümde gösterilmez.

**Denetçi:** dönemli gider/belge karşılaştırması, toplantı ve defter referansları, bulgu oluşturma, yönetici cevabı, gerekçeli kapanış, işlem geçmişi ve CSV.

**Danışman ve avukat:** Premium 250 ve Kurumsal kapsamlarında yönetim danışmanlığı dosyaları, borç kontrolü, ödeme iletişimi taslağı, ayrı masraf önerisi ve yönetici onayı, hukuki değerlendirme, dış işlem referansı, kısmi/tam tahsilat kaydı ve gerekçeli kapanış. Bu sürüm, profesyonellerin örnek kayıt akışını gösterir; dış sistemlerde işlem yürütmez.

**Paket ve Kontroller:** Yönetici demo paketini seçer; yönetici, danışman, avukat ve denetçi kapsamı ve fiyat taslağını inceleyebilir. Proje/kurul süreci, geçici bütçe ve UETS tarihleri dayanak referanslarıyla önizlenir. Normal m28/toplu yapı m70 ve icra yollarının ayrı süreleri saf kural modülünde bulunur. Bunlar gerçek karar, tahakkuk, tebligat veya kesin hukuki son tarih oluşturmaz. [Kaynak ve API sicili](docs/legal-source-register.md)

**Evrak ve Defter Asistanı:** Yönetici/danışman hazırlık yapar; yönetici taslağı kontrol eder, gerçek toplantı ve fiziksel kayıt beyanlarını ayrı kaydeder. Avukat/denetçi ilgili dosyayı ve geçmiş nüshaları okuyup yazdırabilir. İçerik değişince eski kontrol, imza ve defter izleri önceki revizyonda kalır; yeni sürüm taslak başlar. Paket düşüşünde mevcut evrakı okuma/yazdırma devam eder. Yazdırma hiçbir durum değişikliği yapmaz.

### Örnek etkileşimler

- Rezervasyon başvurusu → tarih/saat çakışma kontrolü → yönetici onayı veya reddi → sakin iptali
- Taşınma bildirimi → yönetici onayı veya reddi
- Anket oluşturma → sakin görüşü → katılım oranı → anketi kapatma
- Daire/tahakkuk kaydı → örnek banka hareketi eşleştirme (tutar doğrulama)
- Arıza talebi → atama → işlemde → tamamlandı
- Masraf ekle → dönem toplamı → belge özeti → kayıt inceleme / CSV
- Yıllık iş planla → tarih/sorumlu/tahmini bütçe → durumu güncelle → seçili işleri sakinlerle paylaş
- Duyuru ve belge özeti ekleme → kayıtta görüntüleme
- Global arama → eşleşen daire, talep veya duyuru ekranına yönlendirme
- Aidat ve masraf CSV dışa aktarma, yazdırma, örnek kod kopyalama
- Toplantı taslağından evrak hazırlığı → yönetici kontrolü → A4 önizleme → gerçek karar beyanı → imzalı nüsha referansı → fiziksel karar defteri referansı

**Uyarı:** Bu ekranlar gerçek kullanıcı yönetimi, kimlik doğrulama, ödeme, bankacılık, SMS/e-posta, turnike kontrolü veya sayaç donanımına **bağlı değildir**. Roller yalnızca arayüzü gösterir ve güvenlik yetkisi sağlamaz. Kayıtlar `localStorage` üzerinde aynı tarayıcıya özeldir. Resmî yönetim/hukuki/muhasebe işlemi olarak kullanmayın. Gerçek daire ve sakinlerin kişisel verilerini bu prototipe girmeyin.

## Geliştirme

Ek bağımlılık olmadan çalışır:

```bash
python -m http.server 8080
```

`http://localhost:8080` adresinde açın. Paylaşılan kabuk `index.html`, `style.css`, `app.js` dosyalarıdır. `governance.js`, `governance-ui.js`, `governance.css` karar/gider/denetçi modülünü; `advisory.js`, `advisory-ui.js`, `advisory-controller.js`, `advisory.css` danışmanlık akışını içerir. `plans.js` merkezi paket/fiyat kataloğu, `legal-rules.js` saf mevzuat önizlemeleri, `premium.js` ve `premium.css` paket/kontrol ekranıdır. Onaylı marka kaynakları `marka/` altındadır; `logo.svg`, `logo-lockup.svg`, `favicon.svg` aynı özgün kaynağı gömer.

Statik dosya izin listesiyle geliştirme sunucusunu çalıştırmak için `node scripts/dev.mjs` kullanın. `daily-finance-ui.js/css` masraf görünümünü, `annual-plan.js`, `annual-plan-ui.js/css` yıllık planı içerir. Sayaç adaptörü kodu korunur, fakat ilk sürüm ekranlarında kullanılmaz. [Korunan sayaç prototipi](docs/uzaktan-sayac-okuma.md)

Evrak alanı `document-workflows.js` (saf kayıt ve yetki kuralları), `document-templates.js` + `document-print.css` (A4 çıktı), `document-controller.js` + `document-workspace.css` (rehberli ekran) dosyalarındadır. Her çıktı kaydın kimliğini, içerik ve şablon sürümünü taşır. Fiziksel imza ve noter işlemleri bu modülde otomatik doğrulanmaz.

## QA

`tests/smoke.py` giriş, oturum yenileme, hesap değiştirme ve çıkışı doğrular. Yönetim ekranlarını, arıza talebinin üç rol arasındaki aktarımını, rezervasyon ve onayı, ödeme simülasyonunu, belge ve anket etkileşimlerini, banka eşleştirmesini, aramayı ve 320/375/390/430/768/1024/1440 px genişliklerinde taşmayı da kontrol eder.

```bash
python -m pip install playwright
python -m playwright install chromium
python tests/smoke.py
node --test tests/*.test.mjs
python tests/governance-smoke.py
python tests/advisory-smoke.py
python tests/arrears-ui_smoke.py
python tests/building-rules_smoke.py
python tests/storage-smoke.py
python tests/premium-smoke.py
python tests/document-smoke.py
python tests/first-release-smoke.py
python tests/owners-guide-smoke.py
python tests/decision-voting-smoke.py
```

Mevcut Chromium uyumlu tarayıcıyı kullanmak için `--chromium-executable` ile çalıştırılabilir dosyanın yolunu verin. Ekran görüntüleri için `--artifacts` ile bir klasör seçin.

Testler kayıt–belge–bulgu zincirini, rol/kapsam davranışını, kuruş doğruluğunu, CSV toplamını, Premium/Kurumsal dosya onaylarını, paket düşüşünde geçmişin korunmasını, vergi belirsizliğini, tarih kurallarını, mobil form taslağını, tarayıcı saklama hatalarını ve iki sekme çakışmasını kapsar. Demo rol/paket kontrolleri gerçek sunucu yetkilendirmesi değildir.

Evrak testleri taslak → ayrı gerçek karar teyidi → imzalı nüsha → defter akışını, baskının durumu değiştirmemesini, yeni revizyonda eski kanıtların taşınmamasını, geçmiş nüsha çıktısını, HTML kaçışını, paket/rol sınırlarını ve tarayıcı saklama hatalarını kapsar.

Kat malikleri rehberi testleri resmî kaynakları, üç evrak hazırlama bağlantısını, rol ve paket sınırlarını, Arslan kurulum taslağının kalıcılığını ve diğer binanın kayıtlarının korunmasını kontrol eder. Kurulum alanlarının başlangıçta yalnız verilen bina adıyla açılması, sekme çakışmaları ve saklama hataları ayrıca birim testleriyle doğrulanır.

Oylama testleri öneri ve oy sürümünü, gerçek toplantı ile uygulama görüşlerinin ayrılığını, katılım/çekimser/kayıtsız oy paydalarını, çoğunluk sınırlarını, sakin veri görünürlüğünü, baskının kayıtları değiştirmemesini, kişi bazlı imza ve defter referansını, kapalı oylamayı ve saklama çakışmalarını kapsar.

[10 Aralık geliştirme teslimi ve ekran görüntüleri](docs/gelistirme-2026-12-10.md)

[24 Aralık premium arayüz teslimi ve doğrulama kapsamı](docs/premium-arayuz-2026-12-24.md)

[24 Aralık ikinci tasarım geçişi: yeni yerleşim, tipografi ve mimari görsel](docs/arayuz-yeniden-tasarim-2026-12-24.md)

Aidat gecikmesi ve apartman kuralları diliminde 76 hedef domain/denetleyici testi geçti. Yeni iki tarayıcı akışında hesap hassasiyeti, kısmi ödeme, inceleme sürümü, danışmanlık taslağı, kural yayını, özel daire açıklaması, kota/sekme çakışması ve baskı yan etkisizliği doğrulandı. Mevcut ana smoke ve danışmanlık smoke testleri de geçti. Yeni ekranlar 320/390/1440 px ölçülerde kontrol edildi.

## Örnek veri alanları

Eski `ya-v14-*` kayıtları ve `ya-v16-demo-session` korunur. Yeni veri alanları `yonetir-governance-v1` ve `yonetir-advisory-v1` anahtarlarıdır. Bu veriler üretim veritabanına taşınmaz. Bozuk kayıtlar sessizce sıfırlanmaz; saklama başarısızsa form korunur ve başarı gösterilmez. Bir tarayıcı profili bütün demo hesaplarının ortak örnek kayıtlarını tutar.

Yeni gecikme hesapları `yonetir-arrears-v1`, bina kuralları ve özel bildirimler `yonetir-building-rules-v1` anahtarındadır. İkisi de ilk açılışta boştur; hesap kaydetmek kaynak aidat/banka verisini değiştirmez.

Evrak deposu `yonetir-document-workflows-v1` anahtarındadır. İlk açılışta boştur; gerçekleşmiş toplantı veya imzalı karar örneği uydurulmaz. Kaydedilmemiş evrak ve referans formları ekranın yeniden çizilmesinde korunur; sayfa yenileme veya oturum kapatmada geçici form belleği temizlenir. Kaydedilen dosyalar kalır.

Demo paket seçimi sekmeye ait `sessionStorage` içinde `yonetir-demo-plan-v1` anahtarıyla `{planCode, planVersion}` olarak tutulur. Yeni sekmede varsayılan Premium'dur. Bilinmeyen sürüm güncele sessizce yükseltilmez. Hesap ve mevzuat form taslakları ekran geçişlerinde bellekte korunur; sayfa yenilemesinde başlangıca döner. Bu önizlemeler mali/danışmanlık kayıtlarını değiştirmez ve gerçek abonelik oluşturmaz.

Tanınan eski `2026-12-10` kapsamı da sessizce değiştirilmez. Yönetici **Paket ve Kontroller → Güncel Pro kapsamını kullan** ile yeni evrak kapsamını örnek oturumunda seçebilir; mevcut dosya geçmişi ve eski fiyat/kapsam snapshot'ları korunur.

## Üretime çıkış ön koşulları

Kimlik doğrulama ve sunucu tarafı yetki, PostgreSQL/Neon veri modeli, işlem günlüğü, ödeme kuruluşu entegrasyonu, banka hareketi doğrulama ve mutabakatı, uzaktan sayaç donanım köprüsü, veri kalite/kalibrasyon, KVKK aydınlatma ve saklama kuralları, iş kuralları, entegrasyon testleri, veri içe alma/taşıma ve felaket kurtarma gerekir.
