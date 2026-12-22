# Yönetir arayüz tasarım kararları

**Güncel görsel katman:** Renk, yüzey, giriş, sakin ekranı ve mobil gezinmenin 23 Aralık 2026 uygulaması için [görsel yenileme kaydına](arayuz-gorsel-yenileme-2026-12-23.md) bakın. Aşağıdaki belge ilk bilgi mimarisi ve doğrulama kaydını korur.

**Karar ve kaynak erişim tarihi:** 10 Aralık 2026  
**Kapsam:** Mevcut demo için bilgi hiyerarşisi, görünüm ve mobil gezinme; sonraki ürün dilimi için uygulanabilir ölçütler.

## 1. Tasarım amacı

Yönetici önce binanın durumunu, ardından dikkat isteyen kaydı ve yapılacak işi görmeli. Ana sıra **bağlam → dört gösterge → tahsilat listesi → ilgili ayrıntı/eylem** olmalı. Tanıtım alanları günlük işlerin önüne geçmemeli. Demodaki rakamlar mevcut örnek kayıtlardan türetilir; canlı banka veya muhasebe bağlantısı izlenimi verilmez.

## 2. Kaynaktaki gözlem ve Yönetir kararı

| Resmî örnek | Kaynakta gözlenen yaklaşım | Yönetir için tasarım kararı |
| --- | --- | --- |
| Linear, 12 Mart 2026 yenilemesi [S1] | Yan gezinmenin görsel ağırlığı azaltılıyor; sekmeler sıkılaştırılıyor; gereksiz ikon vurguları ve ayraçlar sadeleştiriliyor. Amaç yoğun bilgiyi çalışılan içerikle rekabet ettirmemek. | Sakin gezinme, nötr yüzeyler ve tutarlı başlık/eylem konumu. Lacivert vurgu ana eylem ve etkin konum için kullanılır; her kart ve ikon aynı ağırlığı taşımaz. |
| Attio gezinme kılavuzu [S2] | Çalışma alanı yan menü ve ana panel olarak ayrılıyor. Çalışma alanı kontrolü, arama, gezinme, kayıtlar ve listeler farklı gruplarda; veri üzerinde eylem ana panelde yapılıyor. | Bina, dönem ve rol bağlamı kalıcı ve kısa tutulur. Modüller anlaşılır gruplarla sunulur; ekranın kendi filtreleri ve eylemleri ilgili listenin yanında kalır. |
| DoorLoop tahsilat kılavuzu [S3] | Tahsilat göstergeleri, yaşlandırma, hareketler ve durumlar aynı görünümde. Göstergeler filtrelenmiş ayrıntı listelerine iner; hızlı ayrıntı çekmecesi listedeki bağlamı korur. | Geniş tahsilat listesi birincil çalışma alanıdır. Geciken bakiye göstergesi ilgili kayıtları açar; genel özet üzerinden hukuki veya mali işlem kendiliğinden başlatılmaz. |
| Apsiyon yönetici mobil ürünü [S4] | Finansal durum, banka hareketleri, tahsilat, iş takibi ve bekleyen onaylar ayrı günlük çalışma başlıklarıdır. | Türkçe görev adları korunur. Mobil kısa gezinme role göre değişir; tahsilat, açık talep ve bekleyen işlere erişim önceliklidir. |
| Buildium bakım ürünü [S5] | Görev sahibi, son tarih, zaman bilgili güncellemeler, iş emri ve maliyet bağlantısı birlikte ele alınır. Mobil ve takvim bu işlerin devamıdır. | Yan görev alanı yalnız toplam sayı göstermez; eldeki kayıttan durum, öncelik ve sıradaki işi görünür kılar. Eksik sorumlu veya tarih uydurulmaz. |

Bu örneklerden bilgi düzeni ve etkileşim yaklaşımı alınır. Yabancı ürünlerdeki tahliye, resmî bildirim ve süre akışları Türkiye'ye aktarılmaz; Yönetir'in mevcut hukuk kuralları ve insan kontrolü korunur.

## 3. Bu görsel dilimin kararları

| Alan | Uygulanacak düzen |
| --- | --- |
| Renkler | Ana vurgu `#12306B`; yüzey beyaz; çalışma zemini `#f7f8fa`; sınır `#e4e7ec`; ana metin `#1b2433`. Renkler ortak tasarım değişkenleri üzerinden kullanılır. |
| Ana göstergeler | Mevcut kayıtlardan hesaplanan dört KPI: **Tahsil edilen, Geciken bakiye, Tahsilat oranı, Açık iş emri**. Oranın tutar veya kayıt bazlı olduğu etikette açık olmalı; boş paydada yanıltıcı yüzde üretilmemeli. |
| Masaüstü çalışma alanı | Geniş tahsilat listesi ve daha dar görev alanı. Tutarlar sağa hizalı; başlık, durum ve eylem birbirinden ayırt edilir. Filtreler listeye yakın kalır. |
| Başlık ve gezinme | Bina/dönem özeti kısa; büyük bina tanıtım bloğu ve art arda tanıtım şeritleri ana çalışma alanının önünden kaldırılır. Aynı eylem farklı konumlarda gereksiz yere çoğaltılmaz. |
| Mobil | Role göre kısa alt gezinme ve diğer bölümler için menü. Dar ekranda önce kayıt adı, tutar veya görev durumu ve ana eylem görünür; ayrıntı erişilebilir kalır. |
| Evrak Asistanı | Kompakt giriş; evrak dosyası, mevcut içerik sürümü ve sıradaki hazırlık öne çıkar. Taslak, toplantı beyanı, imzalı nüsha ve defter referansı ayrı durumlar olarak okunur. |
| Pro / Premium alanı | Paket tanıtımı kompakt tutulur. Kapsam, mevcut sürüm ve kullanıcının yapabileceği işlem kolay bulunur; kilitli özellikte sebep ve mevcut kayıtlara erişim görünür kalır. |

## 4. Sonraki düzenlemeler için tipografi ve erişilebilirlik ölçütleri

Bu değerler proje hedefleridir; doğrulanmış erişilebilirlik sonucu anlamına gelmez.

- Ana metin en az **14 px**, ikincil etiket **12–13 px**; uzun metinde rahat satır aralığı ve sınırlı satır genişliği kullanılır. Önemli durum ve tutar küçültülerek ikincilleştirilmez.
- Para ve sayaç değerlerinde hizalanabilir rakamlar kullanılır. Türkçe karakterler ve uzun bina/kişi adları düzeni bozmamalı.
- Dokunma hedefi en az **44 × 44 CSS px** olmalı; görsel ikon küçük olsa da etkileşim alanı korunmalı.
- Etkin gezinme, hata ve durum yalnız renkle anlatılmamalı; metin veya anlamlı ikonla desteklenmeli. İkon düğmelerinin erişilebilir adı olmalı.
- Klavye odağı görünür olmalı; menü, filtre, modal ve ayrıntı kapatıldığında odak anlamlı konuma dönmeli. Form alanları kalıcı etiket taşımalı.
- Metin, durum etiketi, odak halkası ve kontrol sınırlarının kontrastı ölçülmeli. Sadeleştirme sırasında okunabilirlik azaltılmamalı.
- **320, 390 ve 1440 px** kontrol kapsamına alınmalı. Sayfa düzeyinde yatay taşma, menü yeniden çiziminde form kaybı ve metin büyütüldüğünde kesilme ayrıca incelenmeli.

## 5. Sonraki gerçek ürün dilimine kalanlar

- **Çoklu bina seçimi:** Yetkili bina listesi, seçili kapsamın korunması ve tüm veri/eylemlerin doğru binaya bağlanması birlikte geliştirilir. Tek binaya dayalı demoda işlevsiz seçim denetimi eklenmez.
- **Gerçek backend:** Kurum/bina yetkileri, kalıcı kayıt, eşzamanlı düzenleme, özel belge saklama ve sunucu denetim izi gerekir. Görünüm yenilemesi bu yetenekleri sağlamış sayılmaz.
- **Gerçek AI:** Kaynak sürümü, yönetim planı doğrulaması, yapılandırılmış çıktı ve insan onayıyla bağlanır. Mevcut kontrollü evrak şablonlarının durumu açık kalır.
- **İleri etkileşim:** Kayıt ayrıntısı çekmecesi, kaydedilmiş görünümler ve toplu işlemler ancak mevcut veri modeli ve yetki sınırlarıyla desteklenerek eklenir.

## 6. Kaynaklar

Tüm kaynaklara **10 Aralık 2026** tarihinde erişildi. Gözlemler resmî ürün veya yardım sayfalarının özetidir; fiyat, paket kapsamı ya da performans iddiası karşılaştırması yapılmaz.

| Kimlik | Kaynak ve URL | Yayın / erişim bilgisi |
| --- | --- | --- |
| S1 | Linear — [A calmer interface for a product in motion](https://linear.app/now/behind-the-latest-design-refresh) | Yayın: 12 Mart 2026. Erişim: 10 Aralık 2026. |
| S2 | Attio — [Introduction to navigating Attio](https://attio.com/help/reference/attio-101/introduction-to-navigating-attio) | Erişim: 10 Aralık 2026. |
| S3 | DoorLoop — [Rent Collection Dashboard Overview](https://support.doorloop.com/en/articles/16053328-doorloop-2-0-rent-collection-dashboard-overview) | Erişim: 10 Aralık 2026. |
| S4 | Apsiyon — [Yönetici Mobil Uygulama](https://www.apsiyon.com/yonetici-mobil-uygulama) | Erişim: 10 Aralık 2026. |
| S5 | Buildium — [Property Management Maintenance Software](https://www.buildium.com/features/property-management-maintenance-software/) | Erişim: 10 Aralık 2026. |

## 7. Uygulama ve doğrulama kaydı

10 Aralık 2026 tarihli uygulamada ortak kabuk ve ana ekran `workspace-theme.css` altında tanımlandı. Modül stilleri kendi `.doc-*`, `.premium-*`, `.svc-*` ve `.gov-*` kapsamlarında yenilendi; fiziksel belge yazdırma stili değişmedi. Yeni dosya hem gerçek geliştirme sunucusuna hem tarayıcı testinin statik dosya listesine eklendi.

- Mevcut **106 Node testi** geçti.
- Ana demo, governance, advisory, storage, premium ve document olmak üzere **altı tarayıcı paketi** yeni ortak tema ile geçti.
- Ana testte yeni özetin borç filtresine geçişi doğrulandı. Örnek banka hareketi eşleşince tahsil edilen tutar **31.250 → 35.750 TL**, tutar bazlı oran **%58 → %66**, bekleyen işlem sayısı **7 → 6** olarak güncellendi.
- **320, 375, 390, 430, 768, 1024, 1440 px** genişliklerinde sayfa düzeyinde yatay taşma kontrol edildi. Gerçek geliştirme sunucusunda yeni stil dahil hiçbir statik dosya HTTP hatası veya JavaScript hatası oluşmadı.
- Yönetim merkezi ve Evrak Asistanı için masaüstü/mobil görüntüler; danışmanlık ve denetim için modül görüntüleri incelendi. Görsel kayıtlar sentetik demo verisi içerir.
- Mobil form alanları 16 px'e çıkarıldı. Bu çalışma kapsamlı WCAG uygunluk veya fiziksel iOS cihaz sertifikasyonu sayılmaz; kontrast ve ekran okuyucu denetimi için 4. bölümdeki ölçütler ürün kalite hedefi olarak kalır.

## 8. Sakin portalı

Sakin ana ekranında büyük bina görselinin yerini daire hesabı ve son duyuru aldı. Aidat tutarı, kayıt durumu ve son ödeme tarihi birlikte gösterilir. Altındaki altı kısa yol mevcut talep, sayaç, rezervasyon, ziyaretçi, belge ve taşınma ekranlarına açılır. Açık taleplerde sorumlu ve normalize durum; son sayaç kaydında su **endeksi**; ziyaretçi kartında son davet görülür. Mobil alt gezinme **Evim / Ödeme / Talepler / Duyuru / Diğer** olarak korunur.

Bu görünüm mevcut demo daire filtrelerini kullanır. Gerçek kullanıcı kimliği veya sunucu yetkilendirmesi eklemez. Ödeme detayı simülasyon olarak kalır; simülasyon aidat borcunu kapatmaz. Pro evrak hazırlama kayıtları sakin belge arşivine otomatik yayımlanmaz. Bina duyuruları ortak, aidat/talep/sayaç/ziyaretçi verileri seçili demo dairesine aittir.

Sakin görünümü değişikliğinden sonra ana tarayıcı regresyonu; sakin talebi, yönetici onayı, saha ilerlemesi, ödeme simülasyonu, rezervasyon ve yedi ekran genişliği kontrolleriyle geçti. Ana ekran 390 ve 1440 px görüntülerde ayrıca incelendi; 320–1440 px kontrol noktalarında sayfa taşması veya JavaScript hatası görülmedi.
