# Kat malikleri ve kurallar — Arslan Apartmanı kurulum taslağı

**Tarih:** 24 Aralık 2026  
**Kullanıcı teyidi:** Arslan Apartmanı, eklenecek binanın adıdır. Kullanıcı ilk sürümde aidat, masraf, yıllık plan ve taleplerle birlikte kat malikleri yönetimi ve kanun rehberini de istemiştir. Sayaç okuma kapsam dışında kalır.

## Ürün düzeni

`owners` adlı **Kat Malikleri ve Kurallar** bölümü ilk sürümün ana menüsündedir. Sakin kısa yollarında da Yönetim rehberi olarak bulunur. Rehber, genel mevzuat başlıkları ile mevcut evrak hazırlığına erişimi bir araya getirir:

- **Toplantı yapacağız:** çağrı, gündem, katılım çizelgesi ve karar hazırlığı.
- **Yönetici seçeceğiz:** aday, görev dönemi, seçim gündemi ve imza alanları.
- **Bina kurallarını düzenleyeceğiz:** ortak alan kullanımı için kural önerileri.

Bu üç eylem `paperwork` ekranındaki mevcut şablonları açar. Yeni bir kayıt, ancak kullanıcı formu kaydettiğinde oluşur. Güncel Pro paket hakkı ve hazırlama rolü kontrol edilir; rehber bu sınırları değiştirmez. Salt okuma rollerinde yönetim işlemleri sunulmaz.

Kararlar/defter, masraf, yıllık plan, evrak ve paylaşılan belge ekranlarına role uygun bağlantılar bulunur. Kararlar ve evrak için **Hazırla → Kontrol et → Yazdır ve imzala → Defter izini kaydet** sırası görünürdür. Gerçek toplantı, imza ve noter işlemleri ayrı beyan ve kanıt adımları olmaya devam eder.

## Arslan Apartmanı kaydı

Arslan Apartmanı için **ayrı bir kurulum taslağı** vardır. Bu taslak aktif bina kimliği değildir. Mevcut Çınar Park örnek kayıtları Arslan'ın kayıtları olarak gösterilmez; aidat, masraf, malik, toplantı, evrak veya iş planı kopyalanmaz.

| Alan | Başlangıç durumu |
| --- | --- |
| Bina adı | Kullanıcı tarafından verilen **Arslan Apartmanı** |
| Bina adresi | Boş |
| Bağımsız bölüm sayısı | `null`, belirtilmedi |
| Yapı rejimi | `unconfirmed`, henüz belirlenmedi |
| Yönetim planı referansı | Boş |
| Yönetim / temsil dayanağı | Boş |
| Kurulum durumu | Taslak |

Yönetici **Bilgileri tamamla** eylemiyle bu alanları düzenleyebilir. Kayıt tarayıcıda tutulur. Alan doldurmak yönetim planının aslına uygunluğunu, yönetici seçimini veya temsil yetkisini doğrulamaz. Kayıt, mevcut aktif bina kapsamını değiştirmez.

Mevcut evrak hazırlama bağlantılarının Çınar Park örnek çalışma alanına ait olduğu rehberde ayrı gösterilir. Arslan adı, boş evrak alanlarına veya devam eden form taslaklarına kendiliğinden yazılmaz. Bu ayrım, farklı binaya ait kayıtların birbirine karışmasını önler.

## Mevzuat içeriği ve kaynak kontrolü

`owners-guide-data.js` içindeki dokuz konu **yönetim planı, ortak yaşam, ortak gider paylaşımı, toplantı/çağrı, oy/çoğunluk, yönetici seçimi, işletme projesi, karar/defter ve denetim** başlıklarını kapsar. Her kart madde numarası ve resmî kaynak bağlantısı taşır. Rehber içeriği sürümü `2026-12-24.1`, kaynak kontrolü `2026-12-24` değeridir.

| Resmî kaynak | Bu kontroldeki kullanım |
| --- | --- |
| [634 sayılı Kat Mülkiyeti Kanunu — konsolide HTML](https://www.mevzuat.gov.tr/MevzuatMetin/1.5.634.htm) | İlgili maddeler doğrudan okundu; bina türüne ve karar konusuna bağlı ayrımlar korundu. |
| [634 sayılı Kanun — konsolide PDF](https://www.mevzuat.gov.tr/mevzuatmetin/1.5.634.pdf) | Resmî konsolide metin kontrolü. |
| [22 Mayıs 2026 tarihli Resmî Gazete — 7579](https://resmigazete.gov.tr/eskiler/2026/05/20260522-1.htm) | KMK m35(d), m37 ve m70 değişiklikleri ile yürürlük kontrolü. |

Rehberin bu tarihte kontrol edilmesi, mevcut `legal-rules.js` hesap modülünün 10 Aralık 2026 kaynak sürümünü değiştirmez. Bu modüle yeni hesap veya otomatik hukuki sonuç eklenmemiştir. Bina rejimi, yönetim planı, malik/arsa payı ve temsil bilgileri doğrulanmadan binaya özel yeter sayı veya yönetici seçimi sonucu üretilmez.

## Teknik bağlantılar

- `owners-guide-ui.js/css`: rol duyarlı, kaynak bağlantılı rehber. Yalnız `https` ve resmî `gov.tr` kaynak URL'leri bağlantı olarak üretilir.
- `owners-guide-data.js`: sürümlü konu metinleri; hiçbir kayıt değiştirmez.
- `building-setup.js/css`: yalnız kurulum taslağı kaydı ve formu. Saklama anahtarı `yonetir-building-setup-v1`; kayıt kimliği `arslan-apartmani-setup`.
- `app.js`: `owners` route'u, `ownerMeeting/ownerElection/ownerRules` köprüsü, setup form/eylem ve rol bağlantıları.
- `index.html`, `scripts/dev.mjs`, `tests/smoke.py`: tarayıcı ve gerçek geliştirme sunucusu asset kayıtları.

Kurulum kaydı idempotent oluşturulur. Bozuk veya farklı kaydı sessizce değiştirmez. Kalıcı yazma tamamlanmadan başarı gösterilmez. Başka sekmede değişiklik ve tarayıcı saklama hatalarında kullanıcı formu ve önceki kayıt korunur. Kurulum yalnız yönetici görünümündedir.

## Arslan'ı aktif bina yapacak sonraki geliştirme

Bu çalışma **kurulum taslağı ve yönetim rehberidir**. Arslan'ı gerçek, aktif bina çalışma alanına geçirmek için merkezi bina seçimi ile tüm ilgili veri kapsamları birlikte ele alınmalıdır:

1. Kurum/bina kimliği, üyelik ve yetkilerin sunucuda kurulması.
2. Bina adresi, bağımsız bölümler, malik/kiracı ilişkileri ve temsil bilgilerinin gerçek belgelerle girilmesi.
3. Yönetim planı ve yönetici yetki dayanağının özel belge deposunda saklanması ve kontrol durumu.
4. Aidat, ödeme, masraf, talep, yıllık plan, governance, evrak ve danışmanlık kayıtlarının seçili bina kimliğine bağlanması.
5. Bina geçişinde eski form ve filtrelerin doğru kapsamla korunması; farklı bina kayıtlarının karışmadığını doğrulayan entegrasyon kontrolleri.

Kurulum formunun doldurulması bu işlemleri kendiliğinden gerçekleştirmez. İlk gerçek bina etkinleştirilirken mevcut demo verileri aktarım kaynağı sayılmaz.

## Doğrulama — 24 Aralık 2026

- `node --test tests/*.test.mjs`: **127/127 başarılı**. Kurulum için eklenen 13 test başlangıç, kalıcılık, rol, doğrulama, yazma hatası ve sekmeler arası çakışmayı kapsar.
- `tests/smoke.py`: giriş, üç temel rol, sakin işlemleri, yönetim onayları, ekip aktarımı ve yedi ekran genişliği başarılı.
- `tests/document-smoke.py`: taslak/önizleme/çıktı, gerçek karar ve imza/defter referansları, rol ve paket sınırları, saklama hatası ve iki sekme senaryoları başarılı.
- `tests/owners-guide-smoke.py`: dokuz kaynak, üç evrak bağlantısı, kurulum kalıcılığı, Çınar kayıtlarının korunması, sakin gizliliği ve 320/390/1440 px kontrolleri başarılı.
- Gerçek `node scripts/dev.mjs` sunucusunda beş yeni JS/CSS dosyası HTTP 200 ile ve yerel dosyalarla aynı içerikte sunuldu. Yeni tarayıcı oturumunda Arslan'ın yalnız isim içeren başlangıcı ve ekranlar kontrol edildi; JavaScript veya yerel HTTP hatası bulunmadı.

Bu doğrulama demo arayüzünün işlevsel davranışını kapsar. Gerçek sunucu kimlik doğrulaması, bina üyeliği veya hukuk hizmeti entegrasyonunun kabul testi değildir.
