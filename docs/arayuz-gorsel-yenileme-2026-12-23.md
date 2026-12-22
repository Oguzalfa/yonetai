# Yönetir — görsel yenileme

**Tarih:** 23 Aralık 2026  
**Kapsam:** Çalışan demo arayüzünün giriş, yönetici, sakin, Evrak Asistanı ve Premium ekranları. 10 Aralık tarihli bilgi mimarisi korunur; bu belge renk, yüzey, gezinme ve kart görünümünün güncel kararlarını belirtir.

## Görsel yön

Yönetir'in lacivert marka rengi ana mali kartlarda, etkin gezinmede ve birincil eylemde yoğunlaşır. Beyaz içerik kartları, açık çalışma zemini ve kontrollü gölgeler listeleri okunaklı tutar. Yönetici tahsilat ve bekleyen işleri; sakin kendi aidatını, duyuruyu ve günlük kısa yolları önce görür.

| Alan | Uygulanan değişiklik |
| --- | --- |
| Ortak kabuk | Lacivert masaüstü yan menü, belirgin etkin konum, gruplu modüller, sade üst arama alanı ve aynı dilde ikonlar. |
| Giriş | Mevcut bina görseli üzerinde lacivert katman, kısa ürün anlatımı, Yönetim / Sakin seçimi ve okunabilir demo hesap kartları. |
| Yönetim merkezi | Dört ayrı gösterge kartı; tahsil edilen tutar için koyu odak kartı. Tutar bazlı tahsilat çubuğu, açık aidat listesi ve bekleyen işlerin sırası korunur. Liste indirme ilgili tahsilat paneline taşınır. |
| Sakin ana ekranı | Büyük tutarlı lacivert aidat kartı, açık durum/son tarih, beyaz detay butonu. Duyuru, altı günlük kısa yol, açık talep, sayaç ve ziyaretçi alanları ortak kart dilini kullanır. |
| Evrak Asistanı | Kompakt lacivert süreç özeti, belirgin niyet kartları ve ikon kapları. Hazırlık, kontrol, yazdırma/imza ve defter izi adımları ayrı gösterilir. |
| Premium | Paket kapsamı ve hesap alanı aynı yüzey dilini kullanır; fiyat, destek kapsamı ve kontrol açıklamaları okunaklı kalır. |
| Mobil | Yuvarlatılmış sabit alt gezinme, belirgin etkin ekran, kısa başlık alanı, iki sütunlu yönetici göstergeleri ve üç sütunlu sakin kısa yolları. Sayfa sonu boşluğu son eylemin menü altında kalmasını önler. |

### Tasarım değerleri

- Ana lacivert: `#12306B`; odak kartı: `#10285B`; yan menü: `#11284D`.
- Çalışma zemini: `#F3F5FA`; kart: beyaz; sınır: `#E4E9F2`; ana metin: `#17243B`.
- Kart köşeleri çoğunlukla 16–22 px; ikon kapları 38–44 px; mobil ana eylemler en az 44 px yüksekliğinde.
- Yüzey gölgeleri hafiftir. Sayfa girişi ve düğme geri bildirimi kısadır; hareket azaltma tercihi desteklenir.
- Soyut belge ve mimari çizgiler CSS ile üretilir. Yeni uzaktan görsel isteği veya üretim bağımlılığı eklenmez.

## Uygulama sınırları

Bu dilim görsel ve yerleşim değişikliğidir. Demo rol/daire kapsamı, hesaplamalar, işlem kimlikleri ve mevcut akışlar korunur. Rakamlar Kasım 2026 örnek kayıtlarıdır; güncel canlı finansal veri izlenimi verilmez. Ödeme simülasyonu borcu kapatmaz. Kontrollü evrak şablonları canlı AI, resmî tebligat veya kendiliğinden geçerli karar olarak sunulmaz. Mevcut taslak, inceleme, imzalı nüsha ve fiziksel defter referansı durumları sürer. Basılı belge şablonları ve hukuk kuralları bu dilimde değiştirilmedi.

## Dosya haritası

- `workspace-theme.css`: ortak kabuk, giriş, yönetici alanı ve mobil gezinme.
- `resident-experience.css`: yalnız sakin çalışma alanına uygulanan görsel katman; ana temadan sonra yüklenir.
- `document-workspace.css`, `premium.css`: ilgili modüllerin görsel düzeni.
- `app.js`: giriş anlatımı, gösterge ikonları, kompakt başlık ve tahsilat panelinde indirme konumu.
- `index.html`, `scripts/dev.mjs`, `tests/smoke.py`: yeni sakin stilinin hem gerçek sunucuya hem tarayıcı testine kaydı.

## Doğrulama — 23 Aralık 2026

| Kontrol | Sonuç |
| --- | --- |
| Ana tarayıcı paketi | Demo roller, oturumlar, sakin eylemleri, yönetici onayları, saha aktarımı, ödeme simülasyonu ve mobil gezinme geçti. |
| Yönetim / denetim paketi | Toplantı → gider → defter referansı → denetim bulgusu → kanıt/yanıt → çözüm; kayıt koruma ve rol kontrolleri geçti. |
| Danışmanlık paketi | Borç ve yönetim dosyaları, danışman değerlendirmesi, kapsam onayı, avukata aktarım kayıtları ve dosya kapanışı geçti; dış işlem gönderilmedi. |
| Evrak paketi | Hazırlık, kontrollü şablonlar, inceleme ve ilgili evrak akışı geçti. |
| Premium paketi | Paket ve işlem kontrol akışları geçti. |
| Boyutlar | Ana regresyonda 320, 375, 390, 430, 768, 1024 ve 1440 px; hedefli görsel incelemede giriş/yönetici/sakin için 320, 390, 1440 px, evrak/premium için 390 ve 1440 px kontrol edildi. |
| Görsel sonuç | Kontrol edilen ekranlarda yatay taşma, kesilen ana başlık/tutar veya ana buton örtülmesi saptanmadı. Mobil sayfa sonundaki yönetici ve sakin eylemleri alt menünün üzerinde kaldı; hit-test ile erişilebilirlik kontrol edildi. |
| Gerçek geliştirme sunucusu | Yeni stil HTTP 200 döndü; yerel statik dosyalarda HTTP hatası ve sayfa JavaScript hatası olmadı. Sakin girişi ve 390 px düzeni çalıştı. |

Kontroller yerel Chromium 158 ve Playwright üzerinde yapıldı. Bu kayıt kapsamlı WCAG uygunluk veya fiziksel iOS/Android cihaz sertifikasyonu değildir. Mevcut test paketleri kullanıldı; yalnız uygulamayı taklit eden yeni test eklenmedi.

## İncelenen resmî arayüz örnekleri

Kaynak erişimi: **23 Aralık 2026**. Aşağıdaki ürün gözlemlerinden Yönetir'e uygun tasarım kararları çıkarıldı; fiyat veya hukuki süreç karşılaştırması yapılmadı.

| Kaynak | Yararlanılan yaklaşım |
| --- | --- |
| [Linear — UI refresh](https://linear.app/changelog/2026-03-12-ui-refresh) | Tutarlı başlık/ikon sistemi ve çalışılan içeriğe odaklanan gezinme. |
| [Apsiyon — Konut sakini mobil uygulama](https://www.apsiyon.com/konut-sakini/mobil-uygulama) | Aidat, hesap hareketleri, duyuru ve günlük sakin işlemlerine kısa erişim. |
| [Apsiyon — Yönetici mobil uygulama](https://www.apsiyon.com/yonetici-mobil-uygulama) | Finansal durum, tahsilat, iş takibi ve onayların günlük yönetim odağı. |
| [Buildium — Resident Center](https://www.buildium.com/features/resident-center/) | Marka tutarlılığı içinde ödeme, bakım talebi ve güncellemelerin bir sakin merkezinde toplanması. |

## Yayın durumu

Değişiklikler `work/yonetir-premium250-20261210` geliştirme dalı için hazırlanmıştır. Bu görsel yenileme kapsamında üretim dağıtımı veya `main` birleştirmesi yapılmaz; mevcut dal dağıtım ayarları korunur.
