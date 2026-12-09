# PIST Yönetir — 10 Aralık 2026 geliştirme teslimi

## Kapsam ve sürüm

Mevcut `Oguzalfa/yonetai` uygulaması üzerinde, mevcut yönetici/sakin/saha modülleri korunarak çalışıldı.

| Alan | Değer |
|---|---|
| Başlangıç commit'i | `a97829bea5d2728904da4562679d7f4caae532c7` |
| Çalışma dalı | `work/yonetir-governance-20261210` |
| Ürün adı | PIST Yönetir |
| Renk ve marka | Onaylı lacivert `#12306B`, beyaz ve özgün marka kaynakları |
| Çalışan örnek hesaplar | Yönetici, danışman, avukat, denetçi, sakin, saha |
| Yayın durumu | Ayrı geliştirme dalı; üretime dağıtım yapılmadı |

`vercel.json`, yalnız bu çalışma dalında otomatik Git dağıtımını kapatır. Diğer dalların ve mevcut production sürümünün ayarını değiştirmez. Yapılandırma, [Vercel'in Git dağıtım belgesi](https://vercel.com/docs/project-configuration/git-configuration) temelinde hazırlanmıştır.

## Kullanıcının son yönlendirmesi

En üst paket; **yönetim danışmanlığı, ödeme takibi, ihtar/tebligat ve hukuki süreç koordinasyonu** etrafında düzenlendi. Mevcut fiyat planındaki TEMEL 100 TL ve PLUS 250 TL korundu; üst seviye KURUMSAL için hizmet kapsamına göre teklif modeli kullanıldı.

Hizmet modeli, sorumlular, aşamalar, ücret ayrımı ve kaynaklar: [Kurumsal danışmanlık akışı](kurumsal-danismanlik-akisi.md).

## Tamamlanan uygulama davranışları

### Karar, gider ve denetçi

Toplantı/karar hazırlığı → fiziksel defter referansı → gider kaydı → belge/tutar karşılaştırması → denetçi bulgusu → yönetici cevabı → denetçinin gerekçeli kapanışı bağlantısı eklendi. Dönem filtresi, CSV raporu, önceki sürümler ve aktörlü işlem geçmişi bulunur.

Sentetik başlangıç döneminde 24.450,00 TL gider vardır. 8.500,00 TL tutarlı giderin belgesi eksiktir. Bir başka giderin kaydı 12.750,00 TL, belgesi 12.500,00 TL'dir; 250,00 TL fark ayrı gösterilir. Belgesi olmayan giderler tutar farkıyla aynı metrikte birleştirilmez.

### Kurumsal danışmanlık

Yönetim konusu veya borç dosyası → danışman dayanak kontrolü → iletişim taslağı → masraf önerisi → yönetici kapsam/bütçe onayı → avukat değerlendirmesi → manuel dış işlem referansı → kısmi/tam ödeme → sorumlu kapanışı çalışır.

Avukat eksik bilgi için dosyayı danışmana geri iletebilir. İhtar, takip/dava öncesinde zorunlu basamak değildir. Yönetici onayı ile avukat yön kararı, tek başına dış işlem yapılmış anlamına gelmez. Dosya, harici referans eklenince ilgili dış süreç aşamasında gösterilir. Hukuki geçmişi bulunan dosyanın kapanışı avukat rolüne aittir.

Kapsam veya masraf önerisi değiştiğinde önceki onay ve yön kararı geçersizleşir; geçmiş kayıtlar korunur ve yeniden onay gerekir. Masraf tavanı, gerçekleşmiş gider veya paket ücreti değildir.

Toplantı ve yönetim planı gibi parasal olmayan konularda ödeme alanları gösterilmez. Gerekirse bu dosyalar da açık kapsam onayıyla avukata aktarılabilir.

### Veri koruması ve mobil kullanım

Yeni kayıtlar kuruş cinsinden tam sayı olarak tutulur. Fazla ödeme, aynı ödeme referansının tekrar işlenmesi, rol/kapsam dışı komutlar ve geçersiz aşamalar reddedilir. CSV metin alanları formül olarak çalışabilecek girdilere karşı korunur.

Tarayıcı saklama işlemi başarıyla tamamlanmadan görünür model güncellenmez. Kota hatasında form korunur. Bozuk içerik otomatik sıfırlanmaz. Açık form sırasında depodaki ham kayıt değişmişse, aynı sürüm numarası kalsa veya anahtar silinse bile üzerine yazılmaz. İkinci sekmede güncelleme geldiğinde kullanıcı formu yeniden açarak son kaydı alır.

Eski `ya-v14-*` ve `ya-v16-demo-session` verileri korunur. Yeni modüller `yonetir-governance-v1` ve `yonetir-advisory-v1` kullanır. Bunlar demo tarayıcı kayıtlarıdır; üretim veritabanına taşınmış değildir.

## Değişen dosya grupları

| Dosyalar | Amaç |
|---|---|
| `app.js`, `index.html`, `scripts/dev.mjs` | Altı rol, gezinme, modül bağlantıları, form/aksiyon işlemleri, yerel sunucu statik dosyaları |
| `governance.js`, `governance-ui.js`, `governance.css` | Karar, gider, belge ve denetçi akışı |
| `advisory.js`, `advisory-ui.js`, `advisory-controller.js`, `advisory.css` | Kurumsal danışmanlık ve hukuki süreç koordinasyonu |
| `style.css`, `logo.svg`, `logo-lockup.svg`, `favicon.svg`, `marka/`, `DESIGN_SYSTEM.md` | Onaylı marka, lacivert/beyaz görünüm ve erişilebilir yerleşim |
| `tests/` | Alan kuralları, gerçek kullanıcı etkileşimleri, mobil boyutlar ve kayıt koruma kontrolleri |
| `README.md`, `docs/` | Kapsam, kullanım akışları, kaynaklar, teslim ve ekran görüntüleri |
| `.gitignore`, `vercel.json` | Geçici dosyaların dışlanması; çalışma dalının otomatik yayınını engelleme |

## Doğrulama

52 Node testi geçti: 21 danışmanlık, 22 karar/gider/denetçi ve 9 mevcut sayaç/API testi.

Mevcut uygulama, karar/gider/denetçi ve Kurumsal danışmanlık için üç ayrı tarayıcı akış testi geçti. Altı rolün görünürlüğü, kayıtların yenilemede korunması, kısmi ödeme, masraf/onay aktarımı, avukat kapanışı, borçsuz danışmanlık ve modal klavye kullanımı doğrulandı. 320, 375, 390, 430, 768, 1024 ve 1440 px genişliklerinde yatay taşma bulunmadı. Yakalanan JavaScript hata listeleri boştu.

Bağımsız incelemede bulunan kayıt koruma açığı giderildikten sonra `tests/storage-smoke.py` içindeki 8 hedefli senaryo da geçti: her iki modülde boş başlangıç değeri, aynı revizyonla bozulmuş kayıt ve silinen anahtarın üzerine yazılmaması; ayrıca danışmanlıkta gerçek ikinci sekme güncellemesi sonrası çakışma/yeniden açma ve isteğe bağlı boş sonraki-adım alanının mevcut işi koruması.

```bash
node --test tests/*.test.mjs
python -B tests/smoke.py --chromium-executable /tmp/chromium
python -B tests/governance-smoke.py --chromium-executable /tmp/chromium
python -B tests/advisory-smoke.py --chromium-executable /tmp/chromium
python -B tests/storage-smoke.py --chromium-executable /tmp/chromium
```

`/tmp/chromium` bu çalışma ortamındaki tarayıcı yoludur. Başka ortamda Playwright'ın kurduğu Chromium veya `--chromium-executable` ile verilen uyumlu tarayıcı kullanılmalıdır. Testlerin ürettiği masraf ve dış dosya referansları sentetiktir; gerçek ücret, ödeme veya hukuki başvuru değildir.

## Ekran görüntüleri

- [Danışmanlık — masaüstü](screenshots/yonetir-danismanlik-desktop.png)
- [Danışmanlık — mobil](screenshots/yonetir-danismanlik-mobile.png)
- [Denetim — mobil](screenshots/yonetir-denetim-mobile.png)

Görüntüler, ayrı ve temiz bir demo oturumunda sentetik örnek kayıtlarla hazırlandı. Danışmanlık görüntüsünde C-21 dosyası; denetim görüntüsünde elektrik giderine ilişkin 250,00 TL tutar farkı bulgusu seçilidir.

## Üretim için kalan işler

Bu teslim çalışan ürün ön izlemesidir. Gerçek kullanıcı kimliği, sunucuda bina/dosya/paket yetkisi, PostgreSQL/Neon kaydı, özel belge deposu, merkezi finans kaynağı, ödeme/banka doğrulaması ve yedekleme henüz bu dilimin parçası değildir.

Canlı hizmet için danışman/avukat ataması, sözleşme ve vekâlet dayanağı, hizmet sıklığı ve ücret kapsamı belirlenmelidir. Mesaj gönderimi, resmî tebligat ve hukuki başvurular ilgili yetkili süreçlerle bağlanmalı; sağlayıcı yanıtı olmadan başarılı işlem durumu üretilmemelidir. Bu sürüm bu dış işlemlerin hiçbirini yürütmez.
