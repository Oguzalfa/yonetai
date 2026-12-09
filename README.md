# PIST Yönetir — Site ve Apartman Yönetimi

PIST Yönetir; yönetici, danışman, avukat, denetçi, site sakini ve saha ekibi için hazırlanan **mobil öncelikli, etkileşimli ürün ön izlemesidir**. Onaylı marka lacivert `#12306B` ve beyazdır. Profesyonel görünümü, doğru içerik hiyerarşisini, tutarlı ikon dilini ve gerçekçi akışları önceliklendirir.

10 Aralık 2026 geliştirme dilimi: mevcut uygulamaya bağlantılı karar–gider–denetçi akışı ve en üst paketin yönetim danışmanlığı/süreç takibi eklenmiştir. Paket planı **TEMEL 100 TL**, **PLUS 250 TL**, **KURUMSAL özel kapsam/teklif** olarak korunur. Bunlar bağımsız bölüm başına aylık hizmet tasarımıdır; vergi ve sözleşme kapsamı kesinleşmeden bağlayıcı teklif değildir. [Kurumsal danışmanlık akışı](docs/kurumsal-danismanlik-akisi.md)

## Canlı uygulama

[https://yonetai.vercel.app](https://yonetai.vercel.app) — GitHub `Oguzalfa/yonetai` üzerinden Vercel production.

Bu geliştirme dilimi `work/yonetir-governance-20261210` dalında hazırlanmıştır; üretim sürümü olarak yayımlanmamıştır. `vercel.json` yalnız bu çalışma dalı için otomatik Git dağıtımını kapatır. `main` ve diğer dalların dağıtım ayarını değiştirmez.

## Demo girişi

Giriş ekranının **Yönetim** sekmesinde Murat Kaya (yönetici), Deniz Acar (danışman), Av. Ece Demir (avukat), Selin Arslan (denetçi) ve Teknik Ekip hesapları bulunur. **Sakin** sekmesindeki Elif Kaya, Çınar Park Sitesi B-08 dairesini açar. İsimler ve kayıtlar senaryo amaçlıdır. Üst çubuktaki demo hesap menüsünden hesap değiştirebilir veya çıkış yapabilirsiniz.

Oturum aynı sekmede sayfa yenilendiğinde korunur. Demo kayıtları tarayıcıda saklanır ve çıkıştan sonra da kalır. Roller, ortak işlem akışlarını denemek için örnek ekranlar sunar. [Kullanıcı akışları ve örnek senaryolar](docs/kullanici-akislari.md)

## Modüller

**Yönetici:** yönetim özeti, bağımsız bölümler, aidat/tahsilat, finans ve raporlar, örnek banka hareketi eşleştirme, su/elektrik/doğalgaz sayaç merkezi, arıza ve iş emirleri, ziyaretçi yönetimi, taşınma ve izinler, ortak alan rezervasyonları, duyurular, anketler, belgeler ve karar özetleri, hizmet pazarı, sürüm bilgisi.

**Sakin:** ana sayfa, ödeme ön izlemesi, talepler, kendi sayaç kayıtları, duyurular, ziyaretçi daveti, ortak alan rezervasyon başvurusu ve iptali, taşınma bildirimi, belge görüntüleme, anket katılımı, hizmetler ve yardım.

**Saha:** saha özeti, görevler, sayaç kontrol listesi, taşınma takvimi, duyurular ve yardım.

**Denetçi:** dönemli gider/belge karşılaştırması, toplantı ve defter referansları, bulgu oluşturma, yönetici cevabı, gerekçeli kapanış, işlem geçmişi ve CSV.

**Danışman ve avukat:** Kurumsal pakette yönetim danışmanlığı dosyaları, borç kontrolü, ödeme iletişimi taslağı, ayrı masraf önerisi ve yönetici onayı, hukuki değerlendirme, dış işlem referansı, kısmi/tam tahsilat kaydı ve gerekçeli kapanış. Bu sürüm, yetkili profesyonellerin örnek kayıt akışını gösterir; dış sistemlerde işlem yürütmez.

### Örnek etkileşimler

- Rezervasyon başvurusu → tarih/saat çakışma kontrolü → yönetici onayı veya reddi → sakin iptali
- Taşınma bildirimi → yönetici onayı veya reddi
- Anket oluşturma → sakin görüşü → katılım oranı → anketi kapatma
- Daire/tahakkuk kaydı → örnek banka hareketi eşleştirme (tutar doğrulama)
- Arıza talebi → atama → işlemde → tamamlandı
- Duyuru ve belge özeti ekleme → kayıtta görüntüleme
- Global arama → eşleşen daire, talep veya duyuru ekranına yönlendirme
- CSV dışa/içe aktarma (örnek sayaç verisi), yazdırma, örnek kod kopyalama

**Uyarı:** Bu ekranlar gerçek kullanıcı yönetimi, kimlik doğrulama, ödeme, bankacılık, SMS/e-posta, turnike kontrolü veya sayaç donanımına **bağlı değildir**. Roller yalnızca arayüzü gösterir ve güvenlik yetkisi sağlamaz. Kayıtlar `localStorage` üzerinde aynı tarayıcıya özeldir. Resmî yönetim/hukuki/muhasebe işlemi olarak kullanmayın. Gerçek daire ve sakinlerin kişisel verilerini bu prototipe girmeyin.

## Geliştirme

Ek bağımlılık olmadan çalışır:

```bash
python -m http.server 8080
```

`http://localhost:8080` adresinde açın. Paylaşılan kabuk `index.html`, `style.css`, `app.js` dosyalarıdır. `governance.js`, `governance-ui.js`, `governance.css` karar/gider/denetçi modülünü; `advisory.js`, `advisory-ui.js`, `advisory-controller.js`, `advisory.css` Kurumsal danışmanlık akışını içerir. Onaylı marka kaynakları `marka/` altındadır; `logo.svg`, `logo-lockup.svg`, `favicon.svg` aynı özgün kaynağı gömer.

Sayaç okuma API’sini de yerelde çalıştırmak için `node scripts/dev.mjs` komutunu kullanın. [Uzaktan sayaç okuma demosu](docs/uzaktan-sayac-okuma.md)

## QA

`tests/smoke.py` giriş, oturum yenileme, hesap değiştirme ve çıkışı doğrular. Yönetim ekranlarını, arıza talebinin üç rol arasındaki aktarımını, rezervasyon ve onayı, ödeme simülasyonunu, belge ve anket etkileşimlerini, banka eşleştirmesini, aramayı ve 320/375/390/430/768/1024/1440 px genişliklerinde taşmayı da kontrol eder.

```bash
python -m pip install playwright
python -m playwright install chromium
python tests/smoke.py
node --test tests/*.test.mjs
python tests/governance-smoke.py
python tests/advisory-smoke.py
python tests/storage-smoke.py
```

Mevcut Chromium uyumlu tarayıcıyı kullanmak için `--chromium-executable` ile çalıştırılabilir dosyanın yolunu verin. Ekran görüntüleri için `--artifacts` ile bir klasör seçin.

Yeni testler kayıt–belge–bulgu zincirini, rol/kapsam davranışını, kuruş doğruluğunu, CSV toplamını, Kurumsal dosya onaylarını, tarayıcı saklama hatalarını ve iki sekme çakışmasını kapsar. Demo rol/paket kontrolleri gerçek sunucu yetkilendirmesi değildir.

[10 Aralık geliştirme teslimi ve ekran görüntüleri](docs/gelistirme-2026-12-10.md)

## Örnek veri alanları

Eski `ya-v14-*` kayıtları ve `ya-v16-demo-session` korunur. Yeni veri alanları `yonetir-governance-v1` ve `yonetir-advisory-v1` anahtarlarıdır. Bu veriler üretim veritabanına taşınmaz. Bozuk kayıtlar sessizce sıfırlanmaz; saklama başarısızsa form korunur ve başarı gösterilmez. Bir tarayıcı profili bütün demo hesaplarının ortak örnek kayıtlarını tutar.

## Üretime çıkış ön koşulları

Kimlik doğrulama ve sunucu tarafı yetki, PostgreSQL/Neon veri modeli, işlem günlüğü, ödeme kuruluşu entegrasyonu, banka hareketi doğrulama ve mutabakatı, uzaktan sayaç donanım köprüsü, veri kalite/kalibrasyon, KVKK aydınlatma ve saklama kuralları, iş kuralları, entegrasyon testleri, veri içe alma/taşıma ve felaket kurtarma gerekir.
