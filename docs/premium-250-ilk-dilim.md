# Yönetir Premium 250 — İlk uygulama dilimi

Tarih: 10 Aralık 2026. Başlangıç: `work/yonetir-governance-20261210`, `b1446c54ab9b0d6779acd11202bc84ed7c2e02ab`. Geliştirme dalı: `work/yonetir-premium250-20261210`.

## Sonuç

Premium 250 kapsamı çalışan demoya bağlandı. Danışmanlık işlemlerinin yalnız Kurumsal'a açılması kaldırıldı; yeni sürümlü özellik hakları kullanılıyor. Mevcut danışmanlık, yönetici, avukat ve denetçi iş kuralları korunuyor.

Bu teslim G00–G02'nin demo ve saf kural katmanıdır. Gerçek kimlik, merkezi mali kayıt, veritabanı ve dış servis aşamaları henüz tamamlanmış değildir.

## Değişen davranış

- `plans.js`: 100 TL Temel, 250 TL Premium ve özel kapsam Kurumsal kataloğu; paket sürümü, özellik hakları ve güvenli kuruşla fiyat hesabı. 40 bölüm Premium tabanı 10.000 TL. Açık KDV niteliği ve oranı olmadan incelemeye hazır teklif yok. Gizli minimum, varsayılan vergi veya Kurumsal ücret yok.
- `advisory.js`: tüm mutasyonlarda merkezi özellik + mevcut rol/aşama/kapsam kontrolleri. Premium tüm eski dosya akışını yürütür; Temel mevcut kayıtları okuyabilir. Kurumsal uyumluluğu korunur.
- Controller: hardcoded Kurumsal yerine sekmeye ait açık demo seçimi; bilinmeyen sürümün sessizce yükseltilmesi yok. Paket değişimi önceki dosyaları silmez. Bozuk paket durumunda arama ve dosya seçimi kontrollü hata gösterir.
- `premium.js`, `premium.css`: Paket ve Kontroller ekranı, teklif önizlemesi, hizmet kapsamı, kurul/proje kontrolü, YDO dayanak kontrolü ve UETS tarih önizlemesi. Formlar menü/ekran render'ında korunur. Değişmiş girdi eski doğrulanmış fiyatı veya tarihi geçersizleştirir.
- `legal-rules.js`: 22 Mayıs 2026 yürürlüğü, geçici projede üç takvim ayı, sessizlikten onay üretilmemesi, kaynaklı YDO, m28/m70 sayısal eşikleri, UETS beş takvim günü, ayrı icra süre başlangıçları, teklif durumundaki mevzuatın aktifleşmemesi. Her sonuç `requiresReview:true`, `canExecute:false`; hukuki süreler kesinleşmiş sayılmaz.
- HTML, gerçek geliştirme sunucusu ve test sunum listesi yeni kaynaklarla güncellendi. Çalışma dalı otomatik Vercel dağıtımı kapalı.

## Mevzuat sınırı

Kaynak sicili [legal-source-register.md](legal-source-register.md) içindedir. Kullanıcının yazdığı belge referansı gerçek belge doğrulaması değildir. Önizleme sonuçları tahakkuk veya onay oluşturmaz. Normal gider tahakkuku ile işletme projesi onayının sunucu tarafında bağlanması G06'dadır. UETS ve başvuru süreleri için gerçek dış delil/avukat teyidi G10'dadır.

YDO oranı otomatik varsayılmaz; testlerdeki oranlar sentetiktir. İnceleme tarihinden sonraki mevzuat güncelliği ayrıca doğrulanır. Tarihî dosyalara yeni kural kendiliğinden uygulanmaz.

## Doğrulama

Başlangıçtaki 52 Node testi ve dört tarayıcı grubu bu ortamda doğrulandı. Entegre sürümde:

| Kontrol | Sonuç |
|---|---|
| `node --test tests/*.test.mjs` | 76 geçti; 0 başarısız, 0 atlanan |
| `tests/smoke.py` | Mevcut yönetici/sakin/saha akışları ve yeni rota geçti |
| `tests/advisory-smoke.py` | Premium dosya → kontrol → masraf/onay → avukat → ödeme → kapanış geçti |
| `tests/governance-smoke.py` | Gider/defter/bulgu/cevap/rapor geçti |
| `tests/storage-smoke.py` | Bozuk kayıt, silinme ve iki sekme çakışması geçti |
| `tests/premium-smoke.py` | Paket, fiyat, vergi, rol sınırı, hukuk önizlemesi, bozuk seçim ve mobil taslak kontrolü geçti |
| Gerçek `node scripts/dev.mjs` sunucusu | Yeni kaynaklar HTTP 200, Premium rota ve 10.000 TL taban açıldı; yerel 4xx/5xx veya uygulama JS hatası yok |
| Sözdizimi / diff | Değişen JS dosyaları `node --check`; `git diff --check` |

Tarayıcı: Chromium 158.0.8127.0, `/tmp/chromium`; Python Playwright. Çalıştırma örneği:

```bash
node --test tests/*.test.mjs
python tests/smoke.py --chromium-executable /tmp/chromium
python tests/governance-smoke.py --chromium-executable /tmp/chromium
python tests/advisory-smoke.py --chromium-executable /tmp/chromium
python tests/storage-smoke.py --chromium-executable /tmp/chromium
python tests/premium-smoke.py --chromium-executable /tmp/chromium
```

320/375/390/430/768/1024/1440 px genişlikleri kontrol edildi. Gerçek banka, SMS, avukat mesajı veya başvuru gönderimi test edilmedi; test adaptörleri bunları yapmaz.

## Kabul matrisiyle ilişki

| Alan | Bu dilimdeki kanıt | Kalan |
|---|---|---|
| AC01 | Fiyat/vergi alan kuralları ve UI | Gerçek teklif/sözleşme kaydı |
| AC02 / AC04 | Premium hakkı; Temel'de mevcut dosyanın korunması | Gerçek kullanıcı ve dosya ataması, API politikası |
| AC14–17 / AC22 / AC45 | Tarih, bütçe, nisap ve kaynak sürümü saf kural testleri; ilgili önizlemeler | G06/G10 ile gerçek tahakkuk/delil/işleme bağlama |
| AC42 / K01–K10 ilgili mevcut davranışlar | Eski kayıtlar, rol akışları, çakışma, dosya onayı ve denetçi kapanışı regresyonları | Sunucuya taşıma sonrası aynı kuralların doğrulanması |
| AC47 | Mobil/masaüstü, yeni ekran, alan koruma ve durum etiketleri | Gerçek cihaz ve üretim oturumları |

Bu tablo kalan kabul kriterlerini tamamlanmış saymaz. Özellikle AC03/05 gerçek auth, AC08/49 merkezi ödeme/eşzamanlılık ve AC50 outbox atomikliği sonraki kalıcı veri aşamasına bağlıdır.

## Kayıt koruma ve geri alma

Mevcut `ya-v14-*`, `ya-v16-demo-session`, `yonetir-governance-v1`, `yonetir-advisory-v1` şemaları ve kimlikleri değişmedi. Yeni `yonetir-demo-plan-v1` sekmeye ait demo kapsamını tutar. Veritabanı migration'ı veya gerçek müşteri aktarımı yapılmadı.

Geri alma kod commit'ini geri çevirmekle yapılabilir; eski tarayıcı kayıtları sıfırlanmaz. Yeni oturum anahtarı eski sürümce kullanılmaz. Eski sürümün Kurumsal kilidi geri döner; bu davranış değişikliği geri alma notunda görünür kalmalıdır.

## Sonraki uygulama dilimi

G03–G07: gerçek kimlik/atama politikası, kalıcı kayıt, tek mali kaynak ve işletme projesi/tahakkuk bağlantısı. Ardından G08–G15: gönderim kuyruğu, belge paylaşımı, hukuk alt süreçleri, kapanış, denetim ve hizmet teslimi. Bu teslimde canlı yayın, gerçek mesaj, ödeme, resmi başvuru veya ücretli kaynak oluşturulmadı.
