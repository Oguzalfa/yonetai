# Yönetir — arayüzün yeniden tasarlanması

Tarih: 24 Aralık 2026
Dal: `work/yonetir-premium250-20261210`

## Tasarım kararı

Bu geçiş, ilk premium arayüz çalışmasının ardından sayfa kompozisyonunu değiştirir. Amaç, aynı ağırlıktaki kutu tekrarını azaltmak, ana işi belirginleştirmek ve sakin deneyimine apartman/yaşam alanı kimliği kazandırmaktır.

| Alan | Yeni düzen |
| --- | --- |
| Yönetici | Solda büyük tahsilat özeti; sağda geciken bakiye, masraf ve açık iş için üç kısa metrik. Tek büyük tahsilat tutarı ve mevcut kayıtlardan hesaplanan dağılım. |
| Aidat listesi | Tekrar eden ikinci finans özeti kaldırıldı. Açık kayıtlar doğrudan başlar; daire, kişi, durum ve tutar aynı satırda görünür. |
| Sakin | Dekoratif mimari illüstrasyonlu lacivert aidat kartı; mobilde kart dışında dört kısa yol; daha kompakt duyuru ve görünür talep durumu. |
| Ortak kabuk | Koyu lacivert menü ve mobil üst bar, beyaz aktif gezinme öğesi, açık çalışma yüzeyi, daha belirgin odak ve butonlar. |
| Masraf | Ayrı dört kutu yerine birleşik özet şeridi; daha kısa işlem satırları, sakinleştirilmiş ikincil aksiyon. |
| Plan ve oylama | Seçili ay ve mevcut karar aşaması belirgin; mevcut iş akışları ve ayrı hukuki durumlar korunur. |
| Tipografi | Yerelden sunulan Manrope; daha güçlü başlık/rakam hiyerarşisi. Ana bilgiler 14 px, önemli yardımcı bilgiler 12 px hedefiyle düzenlendi. |

Sakin kartı 320 ve 390 px ekranlarda yaklaşık 274–278 px yüksekliğindedir. Aynı ekranlarda duyuru yaklaşık 597–604 px konumunda başlar. Yönetici metrikleri 520 px ve altında iki sütun ve geniş açık iş satırına geçer; tutarları küçültmek yerine yerleşim değişir.

## Kaynaklar ve varlıklar

- `assets/yonetir-residence.webp`: bu ürün için üretilmiş, şeffaf arka planlı temsili mimari görsel; 1152 × 1366 px, 283.590 byte. Fotoğrafla bina kimliği doğrulama iddiası taşımaz. Sakin ekranında dekoratif `alt=""` ile kullanılır.
- `assets/fonts/manrope-regular.woff` ve `manrope-bold.woff`: toplam 84.992 byte. Normal/kalın fontlar yerel olarak yüklenir; Google Fonts isteği kaldırıldı. Türkçe karakterler ve font lisans bilgisi korunur.
- `assets/fonts/OFL-Manrope.txt`: font lisansı ve kaynak bildirimi. [Google Fonts / Manrope lisansı](https://github.com/google/fonts/blob/main/ofl/manrope/OFL.txt).

Görsel hiyerarşi incelemesinde [Linear'ın arayüz yenileme açıklaması](https://linear.app/now/behind-the-latest-design-refresh), [Mercury'nin işlem ekranı açıklaması](https://mercury.com/blog/updated-transactions-page) ve [Ramp Reporting](https://ramp.com/reporting) kullanıldı. Yönetir'e taşınan ilkeler; ana görevin ağırlığı, özet ile kayıtların tutarlılığı ve özetten ilgili işlemlere geçiştir. Marka ve ekranlar bu ürünlerden kopyalanmadı.

## Uygulama sınırı

`dashboard()` ve `residentPage()` sunumu değişti. Kayıt/rol seçimi, eylem bağları, yerel saklama anahtarları ve iş kuralları korundu. Üç premium CSS dosyası yeniden düzenlendi; yeni bir tema katmanı eklenmedi. Görsel ve fontlar geliştirme sunucusu ile mevcut tarayıcı testinin statik dosya listesine eklendi.

Çınar Park örnek kayıtları, Arslan Apartmanı'nın ayrı kurulum taslağı ve ilk sürümde sayaç okumama kararı korunur. Uygulama oyu, toplantı tutanağı, fiziksel imza ve karar defteri durumu ayrı kalır. Yeni banka/ödeme/AI/hukuk entegrasyonu eklenmez.

## Doğrulama

Üç mevcut tarayıcı test paketi bu teslimde başarıyla tamamlandı:

```bash
python tests/smoke.py --chromium-executable /tmp/chromium --artifacts /tmp/yonetir-signature-main-qa
python tests/first-release-smoke.py --chromium-executable /tmp/chromium
python -u tests/decision-voting-smoke.py --artifacts /tmp/yonetir-signature-vote-qa
```

Ana test oturumları, sakin işlemlerini, yönetici onaylarını, saha aktarımını ve yedi ekran genişliğini doğruladı. İlk sürüm testi masraf/yıllık plan kaydı, kalıcılık ve rol görünürlüğünü; oylama testi oy ile toplantı kaydının ayrımını, tutanak/çıktı/imza zincirini ve saklama davranışını doğruladı.

Ek olarak altı rol × beş genişlik (320/390/768/1024/1440 px) olmak üzere 30 kombinasyon kontrol edildi. Yatay taşma ve işlenmemiş JavaScript hatası yoktu. Mobil menü/arka plan, arama ve bildirim modalı, en az 44 × 44 px mobil üst bar hedefleri, modal odağı ve Escape sonrası odak dönüşü geçti. Kapalı mobil yan menünün gölge sızıntısı giderildi.

Yönetici özetindeki tutarlar ve kart içi taşma 320/360/390/420/480/520/521/560/768/1024/1440 px genişliklerinde, font yüklenmesi tamamlandıktan sonra doğrulandı. Sakin kısayolları, aidat, duyuru yönlendirmeleri ve görselin yüklenmesi kontrol edildi.

Son dokuz ekran görüntüsü gerçek yerel HTTP sunucusundan, Türkçe yerel ayarla ve yüklenmiş yerel fontlarla alındı. Yedi güncel varlığın HTTP içeriği doğrulandı; yerel HTTP hatası veya yatay taşma görülmedi. `node --check app.js` ve `git diff --check` temizdir.

## Yayın

Teslim geliştirme dalına kaydedilir. Üretim yayını ve dalın mevcut otomatik dağıtım ayarı değiştirilmez. Veri şeması değişmediği için bu tasarım commit'i geri çevrilerek önceki arayüze dönülebilir.
