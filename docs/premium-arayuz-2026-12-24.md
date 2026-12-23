# Yönetir premium arayüz teslimi

Tarih: 24 Aralık 2026  
Çalışma dalı: `work/yonetir-premium250-20261210`

## Sonuç

Mevcut çalışan ürün önizlemesinin yönetici ve sakin ana ekranları ile ortak uygulama kabuğu yenilendi. PIST Yönetir logosu ve lacivert–beyaz marka kimliği korundu. Geliştirme, arayüz ve bilgi sunumuna odaklanır; üretim yayını veya gerçek ödeme/yönetim entegrasyonu oluşturmaz.

## Görsel ve kullanım değişiklikleri

| Alan | Uygulanan değişiklik |
| --- | --- |
| Ortak menü | Beyaz yan menü, açık mavi seçili öğe, lacivert aktif işaret, daha sade bina kartı ve tutarlı ikon görünümü. |
| Üst bar | Arama, bildirim ve kullanıcı alanı aynı görsel düzende; mobil kontrol düğmeleri en az 44 × 44 px. |
| Yönetici özeti | Daha kısa metrik kartları, belirgin tutarlar, aidat dönemi etiketi, öncelikli işler ve yıllık plan. |
| Tahsilat | Ödenen, bekleyen ve geciken tutarları mevcut kayıtlardan gösteren halka grafik; mobilde kompakt aidat satırları. |
| Sakin ana sayfası | Aidat kartı ve dört hızlı işlem önce gelir. Duyuru daha az yer kaplar; talepler ve bina iş planı aynı düzeni sürdürür. |
| Sakin aidat kartı | Tutar “Dönem tutarı” olarak adlandırılır; ödeme durumu ayrıca gösterilir. Ödenmiş bir kayıt borç olarak etiketlenmez. |
| Ortak bileşenler | Buton, tablo, form, sekme, durum etiketi, modal ve odak görünümü uyumlu hale getirildi. |
| Mobil | 320 px dahil dar ekranlara uyum; açık renkli alt gezinme, daha rahat dokunma alanları ve okunabilir kayıt sıralaması. |
| Hareket | Hareketi azaltma tercihi desteklenir. Ek animasyon paketi veya yeni bağımlılık eklenmedi. |

## Korunan davranışlar

Aidat, banka eşleştirmesi, masraf ekleme/inceleme, yıllık iş planı, talepler, rol geçişleri ve oylama akışları mevcut veri ve eylemlerini kullanır. Yeni tahsilat görselleştirmesi aynı tutarları gösterir; yeni finansal kayıt veya trend verisi eklemez.

Uygulama görüşleri, gerçek toplantı tutanağı, fiziksel imza ve karar defteri referansları birbirinden ayrı kalır. Arayüz yenilemesi hukuki durum geçişlerini değiştirmez. Resmî evrak yazdırma kuralları ortak ekran temasından ayrıdır; oylama baskı ve kayıt kontrolleri tekrar geçti.

Çınar Park örnek verileri ve ayrı Arslan Apartmanı kurulum taslağı korunur. İlk sürüme sayaç okuma eklenmedi.

## Teknik kapsam

- `premium-interface.css`: ortak kabuk ve ekran bileşenleri; kurallar ekran medyasıyla sınırlıdır.
- `premium-dashboard.css`: `.work-dashboard` altında yönetici ana ekranı.
- `premium-resident.css`: sakin ana ekranı ve mevcut sakin bileşenleri.
- `app.js`: yalnız `dashboard()` ve `residentPage()` sunumu güncellendi.
- `index.html`: yeni stiller mevcut tema dosyalarından sonra yüklenir.
- `scripts/dev.mjs` ve `tests/smoke.py`: üç yeni stil dosyası mevcut statik dosya listelerine eklendi.

## Doğrulama

24 Aralık 2026 tesliminde aşağıdaki mevcut tarayıcı testleri başarıyla tamamlandı:

```bash
python tests/smoke.py --chromium-executable /tmp/chromium --artifacts /tmp/yonetir-premium-main-qa
python tests/first-release-smoke.py --chromium-executable /tmp/chromium
python -u tests/decision-voting-smoke.py --artifacts /tmp/yonetir-premium-vote-qa
```

Ana smoke testi giriş/oturum, yönetici, sakin ve saha akışlarını ve 320/375/390/430/768/1024/1440 px genişliklerini doğruladı. İlk sürüm testi masraf ve yıllık plan kayıtlarının oluşturulmasını, güncellenmesini, yeniden yüklenmesini ve rol görünürlüğünü doğruladı. Oylama testi oy/tutanak/imza ayrımını, oranları, yetkileri, baskıda kayıtların değişmemesini ve saklama davranışını doğruladı.

Ek hedefli tarayıcı incelemesinde altı rolün (yönetici, sakin, danışman, avukat, denetçi, saha) her biri 320/390/768/1024/1440 px genişliklerinde kontrol edildi. Yatay taşma veya işlenmemiş JavaScript hatası görülmedi. Mobil menü, bildirim modalı, odak geçişi ve Escape ile odak dönüşü geçti.

Son ekran görüntüleri gerçek yerel HTTP sunucusundan alındı. Üç yeni CSS dosyası ve `app.js` HTTP üzerinden doğru içerikle yüklendi. Dokuz ekran görüntüsünde yerel HTTP hatası, işlenmemiş JavaScript hatası ve yatay taşma görülmedi. Görseller yalnız örnek kayıtları içerir.

`node --check app.js` ve `git diff --check` temizdir. Bu arayüz teslimi için birim testlerinin tamamının yeniden çalıştırıldığı iddia edilmez.

## Yayın ve geri alma

Bu teslim geliştirme dalındadır. Üretime dağıtım yapılmadı; dalın mevcut otomatik dağıtım ayarı değiştirilmedi. Geri almak için bu arayüz tesliminin commit'i geri çevrilebilir; veri şeması veya saklama anahtarlarında değişiklik yoktur.
