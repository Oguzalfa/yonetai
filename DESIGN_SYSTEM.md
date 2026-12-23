# PIST Yönetir — Görsel kimlik ve bileşen standartları

## Logo

Marka, onaylı **PIST | Yönetir** imzasıdır. PIST amblemi, PIST yazısı, ayraç ve Yönetir yazısı birlikte kullanılır. Eski YönetAI Y monogramı kullanılmaz. Efekt, parıltı, 3D, maskot, robot veya dekoratif `AI` sembolü bulunmaz.

- Marka laciverti `#12306B`, beyaz `#FFFFFF`. Amblem, yazı ve ayraç aynı renktedir; logoda ikinci mavi veya degrade yoktur.
- Açık zeminde lacivert, lacivert/koyu zeminde beyaz logo kullanılır. Uygulamadaki ana eylemler ve seçili gezinme aynı lacivertten türetilir. Açık gri yüzeyler ile okunabilir nötr metinler destek rengidir. Başarı/uyarı/hata renkleri yalnız durum bildirir.
- Ekran arayüzünde gövde ve başlık için yerelden sunulan `Manrope` kullanılır (`Yonetir Sans` CSS ailesi). Normal ve kalın WOFF dosyaları `assets/fonts/` içindedir; Türkçe karakterler korunur. Lisans aynı klasördeki `OFL-Manrope.txt` dosyasındadır. Resmî çıktı şablonları kendi baskı kurallarını korur.
- Ana logonun biçimi ve 2038:316 oranı korunur. Yazı ayrıca dizilmez ve esnetilmez. En küçük ikon 24 px; logo çevresinde en az amblem genişliğinin %20'si kadar boşluk bırakılır.

### Kaynak ve uygulama dosyaları

`marka/PIST-Yonetir-Tek-Renk-Lacivert.png` ve `marka/PIST-Yonetir-Tek-Renk-Beyaz.png`, kullanıcının 3 Aralık 2026 tarihli onaylı, şeffaf kaynaklarının değiştirilmemiş kopyalarıdır. `marka/PIST-Yonetir-Lacivert-Renk-Karti.png` renk ve kullanım referansıdır.

`logo-lockup.svg` özgün lacivert PNG'yi kendi içinde taşır; harici yüklemeye gerek duymaz. `logo.svg` ve `favicon.svg` aynı kaynağın yalnız amblemini SVG kırpma alanıyla gösterir. Kaynak pikseller değiştirilmez; bu dosyalar yeniden çizilmiş vektör logo olarak tanımlanmaz.

Yan menüde `.brand-lockup`, girişte `.demo-entry-logo`, mobil üst çubukta `.mobile-brand img` kullanılır. Genişlik konteynere göre küçülür, yükseklik daima otomatik kalır. Beyaz kaynak koyu zemin gereken yerler için `marka/` altında korunur.

## Ürün tasarım kararları

- Gereksiz 3D öğe, soyut küre, robot, pastel ikon kutusu, yapay neon efekt veya dekoratif grafik yok.
- Sakin ana ekranı ve girişteki mimari bina görseli, yaşam alanı bağlamını destekleyen özgün ve temsili bir illüstrasyondur. `assets/yonetir-residence.webp` gerçek bir binanın fotoğrafı veya kaydı olarak sunulmaz; logoya, finansal verilere ve resmî çıktılara eklenmez.
- Ortak kabuk koyu lacivert menü ile açık çalışma yüzeyini ayırır. Yönetici ana ekranında tek bir güçlü tahsilat özeti bulunur; aynı tutar iki büyük kartta tekrar edilmez. Sakin mobil ekranında aidat kartı yaklaşık 280 px altında kalır, dört günlük kısayol ayrı büyük bir dış kart olmadan sunulur.
- Özellikle finans ekranlarında gerçek veriymiş gibi görünen uydurma büyüme oranları yok. Örnek veri ve gerçek entegrasyon ayrımı görünürdür.
- Butonlar bağlama özeldir: Başvuruyu Kaydet, Anketi Kapat, Eşleştir, Onayla, Reddet, Talebi Kaydet.
- Her kart tek bir birincil göreve hizmet eder. Daire/hizmet tablosu, tarih ve tutar gibi bağlamsal bilgileri içermelidir.
- Eksik veri durumunda açıklayıcı boş durum; yetkilendirmede sunucu doğrulaması yalnızca üretim sisteminde yapılır.
- 44 px dokunma alanı hedefi, klavye odak rengi, erişilebilir form etiketleri ve dar mobilde yatay taşmama.
- Yeni karar, gider ve denetçi ekranları mevcut V16 yerleşimini ve bu marka sistemini kullanır; farklı ürünlere ait kimlik eklenmez.
